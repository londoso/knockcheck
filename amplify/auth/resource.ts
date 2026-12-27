import { defineAuth } from '@aws-amplify/backend';
import { postConfirmation } from '../functions/post-confirmation/resource';

/**
 * Define and configure the KnockCheck auth resource.
 *
 * Only company staff sign in. A visit receiver (the person at the door)
 * uses the public validate page and never authenticates here.
 *
 * Roles are modeled as Cognito user pool groups:
 * - owner: manages the company account and its admins.
 * - admin: operates workers and visits.
 * - worker: a field worker whose login the company creates at registration;
 *   signs in to see and print only their own visits (never the staff panel).
 *
 * @see https://docs.amplify.aws/gen2/build-a-backend/auth
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
  groups: ['owner', 'admin', 'worker'],
  triggers: {
    postConfirmation,
  },
});
