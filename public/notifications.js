// === Xiya's World — Notification Red Dots === //
// When something new happens (like earning a new trophy), show a red dot on
// the nav button. When you click the button and visit the page, the page
// calls markSeen() and the dot goes away.
(function () {
  function num(k) { const v = Number(localStorage.getItem(k)); return Number.isFinite(v) && v >= 0 ? v : 0; }
  function arr(k) { try { const a = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function obj(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  // Counts how many trophies are currently earned (matches trophies.html logic).
  function getEarnedTrophyCount() {
    const tickets       = num('xiya_ticket_total');
    const day           = num('xiya_game_day_count') || 1;
    const totalQuests   = num('xiya_total_quests_done');
    const friends       = arr('xiya_friends');
    const houseColors   = obj('xiya_house_colors');
    const avatar        = obj('xiya_avatar');
    const flappyBest    = num('xiya_flappy_best');
    const flappyPlays   = num('xiya_flappy_plays');
    const songsDone     = num('xiya_piano_songs_done');
    const songsUnique   = arr('xiya_piano_unique');
    const visitedRooms  = arr('xiya_visited_rooms');
    const foundSecrets  = arr('xiya_secrets_found');
    const townVisits    = arr('xiya_town_visits');
    const circusShows   = num('xiya_circus_shows');
    const hasCustomName    = !!(avatar && avatar.customName && avatar.customName.trim());
    const hasCustomDrawing = !!(avatar && avatar.imageData && avatar.imageData.startsWith('data:image/png;base64,'));

    let count = 0;
    if (totalQuests >= 1)            count++;
    if (totalQuests >= 5)            count++;
    if (totalQuests >= 20)           count++;
    if (tickets >= 10)               count++;
    if (tickets >= 50)               count++;
    if (tickets >= 100)              count++;
    if (tickets >= 1000)             count++;
    if (tickets >= 1500)             count++;
    if (day >= 2)                    count++;
    if (day >= 5)                    count++;
    if (day >= 10)                   count++;
    if (hasCustomName)               count++;
    if (hasCustomDrawing)            count++;
    if (houseColors)                 count++;
    if (friends.length >= 1)         count++;
    if (friends.length >= 5)         count++;
    if (flappyPlays >= 1)            count++;
    if (flappyBest >= 5)             count++;
    if (flappyBest >= 20)            count++;
    if (songsDone >= 1)              count++;
    if (songsDone >= 10)             count++;
    if (songsUnique.length >= 4)     count++;
    if (visitedRooms.length >= 4)    count++;
    if (visitedRooms.length >= 8)    count++;
    if (foundSecrets.length >= 1)    count++;
    if (foundSecrets.length >= 3)    count++;
    if (townVisits.length >= 1)      count++;
    if (townVisits.length >= 6)      count++;
    if (circusShows >= 1)            count++;
    // Meta-trophies count based on the trophies above
    const baseCount = count;
    if (baseCount >= 5)              count++;
    if (baseCount >= 10)             count++;
    if (baseCount >= 15)             count++;
    return count;
  }

  function injectCSS() {
    if (document.getElementById('xy-notif-css')) return;
    const css = `
      .nav-btn.has-new { position: relative; }
      .nav-btn.has-new::after {
        content: '';
        position: absolute;
        top: -3px; right: -3px;
        width: 16px; height: 16px;
        border-radius: 50%;
        background: #ff3344;
        border: 2px solid #fff;
        box-shadow: 0 0 8px rgba(255,51,68,0.7);
        animation: xyNotifPulse 1.4s ease-in-out infinite;
        z-index: 5;
      }
      @keyframes xyNotifPulse {
        0%, 100% { transform: scale(1); }
        50%      { transform: scale(1.25); }
      }
    `;
    const style = document.createElement('style');
    style.id = 'xy-notif-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  // Apply red dots to nav buttons that have new things to see
  function applyDots() {
    injectCSS();
    // Trophy button → red dot if you've earned new trophies since last visit
    const trophyBtn = document.querySelector('.nav-btn[href="trophies.html"]');
    if (trophyBtn) {
      const seen    = Number(localStorage.getItem('xiya_trophies_seen') || 0);
      const current = getEarnedTrophyCount();
      trophyBtn.classList.toggle('has-new', current > seen);
    }
  }

  // Mark a section as "seen" — clears its dot
  function markSeen(section) {
    if (section === 'trophies') {
      localStorage.setItem('xiya_trophies_seen', String(getEarnedTrophyCount()));
    }
  }

  window.XiyaNotif = { applyDots, markSeen, getEarnedTrophyCount };

  // Apply dots automatically on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyDots);
  } else {
    applyDots();
  }
})();
