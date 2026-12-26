# iPhone app

The app runs the game from files inside it. No server, no Claude, no web pages.

- `web.js` copies the game into `ios/Web`, swaps the web fonts for bundled ones and adds `ios.js`. It prints the app's name, which is the `<title>` in `index.html`. That is the only place the name is set.
- `web-src/ios.js` is the page's side: saves and Game Center scores. `App/Game.swift` answers it.
- Co-op (`web-src/coop.js` and the `#if COOP` parts of the Swift code) is left out of the launch version. One line in `project.yml` brings it back.
- `App/Main.swift` opens the full-screen web view and serves the files.
- Saves: a file on the phone, plus a copy in the player's iCloud (`Cloud` in `Main.swift`), one key per phone. `merge()` in `meta.js` joins them and only ever adds progress. The app ID needs iCloud switched on.
- Sound plays on silent, which Halen asked for. `G.sound` in `ios.js` picks the audio session. A simulator has no silent switch, so check that on a real iPhone.
- `test/probe.js` presses the ability buttons and checks the sound inside the real app on every build.
- `project.yml` becomes the Xcode project through XcodeGen.
- `icon.js` draws the icon as flat shapes with one outline (Halen asked for no small inner black lines). `test/app.js` runs the app's pages with a stand-in for the Swift side.
- `.github/workflows/iphone.yml` runs only by hand, because Mac minutes are few. One run builds, tries the app on a simulated iPhone and, with "upload" ticked, sends it to TestFlight.

App ID: `io.github.minno404.twinstick`. It holds no game name, because it can't change later.

Leaderboards to make in App Store Connect (the IDs must match `Game.swift`):

| Name | ID | Type | Sort |
|---|---|---|---|
| Best wave | `best.wave` | Classic | High to low |
| This week | `weekly.score` | Recurring, starts a Monday 00:00 UTC, lasts 7 days, restarts every 7 days | High to low |
| Level | `hunter.level` | Classic | High to low |
| Boss Rush | `boss.rush` | Classic, score format Elapsed Time to the second | Low to high |

Co-op between real iPhones needs TestFlight to check.
