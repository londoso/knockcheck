# KnockCheck — demo video script (under 3 minutes)

Target length: about 2 minutes 30 seconds. Keep it under 3:00; judges are not
required to watch past three minutes.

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

### 0:00–0:20 — The problem (hook)

**On screen:** the KnockCheck home page, which reads **"Who's at my door?"** Cut
to a person at home hearing a knock and hesitating by the door.

**Narration:** "Someone knocks and says, 'I'm from your internet company.' You're
home, and you have no way to know if that's true. Do you open the door, or not?
It's a small decision we all make under pressure, and impersonation at the
doorstep is a real risk."

### 0:20–0:30 — Introduce the app and the disclosure

**On screen:** stay on the KnockCheck home screen at the live URL.

**Narration `[DISCLOSURE]`:** "This is KnockCheck, built for the AWS Amplify your
Ideas Competition. It answers that everyday question in seconds, with no app and
no sign-in."

### 0:30–0:55 — Company signs in and adds a worker

**On screen:** click "Company sign in", sign in with email, land on the staff
area. Open Workers, type a worker name, choose a photo, click "Add worker"; the
worker appears in the list.

**Narration:** "A home-service company signs in and registers its field team.
Each worker has a name and a photo on file, kept private."

### 0:55–1:25 — Schedule a visit and get the QR

**On screen:** open Visits, pick the worker, pick a date and time, click
"Schedule". The QR code appears in the confirmation panel.

**Narration:** "Behind the scenes, the company schedules the visit, and that is
how the code reaches your door. KnockCheck mints a one-time code and shows it as
a QR, valid for 24 hours. Only the hash of the token is ever stored, never the
token itself."

### 1:25–2:00 — The door scan (the core moment)

**On screen:** split view. On the worker's phone, the QR from the visit. A second
phone scans it and opens the public validate page, which shows the worker's name,
the company, the scheduled time, and the photo.

**Narration:** "At the door, the worker shows the QR and you scan it with your
phone. In seconds the page shows exactly what you need: who the worker is, which
company sent them, when the visit was booked, and their photo, stamped Valid. No
login, no app, and nothing about you is collected. Now you can open the door
calmly."

### 2:00–2:25 — The failure cases (the trust guarantee)

**On screen:** open the validate page with an invalid token; it shows the single
generic "Not valid" message. Mention that an expired or cancelled visit shows the
exact same message.

**Narration:** "If the code is wrong, expired, or cancelled, every case shows the
same generic 'Not valid' message, so no one can probe which codes exist. The
message is plain: if the code is not valid, don't open the door."

### 2:25–2:35 — Close

**On screen:** the live URL on screen.

**Narration:** "KnockCheck. Confirm who is knocking before you open the door.
Built on AWS Amplify."

---

## Shot checklist

- Landing page (live URL visible)
- Staff sign-in
- Add a worker (name + photo)
- Schedule a visit; QR shown
- Scan the QR; identity confirmed with the four fields
- Invalid/expired token shows the generic "not valid" page
- Spoken competition disclosure is in the audio
- Description starts with `#AWSAmplifyCompetition`
