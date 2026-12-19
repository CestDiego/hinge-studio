import { CameraFrame, measure, displacement } from './camera-frame.js';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const neutral = () => ({ x: 0, y: 0, z: 0 });
const stopStream = stream => stream?.getTracks().forEach(track => track.stop());

export class EyeTracker {
  constructor(onStatus = () => {}) {
    this.onStatus = onStatus;
    this.state = 'idle';
    this.session = null;
    this.recenter();
    this.onHidden = () => { if (document.hidden) this.stop(); };
    this.onExit = () => this.stop();
  }

  status(state, text) {
    if (state === this.state && text === this.text) return;
    this.state = state;
    this.text = text;
    this.onStatus(state, text);
  }

  async start() {
    if (this.session) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status('error', 'Open in Safari over HTTPS');
      return;
    }
    const session = this.session = {};
    window.addEventListener('pagehide', this.onExit);
    document.addEventListener('visibilitychange', this.onHidden);
    this.status('loading', 'Allow the front camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 640 }, height: { ideal: 480 },
          frameRate: { ideal: 24, max: 30 },
        },
      });
      // A permission prompt can outlive a tap on Stop, or even a second Start.
      if (session !== this.session) return stopStream(stream);
      session.stream = stream;
      const track = stream.getVideoTracks()[0];
      track.addEventListener('ended', () => {
        if (session === this.session) this.end('error', 'Camera stopped. Tap to retry');
      }, { once: true });
      this.status('loading', 'Loading eye tracking…');
      session.timeout = setTimeout(() => {
        if (session === this.session) this.end('error', 'Load timed out. Tap to retry');
      }, 45000);

      // Keep the inline video attached and inside the viewport for WebKit.
      const video = session.video = document.createElement('video');
      video.autoplay = video.muted = video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.001;pointer-events:none';
      document.body.append(video);
      video.srcObject = stream;
      await video.play();
      if (session !== this.session) return;
      const files = await FilesetResolver.forVisionTasks('./tracker');
      const detector = await FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: './tracker/face_landmarker.task', delegate: 'CPU' },
        runningMode: 'VIDEO', numFaces: 1, minFaceDetectionConfidence: .74, minFacePresenceConfidence: .72,
      });
      if (session !== this.session) return detector.close();
      clearTimeout(session.timeout);
      session.detector = detector;
      this.status('searching', 'Face the upper camera in soft light');
      this.detect(session);
    } catch (error) {
      if (session !== this.session) return;
      const messages = {
        NotAllowedError: 'Allow camera access in Safari',
        NotFoundError: 'No camera available',
        NotReadableError: 'Camera busy. Tap to retry',
      };
      this.end('error', messages[error.name] || 'Tracking unavailable. Tap to retry');
    }
  }

  detect(session) {
    const { video, detector } = session;
    const frame = session.frameReader = new CameraFrame();
    this.seen = 0;
    this.warmup = [];
    let lastTime = -1;
    let lastFrame = performance.now();
    const tick = () => {
      if (this.session !== session) return;
      const now = performance.now();
      if (now - lastFrame > 5000) {
        this.end('error', 'Camera paused. Tap to retry');
        return;
      }
      // FaceLandmarker runs synchronously. Limit work to 20 fresh frames/s.
      if (now - lastFrame >= 49 && video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        lastFrame = now;
        try {
          const normalized = frame.read(video, detector, now);
          const eyes = normalized && measure(normalized);
          if (eyes) this.update(eyes, now);
          else if (now - this.seen > 450) {
            this.target = neutral();
            this.warmup = [];
            this.status('searching', 'Face the upper camera in soft light');
          }
        } catch {
          this.end('error', 'Tracking paused. Tap to retry');
          return;
        }
      }
      session.frame = requestAnimationFrame(tick);
    };
    tick();
  }

  resetFrame() {
    this.session?.frameReader?.reset();
    this.eyes = this.center = null;
    this.warmup = [];
    this.recenter();
    if(this.session?.detector)this.status('searching','Finding your eyes…');
  }

  update(eyes, now) {
    this.seen = now;
    this.eyes = eyes;
    const matches = a => a?.width===eyes.width && a.height===eyes.height && a.turns===eyes.turns;
    if (!matches(this.center)) {
      if(!matches(this.warmup[0])){
        this.warmup = [];
        this.target = this.position = neutral();
        this.status('searching','Centering automatically…');
      }
      this.warmup.push(eyes);
      if(this.warmup.length<4)return;
      this.center={...eyes};
      for(const axis of ['x','y','span']){
        const v=this.warmup.map(e=>e[axis]).sort((a,b)=>a-b);
        this.center[axis]=(v[1]+v[2])*.5;
      }
      this.warmup=[];
    }
    this.target = displacement(eyes,this.center);
    this.status('tracking', 'Move your head to look around');
  }

  recenter() {
    this.center = this.state === 'tracking' ? this.eyes : null;
    this.target = neutral();
    this.position = neutral();
    this.lastSample = performance.now();
  }

  // Called at display rate. x/y are in eye separations, z is the fractional
  // decrease in eye-to-camera distance from calibration, positive toward you.
  sample() {
    const now = performance.now();
    const dt = Math.min(100, now - this.lastSample);
    this.lastSample = now;
    const tau = this.state === 'tracking' ? 48 : 180;
    for (const axis of ['x', 'y', 'z']) {
      const weight = 1 - Math.exp(-dt / (axis === 'z' ? tau * 1.8 : tau));
      this.position[axis] += (this.target[axis] - this.position[axis]) * weight;
    }
    return { ...this.position };
  }

  end(state, text) {
    const session = this.session;
    if (!session) return;
    this.session = null;
    document.removeEventListener('visibilitychange', this.onHidden);
    window.removeEventListener('pagehide', this.onExit);
    cancelAnimationFrame(session.frame);
    clearTimeout(session.timeout);
    stopStream(session.stream);
    if (session.video) {
      session.video.srcObject = null;
      session.video.remove();
    }
    try { session.detector?.close(); } catch { /* A context loss may have closed it. */ }
    this.eyes = null;
    this.warmup = [];
    this.seen = 0;
    this.recenter();
    this.status(state, text);
  }

  stop() {
    this.end('idle', 'Drag to rotate');
  }
}
