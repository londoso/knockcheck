import { defineBackend } from '@aws-amplify/backend';
import { Stack } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { validateVisit } from './functions/validate/resource';
import { scheduleVisit } from './functions/schedule-visit/resource';
import { reissueVisitToken } from './functions/reissue-visit-token/resource';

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
});

const tables = backend.data.resources.tables;
const visitTable = tables['Visit'];
const workerTable = tables['Worker'];
const accountTable = tables['Account'];

const validateFn = backend.validateVisit.resources.lambda;
const scheduleFn = backend.scheduleVisit.resources.lambda;
const reissueFn = backend.reissueVisitToken.resources.lambda;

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
visitTable.grantWriteData(scheduleFn);
backend.scheduleVisit.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);

// reissueVisitToken: rotates the tokenHash on an existing Visit row (mints a
// fresh token, stores only its hash). Writes only, scoped by the owner guard in
// the handler's condition expression.
visitTable.grantWriteData(reissueFn);
backend.reissueVisitToken.addEnvironment('VISIT_TABLE_NAME', visitTable.tableName);
