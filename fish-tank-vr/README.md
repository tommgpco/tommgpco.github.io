# Fishtank VR

This is a static page for the Press Floor GitHub Pages repository. Copy the `fish-tank-vr` folder into the repository and open `/fish-tank-vr/` on your site. It needs no build step.

To try it locally, run the following from the directory containing `fish-tank-vr` and open [the aquarium](http://localhost:8000/fish-tank-vr/). On Windows, `py` can replace `python`.

```sh
python -m http.server 8000
```

Choose **Enable camera**, grant browser permission, and use the live preview in the lower-right corner of the glass to center your face. Lean left, right, up, down, or closer to the glass. Press **R** or choose **Recenter** after changing your seating position. Try leaning right to uncover the chest tucked behind the left rock.

Drag the glass, or hold the arrow keys, to move the viewpoint with the camera off. The fish swim past the glass and around the wreck, and the smaller chromis travel in a school. **Pause** freezes the fish and water while you inspect the tank. With a reduced-motion preference, choose **Resume** to start swimming. **Full screen** maximizes the glass. Camera frames are processed on the device.

The fixed-screen perspective was inspired by [ElstonWorks’ head-tracking demo](https://www.youtube.com/shorts/zj_pvfk1wuY).

## Third-party components

- [Three.js 0.160.1](https://github.com/mrdoob/three.js/tree/r160) is distributed under the MIT license in `vendor/THREE-LICENSE.txt`.
- [MediaPipe Tasks Vision 0.10.21](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.21) and the [BlazeFace short-range face detector](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector#models) power the local webcam tracker. See `vendor/MEDIAPIPE-LICENSE.txt`.
