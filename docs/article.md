# KnockCheck: confirm who is knocking before you open the door

## The problem

Picture Marta, 74. She lives alone and is waiting for the internet technician. (Marta is a made-up example.) Someone knocks and says, "I am from your internet company." She is home by herself and cannot tell if that is true. Opening the door feels risky. Sending him away feels rude, and she may lose the repair. This small test, under stress, happens in so many homes every day. She has no one to ask, so she has to guess, and a guess is a poor way to stay safe. I believe she should feel calm in her own home. That is why I made this, and I hope it helps many families.

## The aha

I want her to get a clear answer in a few seconds, without help from anyone, and without feeling rushed or silly for asking.

So the company gives each technician a printed card with a QR code. Marta points her phone at it. In about five seconds, the screen says "Valid". It shows his name, his company, the time of the visit and his photo. She checks that the face matches. Then she can decide, calmly, whether to open the door or not.

She has no app to install. She has no account to create. She has no phone line to wait on. She can check the visitor alone, at her own door, and it costs her nothing. She does not need to be good with technology, and she does not need to read a manual. If she can use a phone, she can use this.

One more thing: the page shows only masked details, never his full data. If a code is wrong, expired or cancelled, the page simply says "not valid".

## A tip

I built this on AWS Amplify Gen 2. The aws-amplify skill kept me on the current Amplify Gen 2 approach. Without it, I might have copied old code that does not fit the new tool. It saved me time and kept my work tidy, because I did not have to stop and hunt for the right way each time.

## What I learned

I would test the live public page early. It is the page a resident opens at the door, so it has to work best. Next time I would try it on a real phone on day one, not at the end, and fix whatever feels slow. A tool like this must work on the first try for a tired, scared person.

I also used Kiro Crew in Conductor mode. Adding skills is easy, and that made the work calm and fast. I could keep my focus on Marta instead of the tools. The whole app used about half of my monthly student credits.

## Cost

This is the part I like best, and it matters a lot to me. It costs about $0 a month at demo scale. Everything fits in the free tier, so a small team can try it without a bill. That keeps the idea open to everyone, even to people who have little to spend.

## Category

#daily-life-enhancement

## Links

- Live app: https://main.d3l0dt4q6w5bsz.amplifyapp.com
- Repo: https://github.com/londoso/knockcheck
- Video: https://youtu.be/gGoO-7Xwtvc
