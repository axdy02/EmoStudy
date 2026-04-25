// ── MAIN INIT ──
async function init() {
  loadFromStorage();

  // ── Loading Screen ──
  const loadingScreen = document.getElementById('loading-screen');
  const loadingBar    = document.querySelector('.loading-bar');
  const loadingMsg    = document.getElementById('loading-msg');

  function setProgress(pct, msg) {
    loadingBar.style.width = pct + '%';
    loadingMsg.textContent = msg;
  }

  setProgress(5, 'Initialising…');

  // Load face-api models
  try {
    await detector.loadModels(setProgress);
    AppState.ui.modelsLoaded = true;
  } catch (e) {
    console.error('Model load failed:', e);
    setProgress(100, 'Models failed — running without emotion detection');
    showToast('⚠️ Model load failed', 'Running in basic Pomodoro mode', 'warning');
    AppState.ui.modelsLoaded = false;
  }

  setProgress(100, 'Ready!');
  await new Promise(r => setTimeout(r, 600));
  loadingScreen.style.opacity = '0';
  loadingScreen.style.transition = 'opacity .4s';
  await new Promise(r => setTimeout(r, 400));
  loadingScreen.style.display = 'none';

  // ── Onboarding or Main ──
  if (isFirstVisit()) {
    document.getElementById('onboarding').style.display = 'flex';
    goOnboardStep(1);
  } else {
    document.getElementById('onboarding').style.display = 'none';
    document.getElementById('app').classList.add('visible');
    // Auto-start camera if permission was previously granted
    if (AppState.settings.showWebcam && AppState.ui.modelsLoaded) {
      detector.startCamera();
    }
  }

  // ── Initial UI render ──
  UI.updateTimerDisplay();
  UI.updateRing();
  UI.updateControls();
  UI.updateModeTabs();
  UI.updateSessionDots();
  UI.syncSettings();
  UI.updateStateBadge('NO_FACE', 0);
  UI.updateAnalytics();

  // ── Event Listeners ──

  // Mode tabs
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => timer.setMode(tab.dataset.mode));
  });

  // Play/pause
  document.getElementById('btn-play').addEventListener('click', () => {
    if (AppState.timer.running) timer.pause();
    else timer.start();
  });

  // Reset
  document.getElementById('btn-reset').addEventListener('click', () => timer.reset());

  // Skip
  document.getElementById('btn-skip').addEventListener('click', () => {
    const modes = ['focus','short','long'];
    const cur = modes.indexOf(AppState.timer.mode);
    timer.setMode(modes[(cur + 1) % 3]);
  });

  // Analytics panel
  document.getElementById('btn-analytics').addEventListener('click', () => {
    if (document.getElementById('analytics-panel').classList.contains('open')) {
      closeAllPanels();
    } else {
      closeAllPanels();
      openPanel('analytics');
    }
  });

  // Settings panel
  document.getElementById('btn-settings').addEventListener('click', () => {
    if (document.getElementById('settings-panel').classList.contains('open')) {
      closeAllPanels();
    } else {
      closeAllPanels();
      openPanel('settings');
      UI.syncSettings();
    }
  });

  // Panel overlay close
  document.getElementById('panel-overlay').addEventListener('click', closeAllPanels);
  document.querySelectorAll('.panel-close-btn').forEach(b => b.addEventListener('click', closeAllPanels));

  // Settings inputs
  document.getElementById('setting-focus').addEventListener('change', e => {
    AppState.settings.focusDuration = parseInt(e.target.value) || 25;
    if (AppState.timer.mode === 'focus') timer.reset();
    saveToStorage();
  });
  document.getElementById('setting-short').addEventListener('change', e => {
    AppState.settings.shortBreak = parseInt(e.target.value) || 5;
    if (AppState.timer.mode === 'short') timer.reset();
    saveToStorage();
  });
  document.getElementById('setting-long').addEventListener('change', e => {
    AppState.settings.longBreak = parseInt(e.target.value) || 15;
    if (AppState.timer.mode === 'long') timer.reset();
    saveToStorage();
  });
  document.getElementById('toggle-adaptive').addEventListener('change', e => {
    AppState.settings.adaptive = e.target.checked; saveToStorage();
  });
  document.getElementById('toggle-sound').addEventListener('change', e => {
    AppState.settings.sound = e.target.checked; saveToStorage();
  });
  document.getElementById('toggle-webcam').addEventListener('change', async e => {
    AppState.settings.showWebcam = e.target.checked;
    const wrap = document.getElementById('webcam-wrap');
    if (e.target.checked) {
      wrap.style.display = '';
      if (!AppState.ui.webcamActive && AppState.ui.modelsLoaded) await detector.startCamera();
    } else {
      wrap.style.display = 'none';
    }
    saveToStorage();
  });
  document.getElementById('toggle-blur').addEventListener('change', e => {
    AppState.settings.pauseOnBlur = e.target.checked; saveToStorage();
  });

  // Theme swatches
  document.querySelectorAll('.theme-swatch').forEach(s => {
    s.addEventListener('click', () => {
      AppState.settings.theme = s.dataset.t;
      UI.applyTheme(s.dataset.t);
      saveToStorage();
    });
  });

  // Reset data
  document.getElementById('btn-reset-data').addEventListener('click', () => {
    if (confirm('Reset ALL data? This cannot be undone.')) {
      localStorage.clear();
      location.reload();
    }
  });

  // Webcam toggle in panel
  document.getElementById('webcam-toggle-btn').addEventListener('click', () => {
    const wrap = document.getElementById('webcam-wrap');
    const hidden = wrap.style.display === 'none';
    wrap.style.display = hidden ? '' : 'none';
  });

  // Onboarding
  document.getElementById('ob-next-1').addEventListener('click', () => goOnboardStep(2));
  document.getElementById('ob-next-2').addEventListener('click', () => goOnboardStep(3));
  document.getElementById('ob-start-camera').addEventListener('click', async () => {
    const ok = await detector.startCamera();
    if (ok) {
      document.getElementById('ob-camera-status').textContent = '✅ Camera access granted!';
      document.getElementById('ob-camera-status').style.color = 'var(--green)';
    } else {
      document.getElementById('ob-camera-status').textContent = '❌ Denied — running without camera';
      document.getElementById('ob-camera-status').style.color = 'var(--red)';
    }
  });
  document.getElementById('ob-finish').addEventListener('click', finishOnboarding);
  document.getElementById('ob-skip').addEventListener('click', finishOnboarding);

  // Modal close on overlay click
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });

  // Pause on tab blur
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && AppState.settings.pauseOnBlur && AppState.timer.running) {
      timer.pause('Tab hidden');
    }
  });

  // Webcam hide if setting off
  if (!AppState.settings.showWebcam) {
    document.getElementById('webcam-wrap').style.display = 'none';
  }
}

window.addEventListener('DOMContentLoaded', init);
