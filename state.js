// ── APP STATE (single source of truth) ──
const AppState = {
  timer: {
    mode: 'focus',       // 'focus' | 'short' | 'long'
    remaining: 25 * 60,
    running: false,
    session: 1,          // 1-4 before long break
    totalSessions: 0,
    sessionStart: null,
    noFaceSeconds: 0,
    pausedByEmotion: false,
  },
  emotion: {
    current: 'NO_FACE',
    consecutiveCount: 0,
    rawScores: {},
    confidence: 0,
    timeline: [],        // [{state,ts}] for current session
    history: [],
    noFaceTimer: 0,
  },
  analytics: {
    sessions: [],
    todayFocusTime: 0,
    streak: 0,
    weeklyData: {},
  },
  settings: {
    focusDuration: 25,
    shortBreak: 5,
    longBreak: 15,
    adaptive: true,
    sound: true,
    showWebcam: true,
    pauseOnBlur: false,
    theme: 'midnight',
  },
  ui: {
    analyticsOpen: false,
    settingsOpen: false,
    webcamActive: false,
    modelsLoaded: false,
    cameraPermission: 'unknown', // 'granted'|'denied'|'unknown'
  },
};

// State colour map
const STATE_META = {
  FOCUSED:  { icon: '🎯', color: 'var(--green)',  label: 'Focused'  },
  CONFUSED: { icon: '🤔', color: 'var(--yellow)', label: 'Confused' },
  BORED:    { icon: '😑', color: 'var(--blue)',   label: 'Bored'    },
  FATIGUED: { icon: '😴', color: 'var(--orange)', label: 'Fatigued' },
  NO_FACE:  { icon: '👤', color: 'var(--grey)',   label: 'No Face'  },
};

const STORAGE_KEY = 'eas_data_v2';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.settings)  Object.assign(AppState.settings, data.settings);
    if (data.sessions)  AppState.analytics.sessions  = data.sessions;
    if (data.streak  !== undefined) AppState.analytics.streak = data.streak;
    if (data.weeklyData) AppState.analytics.weeklyData = data.weeklyData;
    // Reset today focus if new day
    const today = new Date().toDateString();
    if (data.lastDate === today) {
      AppState.analytics.todayFocusTime = data.todayFocusTime || 0;
    }
  } catch(e) { console.warn('Storage load failed', e); }
}

function saveToStorage() {
  try {
    const data = {
      settings:      AppState.settings,
      sessions:      AppState.analytics.sessions.slice(-50),
      streak:        AppState.analytics.streak,
      weeklyData:    AppState.analytics.weeklyData,
      todayFocusTime:AppState.analytics.todayFocusTime,
      lastDate:      new Date().toDateString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch(e) {
    // Quota exceeded – trim and retry
    AppState.analytics.sessions = AppState.analytics.sessions.slice(-10);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({sessions:AppState.analytics.sessions})); } catch(_){}
  }
}
