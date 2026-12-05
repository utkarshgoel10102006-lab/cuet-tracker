Butki Prep Tracker - Installable CUET PWA

PUBLISH ON VERCEL (free, ~1-2 minutes)
1. Go to vercel.com (New Project) and upload/import the whole cuet_pwa folder (Framework Preset: Other, no build command needed).
   Or run: npx vercel --prod inside the cuet_pwa folder.
2. Open the https://...vercel.app link in Chrome on your phone.
3. Tap the in-app "Add to Home" / "Install" button (or Chrome menu -> Add to home screen / Install app).
   The installed app name will appear as "Butki Prep Tracker".

WHAT WAS FIXED & IMPROVED
- App name updated to "Butki Prep Tracker" across manifest, title, header, and iOS/Android home screen metadata.
- Fixed chapter detail interaction bug where "Switch to done", revision "+1 / -", checkboxes, and notes lost focus or did not register.
- Dedicated full-screen chapter detail view (hides dashboard when inside a chapter, restores scroll position on Back).
- Improved Chrome Add to Home Screen / PWA support: manifest id, display_override, vercel.json headers for sw.js & manifest.webmanifest, smart offline-first service worker with fast 2.5s navigation timeout, and an install banner + fallback guide.
- Added student profile switcher modal, custom chapter delete option, offline indicator badge, and full backup export/import (including streak days & exam date).

DATA NOTE
Progress is saved locally in your browser/app storage on that device. Use Export regularly to back up your data.
