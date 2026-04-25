// ── TIMER ENGINE ──
class TimerEngine {
  constructor() {
    this._interval = null;
  }

  get modeDuration() {
    const s = AppState.settings;
    const m = AppState.timer.mode;
    if (m === 'focus') return s.focusDuration * 60;
    if (m === 'short') return s.shortBreak    * 60;
    return s.longBreak * 60;
  }

  start() {
    if (AppState.timer.running) return;
    AppState.timer.running = true;
    if (!AppState.timer.sessionStart) AppState.timer.sessionStart = Date.now();
    this._interval = setInterval(() => this._tick(), 1000);
    UI.updateControls();
    UI.setRingRunning(true);
  }

  pause(reason) {
    if (!AppState.timer.running) return;
    AppState.timer.running = false;
    clearInterval(this._interval);
    UI.updateControls();
    UI.setRingRunning(false);
    if (reason) showToast('⏸️ Timer paused', reason, 'info');
  }

  resume() {
    if (AppState.timer.pausedByEmotion) {
      AppState.timer.pausedByEmotion = false;
    }
    this.start();
  }

  reset() {
    this.pause();
    AppState.timer.remaining   = this.modeDuration;
    AppState.timer.sessionStart = null;
    AppState.timer.noFaceSeconds = 0;
    AppState.emotion.consecutiveCount = 0;
    AppState.emotion.timeline   = [];
    UI.updateTimerDisplay();
    UI.updateRing();
  }

  setMode(mode) {
    this.pause();
    AppState.timer.mode = mode;
    AppState.timer.remaining = this.modeDuration;
    AppState.timer.sessionStart = null;
    if (mode === 'focus') {
      // keep session counter
    }
    UI.updateTimerDisplay();
    UI.updateRing();
    UI.updateModeTabs();
    document.getElementById('mode-label').textContent =
      mode === 'focus' ? 'Focus' : mode === 'short' ? 'Short Break' : 'Long Break';
  }

  _tick() {
    const t = AppState.timer;
    if (!t.running) return;

    // No-face auto-pause
    if (t.mode === 'focus' && AppState.emotion.current === 'NO_FACE' && AppState.ui.webcamActive) {
      t.noFaceSeconds++;
      if (t.noFaceSeconds >= 60 && !t.pausedByEmotion) {
        t.pausedByEmotion = true;
        this.pause();
        showModal('👀 Where did you go?',
          'Timer paused — no face detected for 60 seconds. Come back when you\'re ready!',
          [{ label: 'Resume', action: () => { closeModal(); timer.resume(); } }]);
        return;
      }
    } else {
      t.noFaceSeconds = 0;
    }

    t.remaining--;
    UI.updateTimerDisplay();
    UI.updateRing();

    if (t.remaining <= 0) this._onSessionEnd();
  }

  _onSessionEnd() {
    this.pause();
    playSound();
    const t = AppState.timer;
    const wasBreak = t.mode !== 'focus';

    // Save session to analytics
    if (t.mode === 'focus') {
      const dur = AppState.settings.focusDuration * 60 - t.remaining; // actual time spent
      AppState.analytics.todayFocusTime += Math.floor(AppState.settings.focusDuration * 60);
      const todayKey = new Date().toDateString();
      if (!AppState.analytics.weeklyData[todayKey]) AppState.analytics.weeklyData[todayKey] = 0;
      AppState.analytics.weeklyData[todayKey] += Math.round(AppState.settings.focusDuration);

      // Dominant emotion for session
      const dominant = getDominantFromTimeline(AppState.emotion.timeline);
      AppState.analytics.sessions.push({
        date: new Date().toISOString(),
        duration: AppState.settings.focusDuration,
        dominantEmotion: dominant,
        interrupted: t.pausedByEmotion,
        emotionTimeline: [...AppState.emotion.timeline],
      });

      // Streak
      if (dominant === 'FOCUSED') {
        AppState.analytics.streak++;
        showSessionComplete();
      } else {
        AppState.analytics.streak = 0;
      }

      t.totalSessions++;
      t.session++;

      if (t.session > 4) {
        t.session = 1;
        this.setMode('long');
      } else {
        this.setMode('short');
      }
    } else {
      this.setMode('focus');
    }

    AppState.emotion.timeline = [];
    saveToStorage();
    UI.updateSessionDots();
    UI.updateAnalytics();
  }
}

function getDominantFromTimeline(tl) {
  if (!tl.length) return 'FOCUSED';
  const counts = {};
  tl.forEach(e => { counts[e.state] = (counts[e.state]||0) + 1; });
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
}

const timer = new TimerEngine();
