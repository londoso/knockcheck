# KnockCheck: confirm who is knocking before you open the door

## Overview, and the problem it solves

Home-service visits put a stranger at your door. A technician arrives to install
internet, read a meter, or fix a pipe, and the resident has no reliable way to
confirm that this person is the one the company actually sent. Impersonation at
the doorstep is a real risk, and it falls hardest on people who are home during
the day: older residents, families with children, anyone alone.

KnockCheck closes that gap. A home-service company signs in, registers its field
workers, and schedules a visit. Each visit mints a one-time QR code that stays
valid for 24 hours. At the door, the worker shows the QR and the resident scans
it. A public page then shows exactly what the resident needs to decide whether to
open: the worker's name, the company, the scheduled time, and the worker's photo.
If the code is missing, wrong, cancelled, or expired, the page shows a single
generic "not valid" message. The resident installs nothing and signs in to
nothing. The whole check happens in seconds, right at the door.

The app is built on AWS Amplify Gen 2: Amazon Cognito for staff sign-in, AWS
AppSync and Amazon DynamoDB for data, Amazon S3 for worker photos, and two AWS
Lambda functions for the token-minting mutation and the public validate query.
The frontend is React and Vite, deployed to AWS Amplify Hosting.

## The "aha" moment

The hardest design decision was the public, no-login validate page. The obvious
path in Amplify is to mark the Visit model readable with a public API key. That
is a trap. A model-level public read exposes every field of every matching row,
which would leak the token hash and any stored visit detail to anyone who probes
the API. It breaks the entire point of the product, which is data minimization.

The pivot that made KnockCheck work was to make the public surface a single
custom Lambda-backed query, gated public on the query alone and never on a model.
The query takes a token, hashes it, resolves the visit through a `byTokenHash`
secondary index, applies the 24-hour expiry in code (not a database TTL, which is
best-effort and wrong for an authorization decision), and returns only four
display fields. Every failure, missing or invalid or cancelled or expired,
collapses to one identical response, so tokens cannot be enumerated. The Visit
model itself stays private and owner-scoped. One public door, four fields out,
nothing else.

## A tip that helped

The AWS Agent Toolkit's `aws-amplify` skill carried the whole build. It is a
curated library of Amplify Gen 2 references that an AI coding agent reads on
demand. We used its scaffolding guide to lay out the project, its data-schema and
functions guides to model the custom query and mutation correctly, and its
hosting guide to deploy. The install and usage are documented in
`docs/agent-toolkit.md` and `docs/build-proof.md`. If you are building on Amplify
with an agent, install this skill first; it keeps you on the current Gen 2 API
instead of outdated patterns.

## What we learned, and what we would do differently

The sharpest lesson was that type-checking and synthesis passing does not mean the
runtime works. The public query failed on its first live call because a read grant
on the Amplify-managed table did not cover its secondary index; only a real
request surfaced it. Next time we would test the deployed public path end to end
earlier, not just the local build. We would also move the frontend to a
Git-connected Amplify pipeline from the start, so the live app has a durable,
rebuildable deployment rather than a one-off upload.

## Cost of running

At demo scale KnockCheck runs within AWS free-tier limits, effectively about
$0/month. Lambda bills only per request and stays inside the monthly free tier.
DynamoDB runs on-demand with a few small rows. Cognito is free up to 10,000
monthly active users, and residents are not users because they never sign in.
S3 holds a few megabytes of photos, AppSync stays under its free query tier, and
Amplify Hosting's build minutes and bandwidth stay inside its free tier. There is
no AWS WAF, no NAT gateway, and no always-on compute, so there is no fixed
monthly floor. An AWS account still requires a payment method on file, so this is
"within free-tier limits," not literally "free."

## Category

KnockCheck is a Commercial Potential entry: it names a specific buyer (a
home-service company), a specific end user (the resident at the door), and a
clear, recurring problem worth paying to solve.

#commercial-potential

## Links

- Live app: https://main.d3l0dt4q6w5bsz.amplifyapp.com
- Code repository: REPO_URL (to be filled by owner)
- Demo video: VIDEO_URL (to be filled)
