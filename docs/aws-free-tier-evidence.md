# AWS free-tier usage evidence

This is a dated usage snapshot taken on 2026-12-30 at 23:11 (UTC-5), which is 2026-12-31T04:11Z. It is not a promise that the app is free forever. Free-tier allowances, plans and prices can change.

All calls were read-only. No AWS resource was created, changed or deleted. Cost Explorer and other paid APIs were not called. Account ids, ARNs and other identifiers are left out of this file on purpose.

## 1. What AWS returned about current free-tier usage

Call: `aws freetier get-free-tier-usage --region us-east-1 --output json`. Exit code 0. The [GetFreeTierUsage API](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetFreeTierUsage.html) lists the free-tier offers that the account is using this month, with actual usage, forecast and limit. AWS says this API is available at no cost ([announcement](https://aws.amazon.com/about-aws/whats-new/2023/11/aws-free-tier-usage-getfreetierusage-api), read 2026-12-30).

AWS returned 19 rows. Every row has type "Always Free". The rows for services this app uses:

| Service | Usage type | Used this month | Forecast | Monthly limit |
|---|---|---|---|---|
| AWS Lambda | GB-seconds | 430.17 | 444.51 | 400,000 |
| AWS Lambda | Requests | 312 | 322.4 | 1,000,000 |
| Amazon DynamoDB | Read capacity unit-hours | 2,130 | 2,201 | 18,600 |
| Amazon DynamoDB | Write capacity unit-hours | 2,130 | 2,201 | 18,600 |
| Amazon DynamoDB | Storage (GB-month) | 0.00006 | about 0 | 25 |
| Amazon CloudFront | Data transfer out (GB) | 0.029 | 0.030 | 1,024 |
| Amazon CloudFront | Requests | 6,361 | 6,573 | 10,000,000 |
| Amazon CloudWatch | Requests | 54 | 55.8 | 1,000,000 |
| Amazon CloudWatch | Log storage (GB-month) | 0.84 | 0.87 | 5 |

Reading the table: every listed row is far below its limit, and every forecast is also below its limit.

Other rows came back for AWS Glue, Amazon SQS, Amazon SNS, AWS Step Functions and AWS Key Management Service. All are below their limits. This app does not use Glue, SQS, Step Functions or SNS in its code, so those rows are most likely other use in the same account.

Not in the response: Amplify Hosting, AppSync, Cognito, S3 and SES. The API returned no row for them, so this snapshot says nothing about their usage.

## 2. What proves the frontend is Amplify

- Call: `aws amplify get-app --app-id d3l0dt4q6w5bsz`. Exit code 0. It returned an app with platform `WEB`, a default domain `d3l0dt4q6w5bsz.amplifyapp.com`, created 2026-12-23.
- Call: `aws amplify get-branch --app-id d3l0dt4q6w5bsz --branch-name main`. Exit code 0. It returned the branch `main`, last updated 2026-12-28, linked to a backend stack.
- Call: `curl -sI https://main.d3l0dt4q6w5bsz.amplifyapp.com/`. Exit code 0. It returned HTTP 200 with `via: ... (CloudFront)` and `x-cache: Hit from cloudfront` headers on the Amplify default domain.

Together these show that the public page is served from an AWS Amplify app on its default domain, through CloudFront.

## 3. Official free-tier and pricing facts

All pages were read on 2026-12-30.

- [AWS Free Tier](https://aws.amazon.com/free/): new accounts on the Free plan get up to $200 in credits over 6 months. The account closes after 6 months or when credits run out. The Free plan is not charged unless the account upgrades to a Paid plan. About 30 services are "always free" within monthly limits. Credits cover usage beyond those limits.
- [AWS Amplify pricing](https://aws.amazon.com/amplify/pricing/): the Basic plan is free and includes up to 25 apps and 2 backends. When an allowance runs out on Basic, that part pauses until next month. AWS states that Amplify is never billed on Basic. Other AWS services used by the app bill at their own rates.
- [Using the Free Tier API](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-free-tier-api.html): the API compares usage with monthly free-tier limits. It helps predict when usage would turn into pay-as-you-go charges.

## 4. Limits of this evidence

- This is usage, not a bill. The Free Tier API shows eligible free usage against limits. It does not show invoices, credits applied, or charges. No API call here proves an invoice total of $0.
- Eligible free usage, billed cost and credits are three different things. Usage under a free-tier limit is not billed. Usage over a limit is billed, or covered by credits if any remain. This snapshot did not read credit balances.
- The numbers are for the whole account and month to date. They cannot be split by app.
- The Amplify calls do not show the plan (Basic or Pro). The claim "never billed on Basic" comes from the pricing page, not from this app's settings.
- No usage row was returned for Amplify Hosting, AppSync, Cognito, S3 or SES, so nothing is claimed about them.
- The forecast is AWS's estimate, not a guarantee.
- The snapshot is one point in time. Re-run the same calls to refresh it.
