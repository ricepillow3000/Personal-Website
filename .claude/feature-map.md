# Resume game feature map (GEN-76)

Public static site, no accounts, no admin: walk it as an anonymous visitor on a laptop (1440x900) and a phone (Pixel 7). Routes are hashes (src/main.js:139): `#/` title, `#/board`, `#/stats`, `#/missions`, `#/skills`, `#/side-quests`, `#/different`, `#/contact`, `#/system`, `#/quick`, `#/secret`.

## Start it locally
- `npm install`, then `npm run dev` (Vite, source page app.html), or `npm run build && npm run preview` for the built copy at http://localhost:4173 (what the tests use).
- Gate: `npm test` (Playwright, tests/e2e/site.spec.js, desktop and phone projects). `npm run site` builds the root files; CI fails when they do not match the code.

## Features
| Feature | User path | Working looks like | Covered by |
|---|---|---|---|
| Loading screen | open `/`, wait for the bar, press "ENTER THE STATION" | TAKE YOUR TIME letters fill with the load; the button shows at 100 and dives to the title; sound turns on | site.spec.js "loading screen" (2 tests) |
| Title and PRESS START | `#pressStart` (the title's only button) | date sticker, JOHN NGUYEN, one card (role + hook), PRESS START in THE PLAN's red slab; inside Instagram or LinkedIn it first offers OPEN IN BROWSER or KEEP PLAYING HERE; then SAVE DATA; train enters, board lands | site.spec.js "title -> PRESS START", "PRESS START: the train bursts" |
| SAVE DATA | pick a file in `#saves` (5 files; a first visit starts on one tap); CLEAR DATA tag asks twice; `.sv-quick` 1-PAGE RESUME | new game starts clean in its own file; old file keeps its progress; returning visitor can CONTINUE; 1-PAGE RESUME opens Quick View | site.spec.js "SAVE DATA" (4 tests), "progress is saved" |
| THE PLAN board | `#/board`: point at or tap a chapter | six chapters in order (stats, missions, skills, side-quests, different, contact); only the picked one shows its plain tag (about me, projects...); number, stickers, big word follow the pick; fits one phone screen | site.spec.js "THE PLAN" (4 tests) |
| Chapter pages and NEXT EPISODE | open a chapter; push past the bottom or press the next card | each chapter arrives with its own transition; the next chapter rolls | site.spec.js "NEXT EPISODE", "guided ride" |
| Stop strip and line map | on any chapter, read the strip | numbered tickets 01-06, the dagger in yours, only your station's name shown (the other five for screen readers) | site.spec.js "the guide", "the line map" |
| Case files | MISSIONS: open a case file | dossier with objectives, loot, live links; Back closes it; focus trapped and returned | site.spec.js "case file opens", "an open file traps focus", "Back closes an open case file" |
| CLEARED | in a case file press its project link, return to the tab | case marked CLEARED only after a real visit and return | site.spec.js "a case is CLEARED only after..." and "every CASE LOG item can be reached" |
| Menu | `#menuBtn` or Ctrl+K; number keys | opens on the first item, Esc closes and returns focus; every item fits short screens | site.spec.js "menu: opens with focus", "Ctrl+K", "every menu item fits" |
| Quick View and PDF | `#/quick`, Q, or SAVE DATA's 1-PAGE RESUME; `#quickPdf` | one-page paper, PDF link returns a real PDF, no phone number | site.spec.js "Quick View has the real PDF", "the downloadable resume PDF has no phone number" |
| Contact | `#/contact`, the HUD plate and the title CONNECT card | LinkedIn first, then GitHub and email; never a phone number | site.spec.js "contact leads with LinkedIn", "contact plate", "title: the CONNECT card" |
| ?company= note | `/?company=Google` | personal note on THE PLAN; hostile text shows as plain text | site.spec.js "?company=" (3 tests) |
| Secrets and achievements | `#achBtn`; flip the GPA star on STATS; tap JOHN 5 times in the menu; catch the bee (`?bee` speeds it) | each of the 6 unlocks and survives reload; all six open the director's cut `#/secret` | site.spec.js "off-the-record star", "dev console", "non-developers", "all 6 secrets", "the director's cut" |
| Sound | `#soundBtn` or key M; SETTINGS credits | nothing plays before the first tap; mute is remembered; pause on leave, resume on return | site.spec.js "sound: ..." (6 tests) |
| Settings page | `#/system` | credits for every recording, privacy link | site.spec.js "SETTINGS credits every real recording" |
| Privacy page | `/privacy.html`, "BACK TO THE PLAN" | page loads; back skips the loader | site.spec.js "privacy page" |
| Keyboard | 2 opens chapter 2, Q Quick View, Esc back, F flip | lands on the right screen with real focus | site.spec.js "keyboard: 2 opens chapter 2", "with motion on" focus tests |
| Phone layout | phone, upright and sideways | no sideways scroll, thumb-sized targets, turn-your-phone reminder once, tap for full screen | site.spec.js "phone: no horizontal scroll", "turn your phone", "sideways phones" |
| Zoom lock | pinch and double tap | page never zooms or reloads | site.spec.js "zoom lock", "zoom is safe" |
| Corrupt save and hostile input | edit localStorage by hand | site still loads, nothing injected | site.spec.js "a corrupted or hostile save" |
| No phone number | search built site and PDF | none anywhere | site.spec.js "no phone number in the built site" |
| Title calendar, billboard, station lights | watch the title | date and weather from the visitor's clock; TAKE YOUR TIME billboard; tubes flicker | site.spec.js "title calendar", "city billboard", "station" tests |
| Built site matches code | `npm run site` | root files unchanged | .github/workflows/ci.yml |
