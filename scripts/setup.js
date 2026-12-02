// Copies MediaPipe WASM runtime from node_modules and downloads the two model files.
// Runs once at install time. After this, the app never needs the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasmSrc = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const wasmDst = path.join(root, 'public', 'wasm');
const modelDir = path.join(root, 'public', 'models');

const MODELS = {
  'hand_landmarker.task':
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'face_landmarker.task':
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
};

fs.mkdirSync(wasmDst, { recursive: true });
fs.mkdirSync(modelDir, { recursive: true });

if (fs.existsSync(wasmSrc)) {
  for (const f of fs.readdirSync(wasmSrc)) fs.copyFileSync(path.join(wasmSrc, f), path.join(wasmDst, f));
  console.log('[setup] MediaPipe WASM copied to public/wasm');
} else {
  console.warn('[setup] node_modules/@mediapipe/tasks-vision/wasm not found. Run npm install first.');
}

for (const [name, url] of Object.entries(MODELS)) {
  const dst = path.join(modelDir, name);
  if (fs.existsSync(dst) && fs.statSync(dst).size > 100000) {
    console.log(`[setup] ${name} already present`);
    continue;
  }
  try {
    console.log(`[setup] downloading ${name} ...`);
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    fs.writeFileSync(dst, Buffer.from(await res.arrayBuffer()));
    console.log(`[setup] saved ${name}`);
  } catch (e) {
    console.warn(`[setup] FAILED ${name}: ${e.message}\n        Download manually:\n        curl -L -o public/models/${name} ${url}`);
  }
}
