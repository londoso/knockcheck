# KnockCheck: confirm who is knocking before you open the door

## Overview

A company gives each visit a voucher with a QR code. The resident scans it with a phone, at the door. The server checks the code and shows who is at the door. This matters, as a resident home alone cannot judge a stranger's words.

## The problem

Meet Marta, 74, who lives all alone. (Marta is a fictional example.) Someone knocks and says, "I am from your internet company." She cannot tell if that is true. Opening feels risky. Sending him off feels rude. She has no one to ask, and she may lose the repair if she says no.

## The aha

Trust should come from a check, not just from what a visitor says. Marta points her phone at the card. In about five seconds the screen says "Valid" and shows the technician's name, company, visit time and photo. She checks that the face is his, and then she can say yes or no.

She needs no app, no account and no phone call. If a code is wrong, expired or cancelled, it only shows "not valid".

The public result shows only a few display fields. The client name and address are masked, but the visit reason is shown as is. No full token is stored, only its SHA-256 hash.

## A tip

For builders: design the public validation path first. Ask what a stranger with a phone needs to see, and expose only that. Make each failure look the same, so no one can guess codes. The aws-amplify skill kept it on current Amplify Gen 2.

## What I learned

I learned how to join Amplify Gen 2 with DynamoDB and Cognito. I learned how to turn an idea into an app with Kiro. I used Kiro Crew in Conductor mode, and adding skills was easy. I will use them again. The whole app used half of my monthly student credits.

## What I would do differently

I tested with fictional companies and workers. Next time I would prefer to test with a real company, to tune its main pain points and the user experience.

## Cost

The current demo costs $0 per month. Its present usage fits within the eligible AWS free-tier limits, so no bill is due. This is not a promise of $0 forever.

The table shows growth scenarios, not the current bill. Costs may rise with use.

| Visits/month | Estimated AWS cost/month |
|---|---|
| 1,000 | about $0.20 |
| 10,000 | about $1.50 |
| 100,000 | about $14 |
| 1,000,000 | about $190 |

These are us-east-1 list prices, before credits and any free tier, with one SES email per visit. The first three use Amplify Basic; 1,000,000 needs Pro Plus.

A custom domain gives residents more trust, as they can match it to the address on the card and spot a fake site. Registration and DNS cost extra.

## Category

#daily-life-enhancement

It fits daily life: a visit at the door is a common event, and to feel safe at home is a need we all share.

## Links

- [Live app](https://main.d3l0dt4q6w5bsz.amplifyapp.com)
- [Source repository](https://github.com/londoso/knockcheck)
- [Demo video on YouTube](https://youtu.be/gGoO-7Xwtvc)
