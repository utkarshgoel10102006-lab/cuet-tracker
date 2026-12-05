CUET Tracker v2 - installable PWA

PUBLISH (free, ~2 minutes)
Netlify: go to app.netlify.com/drop and drag the whole cuet_pwa folder in. You get an HTTPS link.
Vercel:  upload the folder as a new project (Framework: Other, no build command).
Then open the link in Android Chrome > menu > Install app.

UPDATING LATER
Re-upload the folder to the same site. The app now checks the network first, so phones pick up the new version on the next open.

WHAT'S NEW IN v2
- Custom chapters you add are now saved (they vanished on reload before)
- Import button to restore an Export backup (e.g. on a new phone)
- Revision counters can go down (-) as well as up (+1)
- Exam date countdown, daily study streak, "Continue" shortcut
- Status filters: Not started / In progress / Completed / Weak
- Per-chapter notes and a Weak-chapter star
- Phone back button returns from a chapter instead of closing the app
- Dark mode (follows phone setting), proper maskable icons, safer offline updates

DATA NOTE
Progress lives in the browser on that phone. Export regularly. No cross-device sync yet.
