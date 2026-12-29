#!/usr/bin/env bash
# Builds video/knockcheck-demo.mp4 from video/narration.txt (one line per scene).
# Voice: Piper neural TTS (en_US-hfc_male-medium, CC BY-NC-SA 4.0: see docs/video-script.md credit) by default; set VOICE=<macOS voice>
# (e.g. VOICE=Samantha) to use `say` instead. Piper needs a python 3.11 venv:
#   python3.11 -m venv /tmp/pv/venv && /tmp/pv/venv/bin/pip install piper-tts   (override: PIPER_PY)
# Model downloads once from the public rhasspy/piper-voices repo (no key, no account).
# Needs: node + repo playwright (chromium), and an ffmpeg with libx264+aac
# (set FFMPEG=/path/to/ffmpeg). Visuals: live public pages recorded with Playwright;
# staff scenes are rendered from the live app CSS with SYNTHETIC data (no sign-in).
set -euo pipefail
cd "$(dirname "$0")/.."
FFMPEG="${FFMPEG:-ffmpeg}"
BASE="${BASE:-https://main.d3l0dt4q6w5bsz.amplifyapp.com}"
W=video/build; mkdir -p "$W" logs
rm -f "$W"/list.txt "$W"/*.webm "$W"/*.mp4 "$W"/*.aiff "$W"/*.wav "$W"/dur.json

# 1. narration: one clip per line (10 lines = 10 scenes; scene length = clip length + 0.8 s)
# 0.15 s fade in and out on every clip (no clicks at the joins); the areverse pair fades the tail.
FADE="volume=-3dB,afade=t=in:d=0.15,areverse,afade=t=in:d=0.15,areverse"  # -3 dB: Piper peaks at 0 dBFS
PIPER_PY="${PIPER_PY:-/tmp/pv/venv/bin/python}"
PIPER_MODEL="${PIPER_MODEL:-en_US-hfc_male-medium}"
PIPER_PATH="${PIPER_PATH:-en/en_US/hfc_male/medium}"  # path inside rhasspy/piper-voices
M=video/build/models; mkdir -p "$M"
if [ -z "${VOICE:-}" ]; then
  if [ ! -f "$M/$PIPER_MODEL.onnx" ]; then
    U="https://huggingface.co/rhasspy/piper-voices/resolve/main/$PIPER_PATH/$PIPER_MODEL"
    curl -fL -o "$M/$PIPER_MODEL.onnx" "$U.onnx"; curl -fL -o "$M/$PIPER_MODEL.onnx.json" "$U.onnx.json"
  fi
fi
i=0
while IFS= read -r line; do
  i=$((i+1))
  if [ -n "${VOICE:-}" ]; then
    say -v "$VOICE" -r "${RATE:-150}" -o "$W/n$i.aiff" "$line"
    "$FFMPEG" -hide_banner -loglevel error -y -i "$W/n$i.aiff" -af "$FADE" -ar 44100 -ac 1 "$W/n$i.wav"
  else
    printf '%s' "$line" | "$PIPER_PY" -m piper -m "$M/$PIPER_MODEL.onnx" --length-scale "${LENGTH_SCALE:-1.2}" -f "$W/n$i.raw.wav" >/dev/null 2>&1
    "$FFMPEG" -hide_banner -loglevel error -y -i "$W/n$i.raw.wav" -af "$FADE" -ar 44100 -ac 1 "$W/n$i.wav"
  fi
done < video/narration.txt
N=$i

# 2. clip durations (seconds) from the wav headers
node -e '
const fs=require("fs");const o=[];
for(let i=1;i<='$N';i++){const b=fs.readFileSync("'$W'/n"+i+".wav");
 let p=12,rate=0,bytes=0;while(p<b.length){const id=b.toString("ascii",p,p+4),sz=b.readUInt32LE(p+4);
 if(id==="fmt ")rate=b.readUInt32LE(p+12);if(id==="data"){bytes=Math.min(sz,b.length-p-8);break}p+=8+sz}
 o.push(+(bytes/(rate*2)+0.8).toFixed(2));}
fs.writeFileSync("'$W'/dur.json",JSON.stringify(o));'

# 3. record scenes (needs `npm ci` for playwright + qrcode)
BASE="$BASE" OUT="$W" node --input-type=module - <<'JS'
import { chromium } from 'playwright'
import QRCode from 'qrcode'
import fs from 'node:fs'
import path from 'node:path'
const { BASE, OUT } = process.env
const D = JSON.parse(fs.readFileSync(`${OUT}/dur.json`, 'utf8'))
const photo = path.resolve('src/assets/sample-worker.jpg')
const photoUrl = 'data:image/jpeg;base64,' + fs.readFileSync(photo).toString('base64')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const host = BASE.replace('https://', '')
const qr = await QRCode.toDataURL(`${BASE}/v/demo`, { width: 360, margin: 1 })

const pill = (page, text) => page.evaluate((t) => {
  const d = document.createElement('div')
  d.textContent = t
  d.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#111;color:#fff;font:600 22px system-ui;padding:10px 24px;border-radius:99px;z-index:99999;opacity:.9'
  document.body.appendChild(d)
}, text)

const nav = `<nav class="staff__nav"><a class="staff__brand"><span class="staff__wordmark">KnockCheck</span><span class="staff__company">Acme Plumbing</span></a>
<div class="staff__links"><a>Visits</a><a>Workers</a><a>Vouchers</a></div>
<div class="staff__user"><button class="staff__avatar"><span class="staff__avatar-initial">A</span></button></div></nav>`
const shell = (inner) => `<div class="staff">${nav}<main class="staff__main">${inner}</main></div>`
const th = (a) => a.map((x) => `<th>${x}</th>`).join('')

const scenes = [
  // 1 hook: live Home, slow scroll
  async (page, d) => {
    await page.goto(BASE); await page.waitForTimeout(800); await pill(page, host)
    const t0 = Date.now(); return async () => {
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      while (Date.now() - t0 < d * 1000 * 0.9) {
        const f = (Date.now() - t0) / (d * 1000 * 0.9)
        await page.evaluate((y) => scrollTo(0, y), Math.min(max, max * 0.6 * f)); await sleep(100)
      }
    }
  },
  // 2 why it matters: live Home, scrolled to the hero card
  async (page) => { await page.goto(BASE); await page.waitForTimeout(800); await pill(page, host); await page.evaluate(() => scrollTo(0, 220)); return async () => {} },
  // 3 disclosure: live Home top
  async (page) => { await page.goto(BASE); await page.waitForTimeout(800); await pill(page, host); return async () => {} },
  // 4 workers: real sign-in screen, then rendered Workers page (synthetic)
  async (page, d) => {
    await page.goto(`${BASE}/app`); await page.waitForTimeout(1500); await pill(page, `${host}/app`)
    return async () => {
      await sleep(3500)
      await page.evaluate(([html]) => { document.getElementById('root').innerHTML = html }, [shell(`
        <div class="page-head"><h1>Workers</h1><p class="sub">Your field team</p></div>
        <div class="card"><h2>New worker</h2><form id="f" onsubmit="return false">
          <label>Name<input id="n" required></label>
          <label>Email (required — the worker signs in with this)<input id="e" type="email" required></label>
          <label>Photo (required)<input id="p" type="file" accept="image/jpeg,image/png"></label>
          <button id="b" class="btn btn--primary">Add worker</button></form></div>
        <table><thead><tr>${th(['Name','Email','Photo','Notify','Actions'])}</tr></thead><tbody id="tb">
        <tr><td>Marta Reyes</td><td>marta.reyes@example.com</td><td>on file</td><td></td><td><button class="btn btn--danger">Delete</button></td></tr></tbody></table>`)])
      await pill(page, `${host}/app/workers  (rendered scene, sample data)`)
      await sleep(1000)
      await page.type('#n', 'Carlos Pérez', { delay: 60 }); await page.type('#e', 'carlos.perez@example.com', { delay: 30 })
      await page.setInputFiles('#p', photo); await sleep(1200)
      await page.click('#b'); await page.evaluate(() => {
        document.getElementById('tb').insertAdjacentHTML('beforeend', '<tr><td>Carlos Pérez</td><td>carlos.perez@example.com</td><td>on file</td><td></td><td><button class="btn btn--danger">Delete</button></td></tr>')
        const m = document.createElement('p'); m.className = 'ok'; m.textContent = 'Worker added.'
        document.querySelector('.page-head').after(m)
      })
    }
  },
  // 5 visits + QR: rendered (synthetic)
  async (page) => {
    await page.goto(BASE); await page.waitForTimeout(800)
    await page.evaluate(([html]) => { document.getElementById('root').innerHTML = html }, [shell(`
      <div class="page-head"><h1>Visits</h1><p class="sub">Schedule a visit and hand its QR to the worker</p></div>
      <div id="co"></div>
      <div class="card"><h2>Schedule a visit</h2><form onsubmit="return false">
        <label>Worker<select id="w"><option value="">— choose —</option><option>Carlos Pérez</option><option>Marta Reyes</option></select></label>
        <label>Date and time<input id="t" type="datetime-local"></label>
        <label>Client full name<input id="c"></label>
        <label>Client full address<textarea id="a" rows="2"></textarea></label>
        <label>Reason for visit<input id="r"></label>
        <button id="b" class="btn btn--primary">Schedule</button></form></div>
      <table><thead><tr>${th(['Date and time','Worker','Client','Address','Reason','Status','Actions'])}</tr></thead><tbody id="tb"></tbody></table>`)])
    await pill(page, `${host}/app/visits  (rendered scene, sample data)`)
    return async () => {
      await sleep(1500)
      await page.selectOption('#w', 'Carlos Pérez'); await sleep(600)
      await page.fill('#t', '2027-01-12T15:00'); await sleep(600)
      await page.type('#c', 'Elena Martinez', { delay: 45 })
      await page.type('#a', '742 Evergreen Terrace, Springfield', { delay: 25 })
      await page.type('#r', 'Internet installation', { delay: 30 }); await sleep(800)
      await page.click('#b')
      await page.evaluate(([q, link]) => {
        document.getElementById('co').innerHTML = `<div class="callout-ok"><div class="co-title">Visit scheduled · QR for the door</div><img class="co-qr" src="${q}" alt="QR"><p class="co-hint">The worker shows this QR at the door; the resident scans it to confirm the visit. The code is valid for 24 hours after the scheduled time.</p><a class="co-link">${link}</a></div>`
        document.getElementById('tb').innerHTML = '<tr><td>1/12/2027, 3:00 PM</td><td>Carlos Pérez</td><td>Elena Martinez</td><td>742 Evergreen Terrace, Springfield</td><td>Internet installation</td><td><span class="badge">scheduled</span></td><td><button class="btn btn--danger">Cancel</button></td></tr>'
        scrollTo(0, 0)
      }, [qr, `${BASE}/v/demo`])
    }
  },
  // 6 door scan: REAL live /v/demo (public example card, masked fields only)
  async (page) => { await page.goto(`${BASE}/v/demo`); await page.waitForTimeout(1500); await pill(page, `${host}/v/…`); return async () => {} },
  // 7 privacy: same live page, overlay on what it does not show
  async (page) => {
    await page.goto(`${BASE}/v/demo`); await page.waitForTimeout(1500)
    await page.evaluate(() => {
      const d = document.createElement('div'); d.textContent = 'Masked. No login. No app. Nothing about you collected.'
      d.style.cssText = 'position:fixed;left:0;right:0;bottom:12%;text-align:center;font:700 40px system-ui;color:#fff;background:rgba(17,17,17,.88);padding:24px;z-index:99999'
      document.body.appendChild(d)
    })
    return async () => {}
  },
  // 8 invalid: REAL live page with a bogus token
  async (page) => { await page.goto(`${BASE}/v/not-a-real-code`); await page.waitForTimeout(2500); await pill(page, `${host}/v/…`); return async () => {} },
  // 9 resident tips: rendered text cards using the app CSS
  async (page, d) => {
    await page.goto(BASE); await page.waitForTimeout(800)
    await page.evaluate(() => {
      document.getElementById('root').innerHTML = `<div style="min-height:100vh;display:flex;flex-direction:column;justify-content:center;gap:22px;padding:0 12%;background:#fff">
        <h1 style="margin:0 0 6px">What the resident should do</h1>
        ${['Scan the QR yourself.', 'Don\u2019t trust a printed name alone.', 'Not valid? Keep the door closed.'].map((t, i) => `<div class="card tip" style="opacity:0;transition:opacity .6s;font:600 40px system-ui;padding:28px 36px">${i + 1}. ${t}</div>`).join('')}</div>`
    })
    return async () => {
      const cards = await page.$$('.tip')
      for (let i = 0; i < cards.length; i++) {
        await sleep(d * 1000 * 0.18)
        await cards[i].evaluate((e) => { e.style.opacity = 1 })
      }
    }
  },
  // 10 close: live Home with the URL large
  async (page) => {
    await page.goto(BASE); await page.waitForTimeout(800)
    await page.evaluate((h) => {
      const d = document.createElement('div'); d.textContent = h
      d.style.cssText = 'position:fixed;inset:auto 0 12% 0;text-align:center;font:700 48px system-ui;color:#fff;background:rgba(17,17,17,.88);padding:26px;z-index:99999'
      document.body.appendChild(d)
    }, host)
    return async () => {}
  },
]

const browser = await chromium.launch()
const offs = []
for (let i = 0; i < scenes.length; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } })
  const page = await ctx.newPage()
  const c0 = Date.now()
  const act = await scenes[i](page, D[i])
  const off = (Date.now() - c0) / 1000
  const t0 = Date.now()
  await act()
  const left = D[i] * 1000 - (Date.now() - t0)
  if (left > 0) await sleep(left)
  const v = page.video(); await ctx.close()
  fs.renameSync(await v.path(), `${OUT}/s${i + 1}.webm`)
  offs.push(+off.toFixed(2))
}
await browser.close()
fs.writeFileSync(`${OUT}/offs.json`, JSON.stringify(offs))
JS

# 4. per-scene mp4 (trim load time, pad/trim to clip length), then concat
n=0
for k in $(seq 1 $N); do
  d=$(node -e "console.log(require('./$W/dur.json')[$k-1])")
  o=$(node -e "console.log(require('./$W/offs.json')[$k-1])")
  "$FFMPEG" -hide_banner -loglevel error -y -ss "$o" -i "$W/s$k.webm" -i "$W/n$k.wav" \
    -filter_complex "[0:v]fps=30,scale=1920:1080,tpad=stop_mode=clone:stop_duration=3,format=yuv420p[v];[1:a]apad[a]" \
    -map "[v]" -map "[a]" -t "$d" -c:v libx264 -preset fast -crf 21 -c:a aac -b:a 128k -ar 44100 "$W/c$k.mp4"
  echo "file 'c$k.mp4'" >> "$W/list.txt"
done
"$FFMPEG" -hide_banner -loglevel error -y -f concat -safe 0 -i "$W/list.txt" -c copy -movflags +faststart video/knockcheck-demo.mp4
echo "built video/knockcheck-demo.mp4"
