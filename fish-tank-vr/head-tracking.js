const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const neutral = { x: 0, y: 0, distance: 1 };
const vendor = new URL('./vendor/', import.meta.url);

function sampleFace(result, video) {
  let biggest = null;
  for (const face of result.detections) {
    if (face.keypoints.length < 2 || !face.boundingBox) continue;
    if (!biggest || face.boundingBox.width > biggest.boundingBox.width) biggest = face;
  }
  if (!biggest) return null;

  const [eyeA, eyeB] = biggest.keypoints;
  const aspectCorrection = video.videoHeight / video.videoWidth;
  const eyeWidth = Math.hypot(eyeA.x - eyeB.x, (eyeA.y - eyeB.y) * aspectCorrection);
  if (eyeWidth < .025) return null;
  return {
    x: (eyeA.x + eyeB.x) * .5 - .5,
    y: ((eyeA.y + eyeB.y) * .5 - .5) * aspectCorrection,
    size: eyeWidth * .7 + biggest.boundingBox.height / video.videoWidth * .31 * .3
  };
}

function cameraError(error) {
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
    return 'Allow camera access in your browser, or drag the glass to explore.';
  }
  if (error.name === 'NotFoundError') return 'No webcam was found. You can still drag the glass.';
  if (error.name === 'NotReadableError') return 'The webcam is busy or unavailable. Close other camera apps and try again.';
  return 'Camera tracking could not start. Reload the page to try again, or drag the glass.';
}

export class HeadTracking {
  constructor(video, announce) {
    this.video = video;
    this.announce = announce;
    this.generation = 0;
    this.starting = false;
    this.stream = null;
    this.status = 'off';
    this.detectorPromise = null;
    this.reference = null;
    this.sample = null;
    this.lastSeen = -Infinity;
    this.lastDetection = -Infinity;
    this.lastFrame = -1;
    this.offset = neutral;
  }

  get enabled() {
    return this.starting || this.stream !== null;
  }

  report(state, message) {
    this.status = state;
    this.announce(state, message);
  }

  loadDetector() {
    if (!this.detectorPromise) {
      this.detectorPromise = (async () => {
        const { FaceDetector, FilesetResolver } = await import('./vendor/vision_bundle.mjs');
        const files = await FilesetResolver.forVisionTasks(new URL('wasm', vendor).href);
        return FaceDetector.createFromOptions(files, {
          baseOptions: { modelAssetPath: new URL('face.tflite', vendor).href, delegate: 'CPU' },
          runningMode: 'VIDEO',
          minDetectionConfidence: .53,
          minSuppressionThreshold: .3
        });
      })().catch(error => {
        this.detectorPromise = null;
        throw error;
      });
    }
    return this.detectorPromise;
  }

  async start() {
    if (this.enabled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.report('error', 'Camera access needs HTTPS or localhost. Drag the glass to explore.');
      return;
    }
    const generation = ++this.generation;
    this.starting = true;
    this.report('loading', 'Allow webcam access to start head tracking.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      if (generation !== this.generation) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      this.stream = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (generation === this.generation) this.stop('error', 'The webcam disconnected. Drag the glass to explore.');
      }, { once: true });
      this.video.srcObject = stream;
      this.report('loading', 'Starting head tracking…');
      const [, detector] = await Promise.all([this.video.play(), this.loadDetector()]);
      if (generation !== this.generation) return;
      this.detector = detector;
      this.starting = false;
      this.report('waiting', 'Sit centered and look at the screen to calibrate.');
    } catch (error) {
      if (generation === this.generation) this.stop('error', cameraError(error));
    }
  }

  stop(state = 'off', message = 'Drag the glass or use the arrow keys to peek around.') {
    ++this.generation;
    this.starting = false;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
    this.reference = this.sample = null;
    this.lastSeen = this.lastDetection = -Infinity;
    this.lastFrame = -1;
    this.offset = neutral;
    this.report(state, message);
  }

  recenter() {
    this.reference = this.sample && performance.now() - this.lastSeen < 400 ? this.sample : null;
    this.offset = neutral;
    if (!this.reference && this.enabled && !this.starting) {
      this.report('waiting', 'Sit centered and look at the screen to calibrate.');
    }
  }

  update(now) {
    if (!this.stream || this.starting) return neutral;
    if (now - this.lastDetection >= 42 && this.video.readyState >= 2 && this.lastFrame !== this.video.currentTime) {
      this.lastDetection = now;
      this.lastFrame = this.video.currentTime;
      let sample;
      try {
        sample = sampleFace(this.detector.detectForVideo(this.video, now), this.video);
      } catch {
        this.stop('error', 'The face tracker stopped. Enable the camera to try again.');
        return neutral;
      }
      if (sample) {
        this.lastSeen = now;
        this.sample = sample;
        this.reference ??= sample;
        const from = this.reference;
        const distance = clamp(from.size / sample.size, .58, 1.50);
        this.offset = {
          x: clamp((from.x - sample.x * distance) * 19, -3.38, 3.38),
          y: clamp((from.y - sample.y * distance) * 19, -1.5, 1.65),
          distance: clamp(1 + (distance - 1) * .76, .68, 1.33)
        };
        if (this.status !== 'tracked') this.report('tracked', 'Lean side to side, up and down, or closer to the glass.');
      }
    }
    if (now - this.lastSeen > 750) {
      if (this.status === 'tracked') this.report('waiting', 'Move back into the webcam’s view to resume tracking.');
      return neutral;
    }
    return this.offset;
  }
}
