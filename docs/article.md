# KnockCheck: confirm who is knocking before you open the door

## The problem

Consider Marta, 74. She lives alone and is waiting for the internet technician. (Marta is a fictional example.) Someone knocks and says, "I am from your internet company." She is home by herself and cannot tell if that is true. Opening the door feels risky. Sending him away feels rude, and she may lose the repair. This small test, under stress, happens in many homes every day. She has no one to ask, so she has to guess, and a guess is a poor way to stay safe. KnockCheck is built on a simple belief: every resident should feel calm in their own home.

## The aha

The goal is a clear answer in a few seconds, without help from anyone, and without feeling rushed or silly for asking.

So the company gives each technician a printed card with a QR code. Marta points her phone at it. In about five seconds, the screen says "Valid". It shows his name, his company, the time of the visit and his photo. She checks that the face matches. Then she can decide, calmly, whether to open the door or not.

She has no app to install. She has no account to create. She has no phone line to wait on. She can check the visitor alone, at her own door, and it costs her nothing. She does not need to be good with technology, and she does not need to read a manual. If she can use a phone, she can use KnockCheck.

One more point: the page shows only masked details, never the visitor's full data. If a code is wrong, expired or cancelled, the page simply says "not valid".

## A tip

The project is built on AWS Amplify Gen 2. The aws-amplify skill kept the build on the current Amplify Gen 2 approach. Without it, the author might have copied old code that does not fit the new tool. The skill saved time and kept the work tidy, because the build did not have to stop and search for the right way each time.

## What I learned and what I would do differently

I learned how to join Amplify Gen 2 with traditional AWS services such as DynamoDB and Cognito. I also learned how to take an idea from the first sketch to a working app using Kiro. I would have liked to test the app with a real company, to adjust it to its main pain points and user experience. I did run tests with fictitious companies and workers.

I also used Kiro Crew in Conductor mode. Adding skills was easy, and that made my work calm and fast. It kept my focus on Marta instead of the tools. The whole app used about half of my monthly student credits.

## Cost

Cost matters to the project. KnockCheck costs about $0 a month at demo scale. Everything fits in the free tier, so a small team can try it without a bill. That keeps the idea open to everyone, even to people who have little to spend.

## Category

#daily-life-enhancement

## Links

- Live app: https://main.d3l0dt4q6w5bsz.amplifyapp.com
- Repo: https://github.com/londoso/knockcheck
- Video: https://youtu.be/gGoO-7Xwtvc
