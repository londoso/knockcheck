# KnockCheck: confirm who is knocking before you open the door

## The problem

Picture Marta, 74. She lives alone and waits for the internet man. This is a made-up case. A man knocks and says, "I am from your internet firm." She is home by herself and can not tell if it is true. To open the door feels risky. To send him off feels rude, and she may lose the fix. It is a small test, under stress, in so many homes, each day. She has no one to ask. She just has to guess, and a guess is a poor way to stay safe. I think she should be able to feel calm in her own home, and that is why I made this.

## The aha

I want her to get an answer in a few secs, with no help from a soul.

So the firm gives each man a paper pass with a QR code. Marta points her phone at it. In about five seconds, the screen says "Valid". It shows his name, his firm, the time of the visit and his photo. She sees if the face is the same. Then she can open the door, or not.

She has no app to get. She has no account to make. She has no line to call. She can check the guest alone, in five seconds, at her own door. It is quick, and it is free for her to use. She does not need to be good with tech. If she can use a phone, she can use this.

One more thing: the page shows only masked info, not his full data. If a code is bad, old or void, it just says "not valid".

## A tip

I built this on AWS Amplify Gen 2. The aws-amplify skill kept me on the current Amplify Gen 2 way. Else I might copy old code that does not fit the new tool. It saved me time, and it kept my work clean. I did not need to stop and hunt for the right way each time.

## What I learned

I would test the live public path early. That is the page a resident opens, so it must work best. Next time I would try it on a real phone on day one, not at the end, and fix what feels slow. A tool like this must work for a tired, scared person on the first try.

I also used Kiro Crew in Conductor mode. It is easy to add skills, and that made the work calm and fast. I could keep my focus on Marta, not on the tools. The whole app took about half of my monthly student credits.

## Cost

This is the part I like best. About $0 a month at demo scale. It all fits in the free tier, so a small team can try it with no bill. That keeps the idea open to all.

## Category

#daily-life-enhancement

## Links

- Live app: https://main.d3l0dt4q6w5bsz.amplifyapp.com
- Repo: https://github.com/londoso/knockcheck
- Video: https://youtu.be/gGoO-7Xwtvc
