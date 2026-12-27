import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';

/**
 * Worker visit notifications over Amazon SES.
 *
 * SECURITY INVARIANT: a worker email carries ONLY fields a worker is allowed to
 * see -- the scheduled date/time, their own name and the company name. It never
 * contains any client PII (clientName / clientAddress / visitReason). Callers
 * pass only those safe fields; this module cannot widen them.
 *
 * SES is in the account's default sandbox until production access is requested,
 * so both the from-address and each recipient must be a verified SES identity
 * for mail to actually arrive. A send failure is swallowed: a visit must still
 * be scheduled or cancelled even if the notification cannot go out.
 */

const ses = new SESClient({});

interface NotifyInput {
  fromAddress: string;
  toAddress: string;
  kind: 'scheduled' | 'cancelled';
  workerName: string;
  companyName: string;
  /** Epoch seconds. */
  scheduledTime: number;
}

function formatWhen(scheduledTime: number): string {
  if (!scheduledTime) return 'the scheduled time';
  // UTC, explicit, no locale guessing on the Lambda.
  return `${new Date(scheduledTime * 1000).toUTCString()}`;
}

export async function notifyWorker(input: NotifyInput): Promise<void> {
  const { fromAddress, toAddress, kind, workerName, companyName, scheduledTime } = input;
  if (!fromAddress || !toAddress) return;

  const when = formatWhen(scheduledTime);
  const subject =
    kind === 'scheduled'
      ? `New visit scheduled - ${when}`
      : `Visit cancelled - ${when}`;
  const body =
    kind === 'scheduled'
      ? `Hello ${workerName},\n\n` +
        `${companyName} has scheduled a visit for you.\n\n` +
        `When: ${when}\n` +
        `Worker: ${workerName}\n` +
        `Company: ${companyName}\n\n` +
        `Please check your schedule in the app for the visit QR.\n`
      : `Hello ${workerName},\n\n` +
        `A visit that was scheduled for you by ${companyName} has been cancelled.\n\n` +
        `When: ${when}\n` +
        `Worker: ${workerName}\n` +
        `Company: ${companyName}\n`;

  try {
    await ses.send(
      new SendEmailCommand({
        Source: fromAddress,
        Destination: { ToAddresses: [toAddress] },
        Message: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: { Text: { Data: body, Charset: 'UTF-8' } },
        },
      }),
    );
  } catch {
    // Notification is best-effort; never block the scheduling/cancellation.
  }
}
