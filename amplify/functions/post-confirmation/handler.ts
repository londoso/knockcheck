import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  CognitoIdentityProviderClient,
  AdminAddUserToGroupCommand,
  AdminListGroupsForUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';

/**
 * Add a newly confirmed user to the `owner` group, but only when they are not
 * already in any group.
 *
 * In this MVP app, every self-signup is a company owner. Worker logins are
 * created by `createWorkerLogin` (AdminCreateUser) and are already placed in
 * the `worker` group before they confirm their password, so the no-group guard
 * keeps a worker from also being made an owner.
 *
 * The trigger never throws: a failure here must not block the user's sign-in.
 */

const cognito = new CognitoIdentityProviderClient({});
const OWNER_GROUP = 'owner';

export const handler: PostConfirmationTriggerHandler = async (event) => {
  const { userPoolId, userName } = event;

  try {
    const groups = await cognito.send(
      new AdminListGroupsForUserCommand({
        UserPoolId: userPoolId,
        Username: userName,
      }),
    );

    const alreadyInAGroup = (groups.Groups ?? []).some((g) => !!g.GroupName);
    if (alreadyInAGroup) {
      // Worker (or any pre-assigned user): leave their group(s) untouched.
      return event;
    }

    await cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: userPoolId,
        Username: userName,
        GroupName: OWNER_GROUP,
      }),
    );
  } catch (err) {
    // Never block sign-in. Log for diagnosis and return the event unchanged.
    console.error('post-confirmation: failed to assign owner group', err);
  }

  return event;
};
