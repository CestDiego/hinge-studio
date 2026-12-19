# Third-party software

Hinge Studio's own code is under the MIT license in LICENSE. Redistribute
the following notices with the built viewer. All paths below are relative
to the built site's root.

- [Three.js](https://github.com/mrdoob/three.js) 0.187.0 and its included
  add-ons are bundled and minified in `main.js`. See `three-license.txt`
  for the authors' MIT license.
- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/1.5.0)
  1.5.0 is licensed under Apache 2.0. The JavaScript API is bundled and
  minified in `main.js`. Its WebAssembly binary and loader are copied
  unchanged to `tracker/`. See `tracker/LICENSE.txt` and
  `tracker/NOTICE.txt` for the license, privacy notice and bundled dependencies.
- The optional camera feature uses Google's
  [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker#models)
  model bundle, float16 version 1, copied unchanged as
  `tracker/face_landmarker.task`. The
  [model card](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker)
  lists Apache 2.0. See `tracker/LICENSE.txt`.
- [esbuild](https://github.com/evanw/esbuild) 0.28.2 is an MIT-licensed
  build tool. The site contains the bundle it generates.

## Reproducing the model download

The build downloads the [pinned Google Storage file](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task)
and checks its SHA-256 against the
[model file](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/blob/cfb66f449dc5cb9f8dada3d52174d4cdae1c9ef1/face_landmarker.task).

```text
64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff
```

For an offline build after installing dependencies, set `HINGE_FACE_MODEL`
to the path of an existing copy. The same integrity check applies.

## Camera privacy

The browser loads camera assets from the deployed site. MediaPipe processes
video on the device. Its [privacy notice](https://goo.gle/mediapipe-privacy)
also describes usage and performance metrics. Keep the viewer's content
security policy in place to block third-party requests when self-hosting.
