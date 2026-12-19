# Hinge Studio

[Open the viewer](https://cestdiego.github.io/hinge-studio/) · [Explore all scenes](https://cestdiego.github.io/hinge-studio/#gallery) · [Submit artwork](https://github.com/CestDiego/hinge-studio/issues/new?template=submit.yml) · [Contribute](CONTRIBUTING.md)

Turn a picture into a 3D post you can look around. Watch the train go around [Tokyo](https://cestdiego.github.io/hinge-studio/#tokyo), tap [a turntable](https://cestdiego.github.io/hinge-studio/#tide) to play a silent record, or lift the lid on a [tea tin](https://cestdiego.github.io/hinge-studio/#matcha).

[![A miniature Tokyo skyline and elevated railway inside Hinge Studio](public/cover.jpg)](https://cestdiego.github.io/hinge-studio/#tokyo)

## Make a post

1. Press **+**, choose an image and pick a scene. Use square artwork for miniatures and sleeves. A wide image wraps around a tin.
2. Enter a title and a credit. Select **Preview in 3D**, then drag to rotate or pinch to zoom. Tap **+** again to edit.
3. Open **Share**. A gallery post gets a short link. A new image post carries its title, credit and a compressed JPEG inside the URL fragment. Anyone with the link can read it. Long links may be truncated by messaging apps.
4. For a sharper copy, choose **Save .hinge file**. Send that file and the viewer URL. The recipient can use **Gallery → Open file**. Save before closing the tab or replacing a draft.

You can also open an uncompressed, self-contained GLB up to 40 MiB. Only open models from sources you trust. Models can be shared as their original files. The public gallery accepts image posts. For a new kind of interactive object, [contribute a scene](CONTRIBUTING.md).

## Look around

The camera is optional. **Start camera** asks for front camera access, then centers on your first steady position. Lean sideways to see a different face of the model, or lift your head to see more of its top. Use **Recenter** after changing your seat.

- **Look around** amplifies head travel into a camera orbit. A large lean can reveal the reverse side. This is a single-viewer perspective effect.
- **Window** keeps the model anchored more closely to the display. In Duo mode each panel has an off-axis projection from a shared eye position. Both views meet along the fold.
- **Display → Auto** estimates the fold from viewport segments or screen dimensions. The initial 104° opening and 42° elevation approximate the [inspiration clip](https://x.com/psantloki/status/2134032660855218304). They are starting values. Tilt estimation is optional and assumes the lower panel sits on a level table. Select **Flat** on a single display.

Tracking estimates the position of your eyes relative to the camera. It does not measure where you are looking. The camera stops when you leave the page. Camera frames and selected files are processed locally. The site has no upload API. Opening the GitHub submission form sends the title, credit and template to GitHub. Attach your artwork there only if you want a public submission. Maintainers review entries before featuring them.

## Build

Use Node.js 22 or later.

```sh
npm ci
npm test
npm run build
```

Serve `dist/` with any static host at the root or a subdirectory. Use HTTPS or localhost for camera access. The build downloads a pinned Face Landmarker model and verifies its SHA-256. See [third-party notices and offline build options](THIRD_PARTY.md).

The static gallery is built from [two files per post](posts/README.md). The camera rig lives in [projection.js](src/projection.js), orientation correction in [camera-frame.js](src/camera-frame.js), and the portable post format in [post.js](src/post.js).

## Credits and licensing

A [Diego Berrocal Lab](https://lab.diegoberrocal.com/) project inspired by [@psantloki’s folding display demo](https://x.com/psantloki/status/2134032660855218304). The 3D scenes use Three.js. Optional tracking uses MediaPipe.

The viewer code is [MIT licensed](LICENSE). The included scene artwork, thumbnails and cover are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent rights apply. Credit Hinge Studio by Diego Berrocal. The nine original textures were generated with ImageGen using [these prompts](PROMPTS.md). Credit community posts individually using the supplied author and post link. Third-party components retain [their own licenses](THIRD_PARTY.md).
