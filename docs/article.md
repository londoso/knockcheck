# KnockCheck: confirm who is knocking before you open the door

## Overview

A company gives each visit a printed voucher with a QR code. The resident scans it with a phone. The server checks the code and shows who is at the door. This matters because a resident home alone cannot judge a stranger's words. A quick, free check lets the resident choose with a clear head, instead of guessing.

## The problem

Consider Marta, 74, who lives alone. (Marta is a fictional example.) Someone knocks and says, "I am from your internet company." She cannot tell if that is true. Opening the door feels risky. Sending him away feels rude. She has no one to ask, so she must guess, and she may lose the repair if she says no.

## The aha

Trust should come from verification, not only from a visitor's claim. Marta points her phone at the card. In about five seconds the screen says "Valid" and shows the technician's name, company, visit time and photo. She checks that the face is his, then she can choose to open or not.

She needs no app, no account and no phone call. She can check alone, at her own door. If a code is wrong, expired or cancelled, it only shows "not valid".

The public result shows only a few display fields. The client name and address are masked, but the visit reason is shown as written. No full token is stored. Only its SHA-256 hash is stored.

## A tip

For builders: design the public validation path first. Ask what a stranger with a phone needs to see, and expose only that. Make every failure look the same, so nobody can guess codes by trial. A small public surface is easier to protect. Then build the private screens around it. The aws-amplify skill kept this work on the current Amplify Gen 2 approach, not old code.

## What I learned

I learned how to join Amplify Gen 2 with DynamoDB and Cognito. I learned how to turn an idea into an app with Kiro. I used Kiro Crew in Conductor mode, and adding skills was easy. That kept my focus on the idea, not on the tools. The whole app used about half of my monthly student credits.

## What I would do differently

I tested with fictional companies and workers. Next time I would prefer to test with a real company, to tune its main pain points and the user experience. Real users would show me what my fictional tests could not.

## Cost

At current demo usage, KnockCheck costs $0, because it stays inside the AWS free tier. This is not a promise of $0 forever. More traffic or more stored photos could raise the cost.

## Category

#daily-life-enhancement

It fits daily life because a doorstep visit is an ordinary event for us all, and to feel safe at home is a part of it.

## Links

- [Live app](https://main.d3l0dt4q6w5bsz.amplifyapp.com)
- [Source repository](https://github.com/londoso/knockcheck)
- [Demo video on YouTube](https://youtu.be/gGoO-7Xwtvc)
