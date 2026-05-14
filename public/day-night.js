// === Xiya's World — Day/Night Cycle === //
// Each in-game day lasts 30 real minutes. When night falls, the player MUST
// go to the bedroom and sleep on the bed for 1 minute before the next day.
//
// State is shared across pages via localStorage, so the day clock keeps
// ticking even if you switch pages.
(function () {
  // Apply the saved backpack color (CSS variable read by all .backpack pseudo-elements)
  try {
    const hue = localStorage.getItem('xiya_backpack_hue') || '0';
    document.documentElement.style.setProperty('--bp-hue', hue + 'deg');
  } catch (e) {}
  // 🧪 Gold Potion (from the Flappy Bird treasure chest): turn the avatar gold everywhere
  try {
    if (localStorage.getItem('xiya_gold_potion') === '1') {
      document.documentElement.setAttribute('data-gold', '1');
    }
  } catch (e) {}

  // === Active-time-based day cycle === //
  // 30 minutes of ACTUAL viewing time = one day. The day clock only
  // ticks while the tab is visible — so closing the tab pauses progression.
  const ACTIVE_KEY = 'xiya_active_secs';     // active seconds since the day started
  const COUNT_KEY  = 'xiya_game_day_count';  // which day number you're on
  const SLEEP_KEY  = 'xiya_sleep_secs';      // active seconds spent sleeping (0 = awake)
  const SLEEP_KIND_KEY = 'xiya_sleep_kind';  // 'manual' (clicked bed) or 'night' (auto-night)

  // Tunable time constants — measured in seconds of active play
  // 30 min of daytime, then a MANDATORY bedtime — you have to actually
  // go to your bedroom and sleep on the bed for 1 full minute before
  // the next day starts. Time doesn't auto-roll: night stays until you sleep.
  const DAY_LENGTH_SECS    = 30 * 60;  // 30 minutes of active daytime
  const NIGHT_LENGTH_SECS  = 60;       // 1 minute of mandatory bed-sleep at night
  const MANUAL_SLEEP_SECS  = 5;        // voluntary daytime nap = quick 5s shortcut → next day

  // ----- localStorage helpers -----
  function num(key, fallback) {
    const v = parseInt(localStorage.getItem(key));
    return Number.isFinite(v) && v >= 0 ? v : fallback;
  }
  function ensureStarted() {
    if (!localStorage.getItem(COUNT_KEY)) {
      localStorage.setItem(COUNT_KEY, '1');
      localStorage.setItem(ACTIVE_KEY, '0');
    }
    // Migrate from the old timestamp-based system: if the legacy DAY_KEY
    // exists, remove it (we use ACTIVE_KEY now).
    if (localStorage.getItem('xiya_game_day_start')) {
      localStorage.removeItem('xiya_game_day_start');
    }
    if (localStorage.getItem('xiya_game_sleeping_since')) {
      localStorage.removeItem('xiya_game_sleeping_since');
    }
  }

  // ----- Tick the active-time counter every second while the tab is visible -----
  let _lastTickAt = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (document.hidden) {
      // Tab is hidden — don't credit time; just remember when we paused
      _lastTickAt = now;
      return;
    }
    const elapsedMs = now - _lastTickAt;
    _lastTickAt = now;
    // Don't credit a single huge gap (e.g., laptop slept for hours)
    if (elapsedMs < 0 || elapsedMs > 5000) return;
    const secs = Math.round(elapsedMs / 1000);
    if (secs <= 0) return;
    const sleepSecs = num(SLEEP_KEY, 0);
    if (sleepSecs > 0) {
      // Asleep → count toward sleep duration
      localStorage.setItem(SLEEP_KEY, String(sleepSecs + secs));
    } else {
      // Awake → count toward day/night cycle
      const active = num(ACTIVE_KEY, 0);
      localStorage.setItem(ACTIVE_KEY, String(active + secs));
    }
  }, 1000);

  // ----- Public state -----
  // Returns { state: 'day'|'night'|'sleeping', day, secondsLeft }
  function getState() {
    ensureStarted();
    const sleepSecs = num(SLEEP_KEY, 0);
    const active    = num(ACTIVE_KEY, 0);
    const dayCount  = num(COUNT_KEY, 1);

    if (sleepSecs > 0) {
      const kind = localStorage.getItem(SLEEP_KIND_KEY) || 'night';
      const sleepGoal = (kind === 'manual') ? MANUAL_SLEEP_SECS : NIGHT_LENGTH_SECS;
      if (sleepSecs >= sleepGoal) {
        // Wake up — start a new day!
        const nextDay = dayCount + 1;
        localStorage.setItem(SLEEP_KEY, '0');
        localStorage.removeItem(SLEEP_KIND_KEY);
        localStorage.setItem(ACTIVE_KEY, '0');
        localStorage.setItem(COUNT_KEY, String(nextDay));
        localStorage.setItem('xiya_just_woke_up', String(Date.now()));
        return { state: 'day', day: nextDay, secondsLeft: DAY_LENGTH_SECS, justWokeUp: true };
      }
      return { state: 'sleeping', day: dayCount, secondsLeft: sleepGoal - sleepSecs, sleepKind: kind };
    }

    if (active >= DAY_LENGTH_SECS) {
      // Past 30 minutes → MANDATORY bedtime. We stay in 'night' indefinitely
      // until the player actually goes to their bed and sleeps for 1 min.
      // (Time of day does NOT auto-roll forward — you must sleep.)
      return { state: 'night', day: dayCount, secondsLeft: NIGHT_LENGTH_SECS };
    }
    return { state: 'day', day: dayCount, secondsLeft: DAY_LENGTH_SECS - active };
  }

  function startSleep() {
    if (num(SLEEP_KEY, 0) > 0) return; // already sleeping
    // Pick the sleep duration based on whether it's bedtime or just a daytime nap:
    //   - At night (active time has hit 30 min) → mandatory 1 min bedtime sleep
    //   - During the day                       → quick 5 sec nap → next day
    // Either way, when the sleep finishes the day count goes up by 1.
    const active = num(ACTIVE_KEY, 0);
    const isBedtime = active >= DAY_LENGTH_SECS;
    localStorage.setItem(SLEEP_KIND_KEY, isBedtime ? 'night' : 'manual');
    // Set to 1 sec — tick will keep incrementing while visible.
    localStorage.setItem(SLEEP_KEY, '1');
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

    /* 🧪 Gold Potion effect: when the player drank the Gold Potion, every
       place the PLAYER's avatar shows up gets a warm golden glow. */
    html[data-gold="1"] .town-char-sprite,
    html[data-gold="1"] .xy-sleep-avatar,
    html[data-gold="1"] .char-sprite {
      filter: sepia(1) saturate(2.4) hue-rotate(-12deg) brightness(1.15)
              drop-shadow(0 0 8px rgba(255,217,125,0.8));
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
        🌙 It's bedtime! Sleep for 1 min to start a new day ·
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
        <div class="xy-sleep-sub" id="xy-sleep-sub">Sweet dreams! A new day is starting!</div>
        <div class="xy-sleep-countdown" id="xy-sleep-countdown">5s</div>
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
      badge.textContent = `🌙 Day ${s.day} · Bedtime — go sleep on your bed!`;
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
      const sub = document.getElementById('xy-sleep-sub');
      if (sub) {
        sub.innerHTML = (s.sleepKind === 'manual')
          ? `Sweet dreams! A new day starts in <strong>a few seconds</strong>!`
          : `Sweet dreams! A new day starts in <strong>1 minute</strong>!`;
      }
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
