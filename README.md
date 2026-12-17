# Jaipur Dash

Game developed by Kshitij Jain

Jaipur Dash is a three-lane arcade runner set on a fictional eight-stop route through Jaipur. Dodge trains, jump over maintenance crates, slide under raised barriers and collect coins. Bright headlights mark oncoming trains. The opening train and rooftop trains stay parked. Yellow arrows mark an optional ramp to a train roof.

## Run locally

The browser build is included. For a shared local scoreboard run `node server.cjs` with Node 22.13+ and visit http://127.0.0.1:8137. Scores persist in `~/.jaipur-dash.sqlite`. The server listens on loopback only. You can also run a static version with browser-only rankings.

 With Python 3 installed, open a terminal in this folder and run

```sh
python3 -m http.server 8137 --bind 127.0.0.1
```

Open [Jaipur Dash](http://127.0.0.1:8137/) in a modern browser. Use the local server so the browser can load JavaScript modules and 3D models. Press Ctrl+C in the terminal to stop it.

## Play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Start Endless | Click anywhere on the track, Enter, Space or any arrow key | Tap the game screen |
| Start Daily | Tab to Daily Run, then Enter | Tap Daily Run |
| Change lanes | Left or right arrow | Swipe left or right |
| Jump | Space or up arrow | Swipe up |
| Slide | Down arrow | Swipe down |
| Retry | Enter | Tap Run Again |

Station names appear on screen. Music and effects play without spoken announcements or police dialogue. Use the Sound button to mute or unmute. Run Again keeps the selected mode. Reload the page to choose a different mode.

**Endless** generates a fresh layout. **Daily Run** uses the device's local date to give players the same obstacle and coin sequence that day. Each date has its own best score. Scores stay in this browser's local storage for the current site. Clearing site data removes them.

## Scoring and pickups

After 10 seconds, some rows require a jump or slide on the ground. These appear every fourth row, then every third row after 36 seconds. The approach time gradually drops from 2.25 to 1.25 seconds over 55 seconds.

- Leave a train’s lane in the last quarter-second before contact to earn 50 points. You must pass the train safely.
- Jump over a crate or slide under a beam for 25 points. Consecutive clears earn 2×, 3× and then 5× on the second, third and fourth clear. Taking an open lane past a barrier breaks the streak. Train-only rows preserve it.
- The first pickup appears on row four. Later pickups are at least seven rows apart and only appear in open lanes. The magnet collects road coins across all lanes for 10 seconds. A shield blocks one hit. Double score lasts 10 seconds and stacks with the combo. The hoverboard lasts 8 seconds or until it absorbs a hit. A board protects the shield while active.
- Every 50 coins triggers 10 seconds of Fever. You run 40% faster and survive collisions without spending the shield or board. The meter below the score tracks progress.
- Multipliers apply to new distance points and bonuses. They do not multiply coins.

## Run Club

Open Run Club on the title screen or Ranks & rewards after a run. Three missions refresh at local midnight. Road and roof coins plus mission payouts buy cosmetics in the Locker. Progress stays in this browser and origin. A new personal record after the first run triggers confetti.

The Hawa Mahal sunset setting stays throughout the run. The fixed sunset panorama uses the top panel of assets/jaipur.png. Pedestrian walk cycles use the runner rig. The sunset fades into night during the first minute. Traffic stays outside the playable lanes. Sound controls music and effects together.

## Online scores

The Vercel function in `api/scores.js` uses server-side `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Set both in the hosting project and deploy the site with the function. Never put credentials in browser files. Without a configured endpoint, Ranks shows local runs. Submitting a score explicitly publishes the nickname and best Endless score. The casual board accepts client-reported scores, keeps the best per nickname and has no identity verification or anti-cheat.

## Share the game

For static hosting, copy the following files and folders together, keeping their relative paths.

- `index.html`, `style.css`, `game.js`, `club.js` and `game-audio.js`
- `assets/`, including the compiled renderer, models, logos, fallback sprites and Three.js license
- `preview/runner.png`, the start-screen runner image

No account, database or application server is required.

## Edit the renderer

`game.js` handles controls, scoring, spawns and collisions. `game-audio.js` handles sound. Both load directly in the browser.

`game-scene.js` imports `runner-motion.js`, `rooftop.js`, `pink-city.js` and `station.js`. After editing these modules, rebuild `assets/game.min.js` from the project root using Node.js and npm.

```sh
npm install --no-save --package-lock=false three@0.187.0 esbuild
npx esbuild game-scene.js --bundle --minify --format=esm --outfile=assets/game.min.js
```

Keep the [Three.js license](assets/vendor/three-LICENSE.txt) with the distributed game.

## Chase and challenges

Use Theme on the start screen to cycle through Jaipur, Diwali, Holi and Uttarayan. Monsoon, Gold Rush (double coins) and Kite Parade appear during runs.

An unprotected barrier hit starts a seven-second pursuit when available. Escape for 50 points. Another unprotected hit during the 25-second cooldown ends the run. Trains remain lethal without protection. Revive once for 50 wallet coins with three seconds of protection.

After a run select Challenge a friend. Hosted games copy a score link. Local games copy a JD code for Run Club → Friends. Challenges compare scores and do not require an account.
