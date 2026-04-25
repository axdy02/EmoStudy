// ── EMOTION DETECTOR ──
// IP Concept 1: Real-time video frame capture via webcam
// IP Concept 2: SSD MobileNet face detection
// IP Concept 3: 68-point facial landmark detection
// IP Concept 4: CNN-based facial expression recognition
// IP Concept 5: Temporal state analysis across time series

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';

class EmotionDetector {
  constructor() {
    this._loop = null;
    this.videoEl = null;
    this.stream  = null;
  }

  async loadModels(onProgress) {
    onProgress(10, 'Loading face detector…');
    await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
    onProgress(45, 'Loading landmark model…');
    await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
    onProgress(75, 'Loading expression model…');
    await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL);
    onProgress(100, 'Models ready ✓');
  }

  async startCamera() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' }
      });
      this.videoEl = document.getElementById('webcam-video');
      this.videoEl.srcObject = this.stream;
      await new Promise(r => this.videoEl.addEventListener('loadeddata', r, { once: true }));
      AppState.ui.webcamActive = true;
      AppState.ui.cameraPermission = 'granted';
      document.getElementById('webcam-status-dot').style.display = 'block';
      document.getElementById('webcam-placeholder').style.display = 'none';
      this.videoEl.style.display = 'block';
      this._startLoop();
      return true;
    } catch (e) {
      AppState.ui.cameraPermission = 'denied';
      console.warn('Camera access denied:', e);
      UI.showNoCameraMode();
      return false;
    }
  }

  _startLoop() {
    this._loop = setInterval(() => this._detect(), 3000);
  }

  stopCamera() {
    clearInterval(this._loop);
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    AppState.ui.webcamActive = false;
  }

  // IP Concept: Run full detection pipeline on each captured frame
  async _detect() {
    if (!this.videoEl || !AppState.ui.modelsLoaded) return;
    try {
      const detections = await faceapi
        .detectSingleFace(this.videoEl, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks()
        .withFaceExpressions();

      if (!detections) {
        this._updateState('NO_FACE', {}, 0);
        return;
      }

      const expr = detections.expressions;
      // IP Concept 5: Map raw expression scores to study states
      const state = this._classifyState(expr);
      const dom   = Object.entries(expr).sort((a,b) => b[1]-a[1])[0];
      this._updateState(state, expr, dom[1]);
      UI.updateExpressionBars(expr);
    } catch (e) {
      console.warn('Detection error:', e);
    }
  }

  _classifyState(e) {
    if (e.neutral >= 0.5 || e.happy >= 0.3)                    return 'FOCUSED';
    if (e.fearful >= 0.3 || e.surprised >= 0.4)                return 'CONFUSED';
    if (e.sad >= 0.35    || e.disgusted >= 0.3)                return 'BORED';
    const maxVal = Math.max(...Object.values(e));
    if (maxVal < 0.25)                                          return 'FATIGUED';
    return 'FOCUSED'; // default to focused if ambiguous
  }

  _updateState(state, raw, confidence) {
    const prev = AppState.emotion.current;
    AppState.emotion.rawScores  = raw;
    AppState.emotion.confidence = confidence;

    if (state === prev) {
      AppState.emotion.consecutiveCount++;
    } else {
      AppState.emotion.consecutiveCount = 1;
      AppState.emotion.current = state;
    }

    // Record to timeline
    if (AppState.timer.running) {
      AppState.emotion.timeline.push({ state, ts: Date.now() });
    }

    UI.updateStateBadge(state, confidence);
    UI.updateEmotionTimeline();

    // IP Concept 6: Adaptive feedback loop
    if (AppState.settings.adaptive && AppState.timer.running) {
      adaptiveLogic.evaluate(state, AppState.emotion.consecutiveCount);
    }
  }
}

const detector = new EmotionDetector();
