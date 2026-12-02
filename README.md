# GESTUREFX

Hand-gesture controlled AR face filter studio. Electron + Three.js + MediaPipe Tasks Vision + GLSL. JavaScript only, all video processed locally.

## Quick start (BlackArch / Arch Linux)

```bash
# PHASE 1 - environment
sudo pacman -S --needed nodejs npm mesa vulkan-icd-loader v4l-utils mesa-utils
node -v && npm -v                 # Node 18+ required (20+ recommended)
glxinfo -B | head -n 20           # GPU / OpenGL check
v4l2-ctl --list-devices           # webcam check
groups | grep video || sudo usermod -aG video $USER   # re-login afterwards

# PHASE 2 - install (also copies MediaPipe WASM and downloads the 2 model files)
cd GestureFX
npm install

# development (Vite + Electron)
npm run dev
# production build + run
npm start
```

If Electron aborts with a sandbox error on Linux, either fix the helper permissions
(`sudo chown root node_modules/electron/dist/chrome-sandbox && sudo chmod 4755 node_modules/electron/dist/chrome-sandbox`)
or run `npm run dev -- --no-sandbox` / `npm run start:nosandbox`.

If the model download failed (no network during install):

```bash
curl -L -o public/models/hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
curl -L -o public/models/face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
npm run setup
```

In Chromium you can confirm WebGL2 at `chrome://gpu` equivalent: Electron DevTools (Ctrl+Shift+I is disabled in menu; use `npm run dev` and `win.webContents.openDevTools()` if needed).

## Phone camera (instead of the laptop camera)

Default source is **Phone (Wi-Fi stream)**. In this mode the laptop camera is never opened.

Option A - Android "IP Webcam" app (no driver needed):
1. Phone and laptop on the same Wi-Fi. Install **IP Webcam**, open it, tap **Start server**.
2. The app shows an address such as `http://192.168.1.5:8080`. In GESTUREFX type `http://192.168.1.5:8080/video` and press **Start**.
3. Choose the front camera inside the phone app if you want a selfie view. Only local network addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x, .local) are accepted.

Option B - DroidCam / Iriun / Camo (also works for iPhone): they appear as a normal webcam. Choose **Camera device** as source and pick that device. On Arch: `sudo pacman -S v4l2loopback-dkms` and follow the app's Linux instructions.

You can switch source or reconnect later under *Camera and performance*.

## Screen recording

Sidebar panel **Screen recording** (or press `R`):
- *Filtered picture only*: clean video of the filter output and hand overlay.
- *Whole app window*: records the full GESTUREFX window (only this window, no picker).
Press again to stop. Files are saved as WebM (no audio) in `~/Videos/GestureFX/`.

## How to use

1. Press **Activate camera** and allow access (a native dialog asks first).
2. Show both hands. Make a frame: thumbs and index fingers form the corners. After ~5 frames the holographic frame opens.
3. Move the frame over your face. The border turns green when a face is inside.
4. **Calibrate once** (sidebar, Gesture calibration): pick a finger pair, press *Record touch* and touch the two fingertips together for 2 seconds, then *Record apart* with hands open. Default pair is Left Middle + Right Middle.
5. Touch the calibrated fingertips together: the filter advances exactly once. Release to re-arm. Cooldown and hold-to-confirm are adjustable.

Keyboard backup: `Right`/`N` next, `Left`/`P` previous, `1-9`, `0`, `-`, `=` jump to filter 1-12, `F` fullscreen, `H` hide sidebar.

## Filters (GLSL, all 12)

Cyberpunk Neon, RGB Chromatic Glitch, Pop Art, Halftone Dots, Thermal Vision, Digital Wireframe (plus face mesh), Matrix Effect, Black & White Noir, Cartoon, Holographic Face (plus face mesh), Cyber Scanner, Pixel Distortion.
Each is a single `vec3 effect(vec2 uv, vec3 src)` function in `src/effects/*.js`; masking, mirroring, intensity and cross-fade are shared in `src/shaders/common.glsl.js`.
Apply-to modes: inside frame, face inside frame, face only, whole picture.

## Architecture

```
electron/   main.cjs, preload.cjs   secure shell (contextIsolation, sandbox, validated IPC, camera-only permission with consent dialog, custom app:// origin)
scripts/    setup.js, dev.js
src/core/   CameraManager, HandTracker, FaceTracker, GestureEngine, FrameController, Settings, utils
src/graphics/ ThreeEngine, ShaderManager, FrameRenderer, FaceRenderer, HandOverlay
src/effects/  FilterEngine + 12 filters
src/shaders/  common.glsl.js, frame.glsl.js
src/ui/       Dashboard, FilterPanel, CalibrationPanel, SettingsPanel
```

Deviations from the spec tree: Electron files use `.cjs` because the package is ESM; `HandOverlay.js` was added for the 2D hand/particle layer.

## Performance notes

- Quality profile (Low / Balanced / High) sets camera resolution and how often face tracking runs (every 3rd / 2nd / 1st frame). Hands run on every new camera frame.
- Render scale lowers the WebGL canvas size. Inference can be switched GPU/CPU (GPU falls back to CPU automatically).
- No Web Worker is used: MediaPipe `detectForVideo` already runs its own WASM/GPU pipeline and needs the video element, so a worker would add a frame copy rather than remove one.
- Camera tracks, MediaPipe landmarkers, textures, geometries, materials and the GL context are released on unload.

## Privacy

No telemetry, no network access at runtime. The only network use is `npm install` and the one-time model download in `scripts/setup.js`.
# GestureFX
