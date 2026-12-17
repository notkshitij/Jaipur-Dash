# Jaipur Dash

Game developed by Kshitij Jain

Jaipur Dash is a three-lane arcade runner set on a fictional eight-stop route through Jaipur. Dodge trains, jump over maintenance crates, slide under raised barriers and collect coins. Yellow arrows mark an optional ramp to a train roof.

## Run locally

The browser build is included. With Python 3 installed, open a terminal in this folder and run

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

A chime and Hindi announcement play once at each station. Use the Sound button to mute or unmute. Run Again keeps the selected mode. Reload the page to choose a different mode.

**Endless** generates a fresh layout. **Daily Run** uses the device's local date to give players the same obstacle and coin sequence that day. Each date has its own best score. Scores stay in this browser's local storage for the current site. Clearing site data removes them.

## Scoring and pickups

After 12 seconds, some rows require a jump or slide on the ground. These appear every fourth row, then every third row after 45 seconds. The approach time gradually drops from 2.25 to 1.3 seconds over the first minute.

- Leave a train’s lane in the last quarter-second before contact to earn 50 points. You must pass the train safely.
- Jump over a crate or slide under a beam for 25 points. Consecutive clears earn 2×, 3× and then 5× on the second, third and fourth clear. Taking an open lane past a barrier breaks the streak. Train-only rows preserve it.
- The first pickup appears on row four. Later pickups are at least seven rows apart and only appear in open lanes. The magnet collects road coins across all lanes for 10 seconds. A shield blocks one hit. Double score lasts 10 seconds and stacks with the combo. The hoverboard lasts 8 seconds or until it absorbs a hit. A board protects the shield while active.
- Every 50 coins triggers 10 seconds of Fever. You run 40% faster and survive collisions without spending the shield or board. The meter below the score tracks progress.
- Multipliers apply to new distance points and bonuses. They do not multiply coins.

## Share the game

For static hosting, copy the following files and folders together, keeping their relative paths.

- `index.html`, `style.css`, `game.js` and `game-audio.js`
- `assets/`, including the compiled renderer, models, logos, fallback sprites and Three.js license
- `preview/runner.png`, the start-screen runner image

No account, database or application server is required.

## Edit the renderer

`game.js` handles controls, scoring, spawns and collisions. `game-audio.js` handles sound. Both load directly in the browser.

`game-scene.js` imports `runner-motion.js`, `rooftop.js` and `station.js`. After editing these modules, rebuild `assets/game.min.js` from the project root using Node.js and npm.

```sh
npm install --no-save --package-lock=false three@0.187.0 esbuild
npx esbuild game-scene.js --bundle --minify --format=esm --outfile=assets/game.min.js
```

Keep the [Three.js license](assets/vendor/three-LICENSE.txt) with the distributed game.
