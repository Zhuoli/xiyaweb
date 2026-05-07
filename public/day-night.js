// === Xiya's World — Day/Night Cycle === //
// Each in-game day lasts 30 real minutes. When night falls, the player MUST
// go to the bedroom and sleep on the bed for 1 minute before the next day.
//
// State is shared across pages via localStorage, so the day clock keeps
// ticking even if you switch pages.
(function () {
  const DAY_KEY    = 'xiya_game_day_start';      // timestamp when current day started
  const COUNT_KEY  = 'xiya_game_day_count';      // which day number you're on
  const SLEEP_KEY  = 'xiya_game_sleeping_since'; // timestamp when sleep began (0 = awake)

  // Tunable time constants
  const DAY_LENGTH_MS   = 30 * 60 * 1000;  // 30 minutes of daytime
  const NIGHT_LENGTH_MS =  1 * 60 * 1000;  // 1 minute of sleeping

  // ----- localStorage helpers -----
  function num(key, fallback) {
    const v = parseInt(localStorage.getItem(key));
    return Number.isFinite(v) && v >= 0 ? v : fallback;
  }
  function ensureStarted() {
    if (!localStorage.getItem(DAY_KEY)) {
      localStorage.setItem(DAY_KEY, String(Date.now()));
      localStorage.setItem(COUNT_KEY, '1');
    }
  }

  // ----- Public state -----
  // Returns { state: 'day'|'night'|'sleeping', day, secondsLeft }
  function getState() {
    ensureStarted();
    const dayStart   = num(DAY_KEY, Date.now());
    const dayCount   = num(COUNT_KEY, 1);
    const sleepStart = num(SLEEP_KEY, 0);

    if (sleepStart > 0) {
      const sleptFor = Date.now() - sleepStart;
      if (sleptFor >= NIGHT_LENGTH_MS) {
        // Wake up — start a new day!
        const nextDay = dayCount + 1;
        localStorage.setItem(SLEEP_KEY, '0');
        localStorage.setItem(COUNT_KEY, String(nextDay));
        localStorage.setItem(DAY_KEY, String(Date.now()));
        // Mark that we just woke up — bedroom uses this to position the
        // avatar next to the bed and show a "Good morning!" message.
        localStorage.setItem('xiya_just_woke_up', String(Date.now()));
        return { state: 'day', day: nextDay, secondsLeft: DAY_LENGTH_MS / 1000, justWokeUp: true };
      }
      return { state: 'sleeping', day: dayCount, secondsLeft: Math.ceil((NIGHT_LENGTH_MS - sleptFor) / 1000) };
    }

    const elapsed = Date.now() - dayStart;
    if (elapsed >= DAY_LENGTH_MS) {
      // It's night! Night auto-ends after NIGHT_LENGTH_MS even if you don't sleep.
      const nightStart = dayStart + DAY_LENGTH_MS;
      const nightElapsed = Date.now() - nightStart;
      if (nightElapsed >= NIGHT_LENGTH_MS) {
        // Time's up — morning comes whether you slept or not!
        const nextDay = dayCount + 1;
        localStorage.setItem(SLEEP_KEY, '0');
        localStorage.setItem(COUNT_KEY, String(nextDay));
        localStorage.setItem(DAY_KEY, String(Date.now()));
        localStorage.setItem('xiya_just_woke_up', String(Date.now()));
        return { state: 'day', day: nextDay, secondsLeft: DAY_LENGTH_MS / 1000, justWokeUp: true };
      }
      return { state: 'night', day: dayCount, secondsLeft: Math.ceil((NIGHT_LENGTH_MS - nightElapsed) / 1000) };
    }
    return { state: 'day', day: dayCount, secondsLeft: Math.ceil((DAY_LENGTH_MS - elapsed) / 1000) };
  }

  function startSleep() {
    if (num(SLEEP_KEY, 0) > 0) return; // already sleeping
    localStorage.setItem(SLEEP_KEY, String(Date.now()));
    applyState();
  }

  // ----- UI: inject styles + overlays once per page -----
  function injectStyles() {
    if (document.getElementById('xy-daynight-styles')) return;
    const css = `
    .xy-day-badge {
      position: fixed; top: 10px; left: 10px;
      z-index: 9999;
      background: linear-gradient(135deg, rgba(20,12,30,0.85) 0%, rgba(60,30,80,0.85) 100%);
      color: #fff;
      font-family: 'Bubblegum Sans', cursive, sans-serif;
      padding: 6px 14px;
      border-radius: 999px;
      border: 2px solid rgba(255,255,255,0.4);
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      font-size: 0.95rem;
      pointer-events: none;
    }
    .xy-day-badge.night { background: linear-gradient(135deg, #1a1a4a 0%, #4a2a6a 100%); border-color: #ffd97d; }

    /* Night dim overlay over the whole page */
    .xy-night-overlay {
      position: fixed; inset: 0;
      background: linear-gradient(180deg, rgba(15,15,60,0.55) 0%, rgba(30,15,60,0.65) 100%);
      pointer-events: none;
      z-index: 9000;
      display: none;
    }
    .xy-night-overlay.show { display: block; animation: xyFadeIn 0.6s ease-out; }
    @keyframes xyFadeIn { from { opacity: 0; } to { opacity: 1; } }

    /* Twinkling stars during night */
    .xy-night-overlay::before, .xy-night-overlay::after {
      content: '';
      position: absolute; inset: 0;
      background:
        radial-gradient(circle 1.5px at 12% 18%, #fff, transparent 100%),
        radial-gradient(circle 2px   at 28% 8%,  #fff, transparent 100%),
        radial-gradient(circle 1px   at 47% 22%, #fff, transparent 100%),
        radial-gradient(circle 1.5px at 65% 12%, #fff, transparent 100%),
        radial-gradient(circle 2px   at 82% 9%,  #fff, transparent 100%),
        radial-gradient(circle 1px   at 92% 27%, #fff, transparent 100%);
      animation: xyTwinkle 2.4s ease-in-out infinite;
    }
    .xy-night-overlay::after { animation-delay: 1.2s; }
    @keyframes xyTwinkle { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }

    /* "Go to bed" banner */
    .xy-bed-nag {
      position: fixed;
      top: 50px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      background: linear-gradient(135deg, #1a1a4a 0%, #4a2a6a 100%);
      color: #fff;
      padding: 12px 22px;
      border-radius: 999px;
      border: 3px solid #ffd97d;
      font-family: 'Bubblegum Sans', cursive, sans-serif;
      font-size: 1.05rem;
      box-shadow: 0 8px 20px rgba(0,0,0,0.35);
      display: none;
      align-items: center;
      gap: 10px;
    }
    .xy-bed-nag.show { display: inline-flex; animation: xyBob 1.6s ease-in-out infinite; }
    @keyframes xyBob { 0%,100% { transform: translateX(-50%) translateY(0); } 50% { transform: translateX(-50%) translateY(-4px); } }
    .xy-bed-nag a, .xy-bed-nag button {
      color: #1a1a4a;
      background: #ffd97d;
      padding: 4px 12px;
      border-radius: 999px;
      text-decoration: none;
      font-weight: 700;
      border: none;
      cursor: pointer;
      font-family: inherit;
      font-size: inherit;
    }
    .xy-bed-nag button:hover { background: #ffe79c; }

    /* Sleeping full-screen overlay */
    .xy-sleep-overlay {
      position: fixed; inset: 0;
      background: linear-gradient(180deg, #050518 0%, #1a0a2a 100%);
      z-index: 99999;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      color: #fff;
      font-family: 'Bubblegum Sans', cursive, sans-serif;
    }
    .xy-sleep-overlay.show { display: flex; }
    .xy-sleep-emoji {
      font-size: 6rem;
      animation: xySleepBob 2s ease-in-out infinite;
      filter: drop-shadow(0 0 20px #ffd97d);
    }
    /* The avatar tucked in the bed */
    .xy-sleep-bed {
      position: relative;
      width: 200px;
      height: 140px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      animation: xySleepBob 2s ease-in-out infinite;
      filter: drop-shadow(0 0 20px #ffd97d);
    }
    .xy-sleep-bed-emoji {
      font-size: 7rem;
      line-height: 1;
    }
    .xy-sleep-avatar {
      position: absolute;
      top: 18px;
      left: 50%;
      transform: translateX(-50%) rotate(-90deg);
      font-size: 3.4rem;
      line-height: 1;
    }
    .xy-sleep-avatar img {
      width: 56px; height: 56px;
      object-fit: contain;
      border-radius: 12px;
      background: #fff;
    }
    @keyframes xySleepBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
    .xy-sleep-zzz {
      position: absolute;
      font-size: 2rem;
      color: #ffd97d;
      opacity: 0;
      animation: xyZzz 3s ease-out infinite;
    }
    .xy-sleep-zzz.z2 { animation-delay: 1s; }
    .xy-sleep-zzz.z3 { animation-delay: 2s; }
    @keyframes xyZzz {
      0%   { transform: translate(0, 0) scale(0.6); opacity: 0; }
      30%  { opacity: 1; }
      100% { transform: translate(60px, -120px) scale(1.3); opacity: 0; }
    }
    .xy-sleep-title { font-size: 2.2rem; color: #ffd97d; }
    .xy-sleep-sub { font-size: 1.1rem; opacity: 0.85; }
    .xy-sleep-countdown {
      font-size: 1.6rem;
      padding: 10px 22px;
      border-radius: 999px;
      background: rgba(255,255,255,0.1);
      border: 2px solid #ffd97d;
      margin-top: 10px;
    }

    @media (max-width: 768px) {
      .xy-day-badge { font-size: 0.85rem; padding: 4px 10px; }
      .xy-bed-nag { font-size: 0.95rem; padding: 10px 16px; top: 46px; }
    }
    `;
    const style = document.createElement('style');
    style.id = 'xy-daynight-styles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function loadAvatar() {
    try { return JSON.parse(localStorage.getItem('xiya_avatar') || 'null'); }
    catch (e) { return null; }
  }
  function setSleepAvatar() {
    const el = document.getElementById('xy-sleep-avatar');
    if (!el) return;
    const a = loadAvatar();
    if (a && a.imageData && a.imageData.startsWith('data:image/png;base64,')) {
      el.replaceChildren(Object.assign(document.createElement('img'), { src: a.imageData, alt: a.name || 'avatar' }));
    } else {
      el.textContent = (a && a.emoji) || '🐰';
    }
  }

  function injectOverlays() {
    if (document.getElementById('xy-daynight-root')) return;
    const root = document.createElement('div');
    root.id = 'xy-daynight-root';
    root.innerHTML = `
      <div class="xy-day-badge" id="xy-day-badge">☀️ Day 1</div>
      <div class="xy-night-overlay" id="xy-night-overlay"></div>
      <div class="xy-bed-nag" id="xy-bed-nag">
        🌙 It's bedtime! Morning in <strong id="xy-night-countdown">--</strong> ·
        <button type="button" id="xy-go-to-bed-btn">Go to Bed →</button>
      </div>
      <div class="xy-sleep-overlay" id="xy-sleep-overlay">
        <div class="xy-sleep-bed">
          <div class="xy-sleep-bed-emoji">🛏️</div>
          <div class="xy-sleep-avatar" id="xy-sleep-avatar">🐰</div>
        </div>
        <div class="xy-sleep-zzz">Z</div>
        <div class="xy-sleep-zzz z2">Z</div>
        <div class="xy-sleep-zzz z3">Z</div>
        <div class="xy-sleep-title">Sleeping...</div>
        <div class="xy-sleep-sub">Sweet dreams! A new day starts in <strong>1 minute</strong>.</div>
        <div class="xy-sleep-countdown" id="xy-sleep-countdown">60s</div>
      </div>
    `;
    document.body.appendChild(root);
    setSleepAvatar();
    // "Go to Bed" button: if already in bedroom, ask room.html to walk the
    // avatar to the bed; otherwise navigate to bedroom with a flag so it
    // happens automatically on arrival.
    const goBtn = document.getElementById('xy-go-to-bed-btn');
    if (goBtn) {
      goBtn.addEventListener('click', () => {
        if (inBedroom()) {
          window.dispatchEvent(new CustomEvent('xiya:goto-bed'));
        } else {
          window.location.href = 'room.html?room=bedroom&goToSleep=1';
        }
      });
    }
  }

  function fmtTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // ----- Apply current state to the page -----
  let _previousState = null;
  function inBedroom() {
    return /(?:^|\?|&)room=bedroom(?:&|$)/.test(window.location.search) &&
           /room\.html$/.test(window.location.pathname);
  }
  function applyState() {
    injectStyles();
    injectOverlays();
    const s = getState();
    if (s.justWokeUp) {
      window.dispatchEvent(new CustomEvent('xiya:wake-up', { detail: { day: s.day } }));
      // If morning arrived while we were on a non-bedroom page (or via the
      // night auto-end), refresh so the page redraws cleanly in day mode.
      // But only if we weren't asleep (sleep wake-up is handled by the room).
      if (!inBedroom()) {
        window.location.reload();
        return;
      }
    }
    // 🌙 The first moment night arrives — gently teleport to the bedroom
    // so the player goes to bed.
    if (s.state === 'night' && _previousState !== 'night' && !inBedroom()) {
      window.location.href = 'room.html?room=bedroom';
      return;
    }
    _previousState = s.state;
    const badge   = document.getElementById('xy-day-badge');
    const night   = document.getElementById('xy-night-overlay');
    const nag     = document.getElementById('xy-bed-nag');
    const sleep   = document.getElementById('xy-sleep-overlay');
    const cd      = document.getElementById('xy-sleep-countdown');

    badge.classList.toggle('night', s.state !== 'day');

    if (s.state === 'day') {
      badge.textContent = `☀️ Day ${s.day}  ·  ${fmtTime(s.secondsLeft)} left`;
      night.classList.remove('show');
      nag.classList.remove('show');
      sleep.classList.remove('show');
    } else if (s.state === 'night') {
      badge.textContent = `🌙 Day ${s.day} · Night · ${fmtTime(s.secondsLeft)} to morning`;
      const cd = document.getElementById('xy-night-countdown');
      if (cd) cd.textContent = fmtTime(s.secondsLeft);
      night.classList.add('show');
      nag.classList.add('show');
      sleep.classList.remove('show');
    } else if (s.state === 'sleeping') {
      badge.textContent = `💤 Sleeping... ${Math.ceil(s.secondsLeft)}s`;
      night.classList.remove('show');
      nag.classList.remove('show');
      if (!sleep.classList.contains('show')) {
        // Sleep just started — refresh the avatar in the bed
        setSleepAvatar();
      }
      sleep.classList.add('show');
      cd.textContent = `${Math.ceil(s.secondsLeft)}s`;
    }
  }

  // Tick every second
  setInterval(applyState, 1000);
  // First call when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyState);
  } else {
    applyState();
  }

  // === Welcome bonus: 30 starter tickets the first time you visit === //
  function grantStarterTickets() {
    if (localStorage.getItem('xiya_starter_granted') === '1') return;
    const cur = Number(localStorage.getItem('xiya_ticket_total') || 0);
    localStorage.setItem('xiya_ticket_total', String(cur + 30));
    localStorage.setItem('xiya_starter_granted', '1');
    // Welcome toast
    setTimeout(() => {
      const toast = document.createElement('div');
      toast.style.cssText = `
        position: fixed; top: 70px; left: 50%;
        transform: translateX(-50%) scale(0.7);
        background: linear-gradient(135deg, #ffd97d 0%, #ff9d57 100%);
        color: #5b3a1a;
        font-family: 'Bubblegum Sans', cursive, sans-serif;
        font-size: 1.15rem;
        padding: 16px 28px;
        border-radius: 24px;
        border: 4px solid #fff;
        box-shadow: 0 10px 28px rgba(0,0,0,0.3);
        z-index: 99998;
        text-align: center;
        opacity: 0;
        transition: opacity 0.5s ease, transform 0.5s ease;
        max-width: 90%;
      `;
      toast.innerHTML = `🎁 Welcome to Xiya's World!<br>Here's <strong>30 🎟️ starter tickets</strong> to begin your adventure!`;
      document.body.appendChild(toast);
      requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) scale(1)';
      });
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) scale(0.7)';
        setTimeout(() => toast.remove(), 600);
      }, 4000);
    }, 700);
  }
  // Run as soon as the page is interactive
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', grantStarterTickets);
  } else {
    grantStarterTickets();
  }

  // Public API
  window.XiyaDayNight = {
    getState,
    startSleep,
    isNight: () => getState().state === 'night',
  };
})();
