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

Use the Sound button to mute or unmute. Run Again keeps the selected mode. Reload the page to choose a different mode.

**Endless** generates a fresh layout. **Daily Run** uses the device's local date to give players the same obstacle and coin sequence that day. Each date has its own best score. Scores stay in this browser's local storage for the current site. Clearing site data removes them.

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
