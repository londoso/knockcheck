import { defineBackend } from '@aws-amplify/backend';
import { Stack } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { validateVisit } from './functions/validate/resource';
import { scheduleVisit } from './functions/schedule-visit/resource';
import { reissueVisitToken } from './functions/reissue-visit-token/resource';
import { createWorkerLogin } from './functions/create-worker-login/resource';
import { myVisits } from './functions/my-visits/resource';
import { postConfirmation } from './functions/post-confirmation/resource';
import { deleteWorker } from './functions/delete-worker/resource';
import { deleteVisit } from './functions/delete-visit/resource';

// SES from-address for worker notifications. A verified SES identity in this
// account (SES is in production access, so recipients need not be verified).
const SES_FROM_ADDRESS = 'londoso@gmail.com';

/**
 * KnockCheck backend wiring.
 *
 * Grants and environment variables for the two resolver functions are set
 * here (never hardcoded names). Both functions run in the data resource group
 * (`resourceGroupName: 'data'`), so these grants join the data stack without a
 * circular dependency.
 */
const backend = defineBackend({
  auth,
  data,
  storage,
  validateVisit,
  scheduleVisit,
  reissueVisitToken,
  createWorkerLogin,
  myVisits,
  postConfirmation,
  deleteWorker,
  deleteVisit,
});

const tables = backend.data.resources.tables;
const visitTable = tables['Visit'];
const workerTable = tables['Worker'];
const accountTable = tables['Account'];

const validateFn = backend.validateVisit.resources.lambda;
const scheduleFn = backend.scheduleVisit.resources.lambda;
const reissueFn = backend.reissueVisitToken.resources.lambda;
const myVisitsFn = backend.myVisits.resources.lambda;
const createWorkerLoginFn = backend.createWorkerLogin.resources.lambda;
const deleteWorkerFn = backend.deleteWorker.resources.lambda;
const deleteVisitFn = backend.deleteVisit.resources.lambda;

// validateVisit: read-only on the three tables it joins, plus presign reads on
// the worker photo bucket. No writes. Grants go on the lambda; env vars go on
// the Amplify function factory (`backend.<fn>.addEnvironment`).
visitTable.grantReadData(validateFn);
workerTable.grantReadData(validateFn);
accountTable.grantReadData(validateFn);

// grantReadData on the Amplify-managed table does not cover its secondary
// indexes, so the validate function needs an explicit Query grant on the Visit
// table's indexes (it looks up visits through the byTokenHash index).
validateFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['dynamodb:Query'],
    resources: [`${visitTable.tableArn}/index/*`],
  }),
);

backend.validateVisit.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);
backend.validateVisit.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);
backend.validateVisit.addEnvironment('ACCOUNT_TABLE_NAME', accountTable.tableName);

const photoBucket = backend.storage.resources.bucket;
photoBucket.grantRead(validateFn);
backend.validateVisit.addEnvironment('PHOTO_BUCKET_NAME', photoBucket.bucketName);

// scheduleVisit: writes a new Visit row (mints the token, stores only its hash).
// Also reads the Worker and Account tables so a subscribed worker can be
// emailed (worker-safe fields only) on schedule, and holds ses:SendEmail.
visitTable.grantWriteData(scheduleFn);
workerTable.grantReadData(scheduleFn);
accountTable.grantReadData(scheduleFn);
scheduleFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['ses:SendEmail'],
    resources: ['*'],
  }),
);
backend.scheduleVisit.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);
backend.scheduleVisit.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);
backend.scheduleVisit.addEnvironment('ACCOUNT_TABLE_NAME', accountTable.tableName);
backend.scheduleVisit.addEnvironment('SES_FROM_ADDRESS', SES_FROM_ADDRESS);

// reissueVisitToken: rotates the tokenHash on an existing Visit row (mints a
// fresh token, stores only its hash). Writes the Visit, and now also READS the
// Visit and Worker tables (plus the byLoginSub index) to let the assigned
// worker re-issue only their own visit. Scoped by the handler's condition.
visitTable.grantWriteData(reissueFn);
visitTable.grantReadData(reissueFn);
workerTable.grantReadData(reissueFn);
reissueFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['dynamodb:Query'],
    resources: [`${workerTable.tableArn}/index/*`],
  }),
);
backend.reissueVisitToken.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);
backend.reissueVisitToken.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);

// myVisits: a signed-in worker reads only their own visits. Reads the Worker
// table (resolve sub -> worker via byLoginSub index), the Account table (for
// the company name) and the Visit table (filter by workerId). No writes.
workerTable.grantReadData(myVisitsFn);
accountTable.grantReadData(myVisitsFn);
visitTable.grantReadData(myVisitsFn);
myVisitsFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['dynamodb:Query'],
    resources: [`${workerTable.tableArn}/index/*`],
  }),
);
backend.myVisits.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);
backend.myVisits.addEnvironment('ACCOUNT_TABLE_NAME', accountTable.tableName);
backend.myVisits.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);

// createWorkerLogin: company staff create the worker's Cognito login. Needs the
// user pool id and the Cognito admin actions to create the user, verify the
// email, add them to the `worker` group, and look an existing user up.
const userPool = backend.auth.resources.userPool;
backend.createWorkerLogin.addEnvironment('USER_POOL_ID', userPool.userPoolId);
createWorkerLoginFn.addToRolePolicy(
  new PolicyStatement({
    actions: [
      'cognito-idp:AdminCreateUser',
      'cognito-idp:AdminAddUserToGroup',
      'cognito-idp:AdminGetUser',
    ],
    resources: [userPool.userPoolArn],
  }),
);

// deleteWorker: removes a worker fully. Reads the Worker table (load + verify
// owner), writes it (delete the row), deletes the S3 photo, and deletes the
// worker's Cognito login (AdminDeleteUser; ListUsers to resolve sub -> username
// so the email is freed).
workerTable.grantReadData(deleteWorkerFn);
workerTable.grantWriteData(deleteWorkerFn);
photoBucket.grantReadWrite(deleteWorkerFn);
backend.deleteWorker.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);
backend.deleteWorker.addEnvironment('PHOTO_BUCKET_NAME', photoBucket.bucketName);
backend.deleteWorker.addEnvironment('USER_POOL_ID', userPool.userPoolId);
deleteWorkerFn.addToRolePolicy(
  new PolicyStatement({
    actions: [
      'cognito-idp:AdminDeleteUser',
      'cognito-idp:ListUsers',
    ],
    resources: [userPool.userPoolArn],
  }),
);

// deleteVisit: deletes a Visit row (load + verify owner, then delete), reads the
// Worker and Account tables to build the CANCELLED email, and holds
// ses:SendEmail to send it to a subscribed worker (worker-safe fields only).
visitTable.grantReadData(deleteVisitFn);
visitTable.grantWriteData(deleteVisitFn);
workerTable.grantReadData(deleteVisitFn);
accountTable.grantReadData(deleteVisitFn);
deleteVisitFn.addToRolePolicy(
  new PolicyStatement({
    actions: ['ses:SendEmail'],
    resources: ['*'],
  }),
);
backend.deleteVisit.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);
backend.deleteVisit.addEnvironment('WORKER_TABLE_NAME', workerTable.tableName);
backend.deleteVisit.addEnvironment('ACCOUNT_TABLE_NAME', accountTable.tableName);
backend.deleteVisit.addEnvironment('SES_FROM_ADDRESS', SES_FROM_ADDRESS);

// post-confirmation trigger: a new self-signup is added to the `owner` group,
// but only when they are in no group yet (so a worker, already in `worker` at
// confirmation, is never also made an owner). Needs to list the user's groups
// and add them to one.
//
// The grant is scoped by an ARN BUILT from account + region (not read from the
// auth resource). Referencing userPool.userPoolArn here would make the function
// stack depend on the auth stack, while auth already depends on the function
// stack (it wires this lambda as its postConfirmation trigger) -- a circular
// dependency CloudFormation rejects. The wildcard keeps the grant to this
// account's Cognito user pools and only the two group actions.
const postConfirmationFn = backend.postConfirmation.resources.lambda;
const fnStack = Stack.of(postConfirmationFn);
const userPoolArnWildcard = `arn:${fnStack.partition}:cognito-idp:${fnStack.region}:${fnStack.account}:userpool/*`;
postConfirmationFn.addToRolePolicy(
  new PolicyStatement({
    actions: [
      'cognito-idp:AdminAddUserToGroup',
      'cognito-idp:AdminListGroupsForUser',
    ],
    resources: [userPoolArnWildcard],
  }),
);
