import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminAddUserToGroupCommand,
  AdminGetUserCommand,
  UsernameExistsException,
} from '@aws-sdk/client-cognito-identity-provider';
import { env } from '$amplify/env/create-worker-login';

/**
 * Create a Cognito login for a worker's email in the `worker` group.
 *
 * Only company staff reach this (the mutation is gated to owner/admin). The
 * function:
 *   - creates the user with AdminCreateUser (email invite, temp password set by
 *     Cognito), email marked verified so the worker can sign in straight away;
 *   - adds the user to the `worker` group with AdminAddUserToGroup;
 *   - returns the user's `sub` so the caller stores it on the Worker row.
 *
 * If the email already has a user it does NOT crash: it looks the existing user
 * up, ensures it is in the `worker` group, and returns ok=false with a clear
 * message plus that user's sub (so a re-register still wires loginSub).
 */

const cognito = new CognitoIdentityProviderClient({});
const WORKER_GROUP = 'worker';

function subOf(attrs?: { Name?: string; Value?: string }[]): string | undefined {
  return attrs?.find((a) => a.Name === 'sub')?.Value;
}

interface Result {
  ok: boolean;
  loginSub?: string;
  message?: string;
}

export const handler = async (event: {
  arguments?: { email?: string };
}): Promise<Result> => {
  const email = event.arguments?.email?.trim().toLowerCase();
  if (!email) {
    return { ok: false, message: 'An email is required to create a worker login.' };
  }

  const userPoolId = env.USER_POOL_ID;

  try {
    const created = await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId: userPoolId,
        Username: email,
        UserAttributes: [
          { Name: 'email', Value: email },
          { Name: 'email_verified', Value: 'true' },
        ],
        DesiredDeliveryMediums: ['EMAIL'],
      }),
    );

    const loginSub = subOf(created.User?.Attributes);

    await cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: userPoolId,
        Username: email,
        GroupName: WORKER_GROUP,
      }),
    );

    return { ok: true, loginSub };
  } catch (err) {
    // Email already has a user: don't crash. Ensure group membership and return
    // the existing user's sub so the Worker row can still be wired to it.
    if (err instanceof UsernameExistsException) {
      try {
        const existing = await cognito.send(
          new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }),
        );
        const loginSub = subOf(existing.UserAttributes);
        await cognito.send(
          new AdminAddUserToGroupCommand({
            UserPoolId: userPoolId,
            Username: email,
            GroupName: WORKER_GROUP,
          }),
        );
        return {
          ok: false,
          loginSub,
          message: 'A login already exists for this email; it was linked to this worker.',
        };
      } catch (inner) {
        return {
          ok: false,
          message:
            inner instanceof Error
              ? `This email already has a login and could not be linked: ${inner.message}`
              : 'This email already has a login and could not be linked.',
        };
      }
    }
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not create the worker login.',
    };
  }
};
