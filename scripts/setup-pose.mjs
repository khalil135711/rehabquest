// Copies the pose-tracking runtime and downloads the model so the app also works offline.
import { cpSync, mkdirSync, existsSync, writeFileSync } from 'node:fs'

const wasm = 'node_modules/@mediapipe/tasks-vision/wasm'
if (existsSync(wasm)) {
  mkdirSync('public/mediapipe', { recursive: true })
  cpSync(wasm, 'public/mediapipe/wasm', { recursive: true })
}
const model = 'public/models/pose_landmarker_lite.task'
if (!existsSync(model)) {
  try {
    const res = await fetch('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task')
    if (!res.ok) throw new Error('HTTP ' + res.status)
    mkdirSync('public/models', { recursive: true })
    writeFileSync(model, Buffer.from(await res.arrayBuffer()))
    console.log('Pose model saved to ' + model)
  } catch (e) {
    console.warn('Could not download the pose model (' + e.message + '). The app will load it online instead.')
  }
}
