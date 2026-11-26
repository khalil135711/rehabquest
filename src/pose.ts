import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'

export type Lm = NormalizedLandmark

const CDN_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
const CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

async function create(): Promise<PoseLandmarker> {
  const tries: [string, string][] = [['./mediapipe/wasm', './models/pose_landmarker_lite.task'], [CDN_WASM, CDN_MODEL]]
  let err: unknown = new Error('model not found')
  for (const [wasm, model] of tries) {
    for (const delegate of ['GPU', 'CPU'] as const) {
      try {
        const files = await FilesetResolver.forVisionTasks(wasm)
        return await PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numPoses: 1 })
      } catch (e) { err = e }
    }
  }
  throw err
}

/** Opens the camera, shows a small mirrored preview and calls onPose for every frame with a person. Returns a stop function. */
export function startTracker(host: HTMLElement, onPose: (lm: Lm[]) => void): () => void {
  const box = document.createElement('div')
  box.className = 'cam'
  box.innerHTML = '<div class="mir"><video autoplay muted playsinline></video><canvas></canvas></div><small>Starting camera…</small>'
  host.appendChild(box)
  const video = box.querySelector('video') as HTMLVideoElement
  const canvas = box.querySelector('canvas') as HTMLCanvasElement
  const info = box.querySelector('small') as HTMLElement
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  let dead = false, raf = 0, last = -1
  let stream: MediaStream | null = null
  let model: PoseLandmarker | null = null

  const loop = (): void => {
    if (dead || !model) return
    raf = requestAnimationFrame(loop)
    if (video.readyState < 2 || video.currentTime === last) return
    last = video.currentTime
    const lm = model.detectForVideo(video, performance.now()).landmarks[0]
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!lm) { info.textContent = 'No person found. Step back.'; return }
    info.textContent = 'Camera tracking'
    ctx.fillStyle = '#f59f00'
    JOINTS.forEach((j) => { ctx.beginPath(); ctx.arc(lm[j].x * canvas.width, lm[j].y * canvas.height, 6, 0, 7); ctx.fill() })
    onPose(lm)
  }

  ;(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('needs https or localhost')
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false })
    if (dead) { stream.getTracks().forEach((t) => t.stop()); return }
    video.srcObject = stream
    await video.play()
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    info.textContent = 'Loading pose model…'
    model = await create()
    if (dead) { model.close(); return }
    loop()
  })().catch((e: Error) => {
    console.error(e)
    const msg = e.name === 'NotAllowedError' ? 'Camera blocked. Click the camera icon in the address bar and allow it, or check System Settings > Privacy & Security > Camera.'
      : e.name === 'NotFoundError' ? 'No camera found.'
      : e.name === 'NotReadableError' ? 'Camera is in use by another app.'
      : e.message || 'not available'
    info.textContent = 'Camera off: ' + msg
  })

  return () => {
    dead = true
    cancelAnimationFrame(raf)
    if (stream) stream.getTracks().forEach((t) => t.stop())
    if (model) model.close()
    box.remove()
  }
}
