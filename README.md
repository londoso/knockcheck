# KnockCheck

Know who is knocking before you open the door.

KnockCheck is a per-visit QR identity check for home-service calls. A company
schedules a visit, the worker gets a QR code that expires in 24 hours, and the
person who opens the door scans it to confirm who is knocking.

Built for the AWS "Amplify your Ideas" hackathon as an **AWS Amplify Gen 2**
app (React + Vite frontend, Amplify backend), deployable to AWS Amplify Hosting
on the free tier.

> Status: **scaffold only.** This commit sets up the project structure. Feature
> logic (QR tokens, scheduling, the receiver validation page) ships in later
> work.

## Stack

- Frontend: Vite + React + TypeScript
- Backend: AWS Amplify Gen 2 (`amplify/`, `defineBackend`, Cognito auth,
  AppSync + DynamoDB data)
- Hosting: AWS Amplify Hosting (free tier)

## Project layout

```
amplify/            # Gen 2 backend: defineBackend({ auth, data })
  auth/resource.ts  # defineAuth (email login placeholder)
  data/resource.ts  # defineData (placeholder schema)
  backend.ts
src/                # React frontend (landing shell)
docs/               # agent-toolkit proof + build proof
```

## Local development

```bash
npm install
npm run build        # tsc + Vite production build
npm run dev          # Vite dev server (needs amplify_outputs.json)
```

To run the backend locally and deploy a personal cloud sandbox (creates real
AWS resources, so run it only against your own account):

```bash
npx ampx sandbox     # writes amplify_outputs.json, then: npm run dev
```

## AWS Agent Toolkit

This app was built with the AWS Amplify skill from the
[Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws). See
[`docs/agent-toolkit.md`](docs/agent-toolkit.md) for the install and usage
proof the hackathon requires.

## License

[MIT](LICENSE).
