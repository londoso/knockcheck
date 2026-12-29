# KnockCheck

Who's at my door? Know before you open it.

Demo video: https://youtu.be/gGoO-7Xwtvc

Someone knocks and says "I'm from your internet company." You are home, and you
have no way to tell if that is true. KnockCheck answers that everyday question in
seconds. The worker shows a voucher with a QR code; you scan it with your phone
and see the worker's name, the company, the scheduled time, and the worker's
photo, stamped **Valid** or **Not valid**. Now you can open the door calmly, or
decide not to. You install nothing and sign in to nothing.

The home-service company (plumbing, internet, maintenance, delivery) is how the
peace of mind reaches you: it schedules the visit and hands its worker the
voucher. But the app is for you, the resident, and it is free.

**Category: Daily Life Enhancement (`#daily-life-enhancement`).** KnockCheck
takes a small, stressful daily moment, a stranger at the door, and makes it
simple and safe to handle.

Built for the AWS "Amplify your Ideas" competition as an **AWS Amplify Gen 2**
app, deployed on AWS Amplify Hosting within the free tier.

**Live app:** https://main.d3l0dt4q6w5bsz.amplifyapp.com

## Why it matters

A knock at the door is a small decision you make under pressure: open, or not.
For someone home alone, an older resident, a parent with young children, the
stranger saying "I'm from the company" is hard to trust and awkward to turn away.
Impersonation at the doorstep is a real risk, so the hesitation is rational.
KnockCheck removes the guesswork with a per-visit code that expires, shown at the
door and verified on a public page that reveals only what you need to decide
whether to open.

## Architecture

Staff sign in, schedule a visit and print a voucher with a QR. A resident scans the QR and gets a masked result.

```mermaid
flowchart LR
  Staff["Staff browser"] -->|"1 sign in"| Cog["Cognito groups"]
  Staff -->|"2 schedule visit"| FE["React + Vite on Amplify Hosting"]
  FE --> API["AppSync GraphQL API"]
  API -->|"user pool auth"| Fn["Staff Lambdas"]
  API -->|"API key, query only"| Val["validateVisit Lambda"]
  Fn --> DB[("DynamoDB: Account, Worker, Visit")]
  Val --> DB
  Fn --> S3[("S3: photos, logos")]
  Val -->|"presigned photo URL"| S3
  Res["Resident phone"] -->|"3 scan QR, masked result"| Val
  Fn -->|"4 voucher with QR"| Staff
```

AWS Amplify Gen 2, all defined in TypeScript under `amplify/`:

- **Auth** (`amplify/auth/resource.ts`) — Amazon Cognito, email sign-in, with
  `owner` and `admin` groups for company staff. Residents never authenticate.
- **Data** (`amplify/data/resource.ts`) — AWS AppSync + Amazon DynamoDB. Models
  `Account`, `AppUser`, `Worker`, `Visit`, all owner-scoped so a company reads
  only its own rows. A `Visit` stores only the SHA-256 **hash** of its token
  (never the raw token) and carries a `byTokenHash` secondary index.
- **`scheduleVisit`** — a custom mutation (signed-in staff only) backed by a
  Lambda that mints an opaque 256-bit token, persists only its hash, and returns
  the raw token exactly once so the frontend can render the QR.
- **`validateVisit`** — the single public surface: a custom query exposed with
  the API-key auth mode **on the query only** (never on a model), backed by a
  Lambda that resolves the visit by token hash, applies the 24-hour expiry in
  code, flattens every failure (missing / invalid / cancelled / expired) to one
  generic "not valid" response so tokens cannot be enumerated, and on success
  returns only four display fields plus a short-lived presigned photo URL.
- **Storage** (`amplify/storage/resource.ts`) — Amazon S3 for worker photos
  under a private `worker-photos/*` path. The public page only ever receives a
  short-lived presigned URL, never a bucket listing.

The frontend is Vite + React + TypeScript, wired to the backend through the
generated Amplify data client and the Amplify `Authenticator`.

## Run it locally

Prerequisites: Node.js >= 18.19, an AWS account with credentials configured
(`aws sts get-caller-identity` must succeed).

```bash
npm install
npx ampx sandbox       # deploys a personal cloud backend, writes amplify_outputs.json
npm run dev            # Vite dev server (needs amplify_outputs.json)
```

`npm run build` runs the TypeScript check and the Vite production build.
`amplify_outputs.json` is generated and gitignored; it is never committed.

## How it deploys

The backend deploys with `npx ampx sandbox --once` (or `npx ampx pipeline-deploy`
in CI), which provisions Cognito, AppSync, DynamoDB, S3, and the two Lambdas and
writes `amplify_outputs.json`. The frontend is built against those outputs
(`npm run build`) and published to AWS Amplify Hosting. A single-page-app
rewrite serves the client routes, so the public `/v/:token` receiver page loads
with no login.

## Cost of running

At demo scale this runs **within AWS free-tier limits**, effectively about
**$0/month**:

- **AWS Lambda** — the two resolver functions run only per request; the monthly
  free tier (1M requests, 400k GB-seconds) far exceeds demo traffic.
- **Amazon DynamoDB** — on-demand (pay-per-request) tables; a handful of visits
  stays inside the 25 GB and free request allowances.
- **Amazon Cognito** — free up to 10,000 monthly active users. Residents are not
  users (no sign-in), so only company staff count.
- **Amazon S3** — a few megabytes of worker photos, well under the free tier.
- **AWS AppSync** — the 250k-query monthly free tier covers demo use.
- **AWS Amplify Hosting** — build minutes and bandwidth stay inside the Amplify
  free tier at demo scale.

There is **no AWS WAF, no NAT gateway, and no always-on compute**, so there is no
fixed monthly floor. Note that an AWS account still requires a payment method on
file, so this is "within free-tier limits," not literally "free."

## Reset all data

To wipe all application data (Cognito users, DynamoDB records, and S3 worker
photos / company logos) back to zero for one environment, use
`scripts/reset-all.sh`. It defaults to a safe `--dry-run`; a real delete is
irreversible and needs `--yes` plus a typed confirmation. See
[`docs/reset-all.md`](docs/reset-all.md) for the full guide.

## AWS Agent Toolkit

This app was built with the AWS Amplify skill from the
[Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws). See
[`docs/agent-toolkit.md`](docs/agent-toolkit.md) for the install and usage proof
the competition requires.

## License

[MIT](LICENSE).
