# HP PageWide A2200

Copy the ZIP's `a2200` folder into the GitHub Pages repository and open `/a2200/`. The game includes its 3D library and has no build step or server requirements. To play from an extracted copy, run `python -m http.server 8000` from the directory containing `a2200` and open [the local game](http://localhost:8000/a2200/).

1. Choose a print job and set a speed at or below its suggested limit.
2. Start the press and watch the output build up. Use the camera views or drag the press to see the moving paper path.
3. Running over the suggested limit raises tension and eventually tears the web. Open the guard, clear the torn web, and rethread it. Lower the set speed before resuming.

The in-game speed limits, timing, and recovery steps are simulation rules. The 3D layout is based on the shop-floor photos, with a Harris & Bruno coater and Tecnau Rewinder r50. The manufacturer's ratings and imagery are available through [HP's product page](https://www.hp.com/us-en/commercial-industrial-printing/pagewide/a2200-hd-web-presses.html) and [HP's data sheet](https://pagewide.hp-blueprint.com/pdf/library/hp-pagewide-advantage-datasheet.pdf?v=3).

The 3D renderer uses Three.js r160, distributed under the included MIT license.
