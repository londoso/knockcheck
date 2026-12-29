# KnockCheck — demo video script (under 3 minutes)

Target length: about 2 minutes 40 seconds (387 spoken words at roughly
150 words per minute). Keep it strictly under 3:00. The spoken lines are the
same text as `video/narration.txt`; keep the two files in sync.

Tone: calm, confident, plain English. Short sentences, contractions, no hype.

## Mandatory contest disclosures (do not skip)

- **Spoken line (required):** the narrator must say, out loud, that this video
  was made for the **AWS Amplify your Ideas Competition**. The line is marked
  `[DISCLOSURE]` in the script below and must stay in the recording.
- **Video description (required):** the description of the uploaded video MUST
  **start** with the hashtag `#AWSAmplifyCompetition` on its first line, before
  any other text or links.
- **Upload (required):** publish the video on YouTube, Vimeo, Facebook Video, or
  Youku; it must be public, reachable by a link, and under three minutes.
- **No third-party material:** use no third-party trademarks, and no copyrighted
  music or footage you do not have rights to. Prefer silence or royalty-free
  audio you are licensed to use.

---

## Script

### 0:00–0:14 — The problem (hook)

**On screen:** the KnockCheck home page, whose headline reads **"Look before you
open."** Cut to a person at home hearing a knock and hesitating by the door.

**Narration:** Someone knocks and says, "I'm from your internet company." You're home. You have no way to know if that's true. So, do you open the door?

### 0:14–0:30 — Why it matters

**On screen:** the home page hero (sample worker card with the green "Valid"
badge).

**Narration:** It's a small decision, but it matters. Pretending to be a service worker is a real way to get inside a home. And most of us just don't want to be rude. KnockCheck helps you look before you open.

### 0:30–0:50 — Introduce the app and the disclosure

**On screen:** stay on the home page at the live URL; the headline "Look before
you open." is visible.

**Narration `[DISCLOSURE]`:** This video was made for the AWS Amplify your Ideas Competition. KnockCheck is built on AWS Amplify, and it gives you a calm answer in seconds. You don't need an app. You don't need to sign in. Let's walk through it, step by step.

### 0:50–1:08 — Company signs in and adds a worker

**On screen:** click "Company sign in", sign in with email, land on the staff
area. Open Workers, type a worker name, choose a photo, click "Add worker"; the
worker appears in the list.

**Narration:** Here's how it works. A home-service company signs in and adds its team. Each worker has a name and a photo. The photo stays private. It's never public.

### 1:08–1:30 — Schedule a visit and get the QR

**On screen:** open Visits, pick the worker, pick a date and time, click
"Schedule". The QR code appears in the confirmation panel.

**Narration:** Then the company schedules a visit. KnockCheck creates a one-time code and shows it as a QR. The code is valid for 24 hours. And we never keep the code itself. We store only its SHA-256 hash. So even the stored data can't be turned back into a working code. If a visit is cancelled, that code stops working.

### 1:30–1:55 — The door scan (the core moment)

**On screen:** split view. On the worker's phone, the QR from the visit. A second
phone scans it and opens the public check page, which shows the worker's name,
the company, the scheduled time, and the photo, with a clear "Valid" result.

**Narration:** Now, the moment at the door. The worker shows you the QR. You scan it with your own phone. The page shows the worker's name, the company, the time of the visit, and their photo. Your phone shows a clear "Valid." Take a moment. Compare the face to the person in front of you. Then decide.

### 1:55–2:12 — What the page does not show (privacy)

**On screen:** point at the masked client name and address (asterisks) on the
check page. Overlay text: "Masked. No login. No app. Nothing about you
collected."

**Narration:** Look at what the page doesn't show. The client's name and address are masked. No full personal details are ever shared. The photo is only shown through this check. And nothing about you is collected. There's no login, and no app.

### 2:12–2:28 — Wrong, expired or cancelled codes (the trust guarantee)

**On screen:** open the check page with an invalid code; it shows the generic
"Not valid" page. Say that an expired or cancelled visit shows the exact same
page.

**Narration:** What if the code is wrong? Or expired? Or the visit was cancelled? Every one of those shows the same message: "Not valid." It never says which one it was. So nobody can use this page to guess which codes exist.

### 2:28–2:45 — What the resident should do

**On screen:** three short text cards: "Scan the QR yourself." "Don't trust a
printed name alone." "Not valid? Keep the door closed."

**Narration:** So here's a simple habit. Scan the QR yourself. Don't trust a printed name on its own. And if you see "Not valid," keep the door closed. You can always say no. You never have to open.

### 2:45–2:52 — Close

**On screen:** the live URL on screen.

**Narration:** KnockCheck. Look before you open. Built on AWS Amplify, for the AWS Amplify your Ideas Competition.

---

## Shot checklist

- Home page with headline "Look before you open." (live URL visible)
- Staff sign-in
- Add a worker (name + photo)
- Schedule a visit; QR shown
- Scan the QR; identity confirmed with name, company, time and photo
- Masked client name and address visible on the check page
- Invalid/expired token shows the generic "Not valid" page
- Resident tip cards on screen
- Spoken competition disclosure is in the audio
- Description starts with `#AWSAmplifyCompetition`

---

## Video description (paste)

Line 1 must be `#AWSAmplifyCompetition`. Then paste this credit line (keep it):

```
#AWSAmplifyCompetition
Voice: Piper (rhasspy/piper-voices) model en_US-hfc_male-medium. Dataset: Hi-Fi Captain, https://ast-astrec.nict.go.jp/en/release/hi-fi-captain/ . License: CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en
```

The MODEL_CARD lists only the dataset URL and the license URL (no other credit text). The voice is non-commercial and share-alike: fine for a contest video, not for a paid product. See `logs/video-check.md`.
