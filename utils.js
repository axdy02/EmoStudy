// ── SOUND (Web Audio API — no external files) ──
function playSound() {
  if (!AppState.settings.sound) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const freqs = [523, 659, 784];
    freqs.forEach((f, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = f;
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.25, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.start(t); osc.stop(t + 0.55);
    });
  } catch(e) {}
}

// ── TOAST NOTIFICATIONS ──
function showToast(title, msg, type = 'info') {
  const iconMap = { info:'💡', success:'✅', warning:'⚠️', error:'❌' };
  const container = document.getElementById('notification-container');
  const el = document.createElement('div');
  el.className = 'notification';
  el.innerHTML = `
    <div class="notif-icon">${iconMap[type]||'💡'}</div>
    <div class="notif-body">
      <div class="notif-title">${title}</div>
      <div class="notif-msg">${msg}</div>
    </div>`;
  container.appendChild(el);
  el.addEventListener('click', () => removeToast(el));
  setTimeout(() => removeToast(el), 5000);
}
function removeToast(el) {
  el.classList.add('removing');
  setTimeout(() => el.remove(), 300);
}

// ── MODAL ──
function showModal(title, msg, actions = [], icon = '') {
  const overlay = document.getElementById('modal-overlay');
  const card    = overlay.querySelector('.modal-card');
  card.querySelector('.modal-icon').textContent = icon || '';
  card.querySelector('h3').textContent   = title;
  card.querySelector('p').textContent    = msg;
  const actWrap = card.querySelector('.modal-actions');
  actWrap.innerHTML = '';
  actions.forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.primary !== false ? 'btn-primary' : 'btn-ghost');
    b.textContent = a.label;
    b.onclick = a.action;
    actWrap.appendChild(b);
  });
  overlay.classList.add('open');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

// ── SESSION COMPLETE CELEBRATION ──
function showSessionComplete() {
  const streak = AppState.analytics.streak;
  showToast(`🎯 Perfect focus session!`, `Streak: ${streak} session${streak>1?'s':''}`, 'success');
  launchParticles();
  // Update streak badge in header
  const sb = document.getElementById('streak-badge');
  if (sb) { sb.textContent = `🔥 ${streak}`; sb.style.display = 'inline-flex'; }
}

// ── PARTICLE BURST (Canvas) ──
function launchParticles() {
  const canvas = document.getElementById('particle-canvas');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');
  const particles = Array.from({ length: 60 }, () => ({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    vx: (Math.random() - 0.5) * 12,
    vy: (Math.random() - 0.5) * 12,
    r: Math.random() * 5 + 2,
    color: ['#7C6AF7','#3DDC97','#F5C518','#FF7A45','#4A9EFF'][Math.floor(Math.random()*5)],
    life: 1,
  }));
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    let alive = false;
    particles.forEach(p => {
      p.x  += p.vx; p.y += p.vy;
      p.vy += 0.3; // gravity
      p.life -= 0.02;
      if (p.life <= 0) return;
      alive = true;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 2*Math.PI);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (alive) requestAnimationFrame(draw);
    else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  draw();
}

// ── PANEL HELPERS ──
function openPanel(which) {
  document.getElementById(which+'-panel').classList.add('open');
  document.getElementById('panel-overlay').classList.add('open');
  if (which === 'analytics') {
    AppState.ui.analyticsOpen = true;
    UI.updateAnalytics();
  }
}
function closeAllPanels() {
  document.querySelectorAll('.slide-panel').forEach(p => p.classList.remove('open'));
  document.getElementById('panel-overlay').classList.remove('open');
  AppState.ui.analyticsOpen = false;
  AppState.ui.settingsOpen  = false;
}

// ── ONBOARDING ──
let onboardStep = 1;
function goOnboardStep(n) {
  onboardStep = n;
  document.querySelectorAll('.onboard-step').forEach((s, i) => {
    s.classList.toggle('active', i + 1 === n);
  });
  document.querySelectorAll('.onboard-content').forEach((c, i) => {
    c.style.display = i + 1 === n ? '' : 'none';
  });
}

function finishOnboarding() {
  document.getElementById('onboarding').style.display = 'none';
  document.getElementById('app').classList.add('visible');
  localStorage.setItem('eas_onboarded', '1');
  // Apply saved focus duration from onboarding
  const focusIn = document.getElementById('ob-focus-dur');
  if (focusIn) AppState.settings.focusDuration = parseInt(focusIn.value) || 25;
  timer.reset();
}

function isFirstVisit() {
  return !localStorage.getItem('eas_onboarded');
}
