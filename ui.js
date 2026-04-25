// ── UI RENDERER ──

const UI = {
  updateTimerDisplay() {
    const r   = AppState.timer.remaining;
    const m   = String(Math.floor(r / 60)).padStart(2, '0');
    const s   = String(r % 60).padStart(2, '0');
    const el  = document.getElementById('timer-display');
    const txt = `${m}:${s}`;
    if (el.textContent !== txt) {
      el.classList.remove('digit-flip');
      void el.offsetWidth; // reflow
      el.classList.add('digit-flip');
      el.textContent = txt;
    }
    document.getElementById('session-label').textContent =
      `Session ${AppState.timer.session} of 4`;
  },

  updateRing() {
    const svg  = document.querySelector('.ring-prog');
    const r    = 138; // radius
    const circ = 2 * Math.PI * r;
    const dur  = timer.modeDuration;
    const rem  = AppState.timer.remaining;
    const frac = rem / dur;
    svg.style.strokeDasharray  = circ;
    svg.style.strokeDashoffset = circ * (1 - frac);
  },

  setRingRunning(running) {
    document.querySelector('.timer-ring-wrap').classList.toggle('running', running);
  },

  updateControls() {
    const running = AppState.timer.running;
    document.getElementById('btn-play').innerHTML  = running ? '⏸' : '▶';
    document.getElementById('btn-play').title = running ? 'Pause' : 'Start';
  },

  updateModeTabs() {
    document.querySelectorAll('.mode-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.mode === AppState.timer.mode);
    });
  },

  updateSessionDots() {
    document.querySelectorAll('.session-dot').forEach((d, i) => {
      d.classList.remove('done', 'current');
      if (i + 1 < AppState.timer.session) d.classList.add('done');
      if (i + 1 === AppState.timer.session) d.classList.add('current');
    });
  },

  updateStateBadge(state, confidence) {
    const meta = STATE_META[state] || STATE_META.NO_FACE;
    const badge = document.getElementById('state-badge');
    badge.className = `state-badge ${state}`;
    badge.querySelector('.state-icon').textContent = meta.icon;
    badge.querySelector('.state-name').textContent = meta.label;
    badge.querySelector('.state-conf').textContent =
      confidence > 0 ? `${Math.round(confidence * 100)}% confidence` : 'Awaiting detection…';
  },

  updateExpressionBars(expr) {
    const labels = ['happy','sad','angry','fearful','disgusted','surprised','neutral'];
    labels.forEach(lbl => {
      const val = expr[lbl] || 0;
      const fill = document.getElementById(`bar-${lbl}`);
      const pct  = document.getElementById(`pct-${lbl}`);
      if (fill) fill.style.width = `${Math.round(val * 100)}%`;
      if (pct)  pct.textContent  = `${Math.round(val * 100)}%`;
    });
  },

  updateEmotionTimeline() {
    const wrap = document.getElementById('timeline-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    const colMap = {
      FOCUSED:'var(--green)', CONFUSED:'var(--yellow)',
      BORED:'var(--blue)', FATIGUED:'var(--orange)', NO_FACE:'var(--grey)'
    };
    AppState.emotion.timeline.slice(-80).forEach(e => {
      const d = document.createElement('div');
      d.className = 'tl-dot';
      d.style.background = colMap[e.state] || 'var(--grey)';
      d.title = e.state;
      wrap.appendChild(d);
    });
  },

  updateAnalytics() {
    const el = id => document.getElementById(id);
    const mins = Math.floor(AppState.analytics.todayFocusTime / 60);
    if (el('stat-focus-time')) el('stat-focus-time').textContent = `${mins}m`;
    if (el('stat-sessions'))   el('stat-sessions').textContent   = AppState.analytics.sessions.length;
    if (el('stat-streak'))     el('stat-streak').textContent     = AppState.analytics.streak;
    renderPieChart();
    renderWeeklyChart();
    renderSessionHistory();
  },

  showNoCameraMode() {
    const ph = document.getElementById('webcam-placeholder');
    ph.innerHTML = `<div class="no-cam-notice"><div class="icon">📷</div>
      <strong>Camera not available</strong>
      <p>Timer works normally — emotion detection disabled.</p>
      <p style="font-size:.7rem;margin-top:4px">Grant camera permission and reload to enable.</p></div>`;
    ph.style.display = 'block';
    document.getElementById('state-badge').querySelector('.state-conf').textContent = 'No camera access';
  },

  applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    document.querySelectorAll('.theme-swatch').forEach(s =>
      s.classList.toggle('active', s.dataset.t === t)
    );
  },

  syncSettings() {
    const s = AppState.settings;
    document.getElementById('setting-focus').value      = s.focusDuration;
    document.getElementById('setting-short').value      = s.shortBreak;
    document.getElementById('setting-long').value       = s.longBreak;
    document.getElementById('toggle-adaptive').checked  = s.adaptive;
    document.getElementById('toggle-sound').checked     = s.sound;
    document.getElementById('toggle-webcam').checked    = s.showWebcam;
    document.getElementById('toggle-blur').checked      = s.pauseOnBlur;
    UI.applyTheme(s.theme);
  },
};

// ── CANVAS CHARTS ──
function renderPieChart() {
  const canvas = document.getElementById('pie-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const sessions = AppState.analytics.sessions;
  if (!sessions.length) return;
  const counts = { FOCUSED:0, CONFUSED:0, BORED:0, FATIGUED:0 };
  sessions.forEach(s => { if (counts[s.dominantEmotion] !== undefined) counts[s.dominantEmotion]++; });
  const total = Object.values(counts).reduce((a,b) => a+b, 0);
  if (!total) return;

  const colors = { FOCUSED:'#3DDC97', CONFUSED:'#F5C518', BORED:'#4A9EFF', FATIGUED:'#FF7A45' };
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0,0,W,H);
  let startAngle = -Math.PI / 2;
  const cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 8;

  Object.entries(counts).forEach(([key, val]) => {
    if (!val) return;
    const slice = (val / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, startAngle + slice);
    ctx.fillStyle = colors[key];
    ctx.fill();
    startAngle += slice;
  });

  // Center hole
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.5, 0, 2*Math.PI);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface') || '#13131E';
  ctx.fill();
}

function renderWeeklyChart() {
  const canvas = document.getElementById('weekly-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0,0,W,H);

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    days.push(d.toDateString());
  }
  const vals = days.map(d => AppState.analytics.weeklyData[d] || 0);
  const maxVal = Math.max(...vals, 1);
  const barW = (W - 48) / 7;
  const labels = ['M','T','W','T','F','S','S'];
  const accent = '#7C6AF7';

  vals.forEach((v, i) => {
    const bh = ((v / maxVal) * (H - 40));
    const x  = 24 + i * barW + barW * 0.15;
    const y  = H - 24 - bh;
    ctx.fillStyle = accent + '30';
    ctx.roundRect(x, H-24-((H-40)), barW*0.7, H-40, 4);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.roundRect(x, y, barW*0.7, bh || 2, 4);
    ctx.fill();
    ctx.fillStyle = '#6B6B8A';
    ctx.font = '10px Outfit, sans-serif';
    ctx.textAlign = 'center';
    const dayIdx = (new Date(days[i]).getDay() + 6) % 7;
    ctx.fillText(['M','T','W','T','F','S','S'][dayIdx], x + barW*0.35, H-8);
  });
}

function renderSessionHistory() {
  const wrap = document.getElementById('session-history-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  const colMap = { FOCUSED:'var(--green)', CONFUSED:'var(--yellow)', BORED:'var(--blue)', FATIGUED:'var(--orange)' };
  [...AppState.analytics.sessions].reverse().slice(0, 10).forEach(s => {
    const dt   = new Date(s.date);
    const time = dt.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const d = document.createElement('div');
    d.className = 'hist-item';
    d.innerHTML = `
      <div class="hist-emotion" style="background:${colMap[s.dominantEmotion]||'var(--grey)'}"></div>
      <div class="hist-info">
        <div class="hist-dur">${s.duration} min · ${s.dominantEmotion}</div>
        <div class="hist-time">${time}${s.interrupted ? ' · interrupted' : ''}</div>
      </div>`;
    wrap.appendChild(d);
  });
}
