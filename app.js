'use strict';

(() => {
  const E = RPSEngine;
  const PVP = typeof RPSP2P !== 'undefined' ? RPSP2P : null;
  const PUBLIC_URL = 'https://peterkuo.github.io/rock-paper-scissors/';
  const PREFS_KEY = 'rps_prefs';
  const PREFS_SCHEMA = 1;
  const LANG_KEY = 'rps_lang';
  const NAME_KEY = 'rps_nickname';
  const AUTO_ROTATE_KEY = 'rps_auto_rotate';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const el = id => document.getElementById(id);

  // --- Safe Versioned Preferences Store ---
  function readPrefs() {
    const defaults = { schemaVersion: PREFS_SCHEMA, lang: null, nickname: '', autoRotate: true };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.schemaVersion === PREFS_SCHEMA) {
          return {
            schemaVersion: PREFS_SCHEMA,
            lang: matchLanguage(parsed.lang) || null,
            nickname: typeof parsed.nickname === 'string' ? parsed.nickname.trim().slice(0, 24) : '',
            autoRotate: parsed.autoRotate !== false
          };
        }
      }
    } catch {}
    const migrated = { ...defaults };
    try {
      const oldLang = localStorage.getItem(LANG_KEY);
      if (oldLang) migrated.lang = matchLanguage(oldLang) || null;
      const oldName = localStorage.getItem(NAME_KEY);
      if (oldName) migrated.nickname = oldName.trim().slice(0, 24);
      const oldRot = localStorage.getItem(AUTO_ROTATE_KEY);
      if (oldRot === '0') migrated.autoRotate = false;
    } catch {}
    return migrated;
  }

  let prefs = readPrefs();

  function savePrefs(patch) {
    prefs = { ...prefs, ...patch, schemaVersion: PREFS_SCHEMA };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }

  function clearAllPrefs() {
    prefs = { schemaVersion: PREFS_SCHEMA, lang: null, nickname: '', autoRotate: true };
    try {
      localStorage.removeItem(PREFS_KEY);
      localStorage.removeItem(LANG_KEY);
      localStorage.removeItem(NAME_KEY);
      localStorage.removeItem(AUTO_ROTATE_KEY);
    } catch {}
  }

  // --- Global Error Escape Hatch ---
  let errorShown = false;
  function showErrorEscapeHatch() {
    if (errorShown) return;
    errorShown = true;
    const banner = el('errorBanner');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', ev => {
    const msg = ev && typeof ev.message === 'string' ? ev.message : '';
    if (msg.includes('ResizeObserver loop')) return;
    showErrorEscapeHatch();
  });
  window.addEventListener('unhandledrejection', () => {
    showErrorEscapeHatch();
  });

  // --- Minimalist Line-Art SVG Icons (Zero Emoji Dependency) ---
  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function createMoveSvg(kind, mini = false) {
    const svg = svgEl('svg', {
      viewBox: '0 0 64 64',
      class: 'rps-svg' + (mini ? ' rps-svg-mini' : '') + (kind === 'thinking' ? ' is-thinking' : ''),
      'aria-hidden': 'true'
    });
    if (kind === 'scissors') {
      if (!mini) {
        svg.append(
          svgEl('circle', { cx: 19, cy: 46, r: 7.5, class: 'rps-tint' }),
          svgEl('circle', { cx: 45, cy: 46, r: 7.5, class: 'rps-tint' })
        );
      }
      svg.append(
        svgEl('circle', { cx: 19, cy: 46, r: 7.5 }),
        svgEl('circle', { cx: 45, cy: 46, r: 7.5 }),
        svgEl('path', { d: 'M24 40.3 L47 13' }),
        svgEl('path', { d: 'M40 40.3 L17 13' }),
        svgEl('circle', { cx: 32, cy: 30.8, r: mini ? 2.6 : 2.2, class: 'rps-dot' })
      );
    } else if (kind === 'rock') {
      const outline = 'M21 18 L41 16 L53 28 L49 44 L34 50 L15 45 L11 31 Z';
      if (!mini) svg.append(svgEl('path', { d: outline, class: 'rps-tint' }));
      svg.append(
        svgEl('path', { d: outline }),
        svgEl('path', { d: 'M21 18 L29 31 L15 45' }),
        svgEl('path', { d: 'M29 31 L53 28' })
      );
    } else if (kind === 'paper') {
      const sheet = 'M17 11 H39 L49 21 V51 C49 52.1 48.1 53 47 53 H17 C15.9 53 15 52.1 15 51 V13 C15 11.9 15.9 11 17 11 Z';
      if (!mini) svg.append(svgEl('path', { d: sheet, class: 'rps-tint' }));
      svg.append(
        svgEl('path', { d: sheet }),
        svgEl('path', { d: 'M39 11 V21 H49' })
      );
      if (!mini) {
        svg.append(
          svgEl('path', { d: 'M22 31 H42' }),
          svgEl('path', { d: 'M22 40 H37' })
        );
      }
    } else if (kind === 'locked') {
      if (!mini) svg.append(svgEl('rect', { x: 17, y: 29, width: 30, height: 22, rx: 5, class: 'rps-tint' }));
      svg.append(
        svgEl('path', { d: 'M23 29 V22 C23 17 27 13 32 13 C37 13 41 17 41 22 V29' }),
        svgEl('rect', { x: 17, y: 29, width: 30, height: 22, rx: 5 }),
        svgEl('circle', { cx: 32, cy: 40, r: 2.6, class: 'rps-dot' })
      );
    } else if (kind === 'pending') {
      svg.append(
        svgEl('circle', { cx: 32, cy: 32, r: 21, class: 'rps-tint' }),
        svgEl('circle', { cx: 32, cy: 32, r: 21, 'stroke-dasharray': '6 5' }),
        svgEl('path', { d: 'M23 32.5 L29.5 39 L42 25.5' })
      );
    } else if (kind === 'thinking') {
      svg.append(
        svgEl('circle', { cx: 20, cy: 32, r: 3.3, class: 'rps-dot' }),
        svgEl('circle', { cx: 32, cy: 32, r: 3.3, class: 'rps-dot' }),
        svgEl('circle', { cx: 44, cy: 32, r: 3.3, class: 'rps-dot' })
      );
    } else {
      // unknown
      svg.append(
        svgEl('circle', { cx: 32, cy: 32, r: 21, 'stroke-dasharray': '4 5', 'stroke-opacity': '0.45' }),
        svgEl('path', { d: 'M25.5 25 C25.5 21 28.4 18.5 32.2 18.5 C36 18.5 38.8 20.9 38.8 24.4 C38.8 27.6 36.2 29.2 33.7 30.8 C32.4 31.7 32 32.8 32 34.5' }),
        svgEl('circle', { cx: 32, cy: 42.5, r: 2.1, class: 'rps-dot' })
      );
    }
    return svg;
  }

  function setOrbIcon(node, kind) {
    if (!node) return;
    if (node.dataset.iconKind === kind && node.firstElementChild) return;
    node.dataset.iconKind = kind;
    node.replaceChildren(createMoveSvg(kind, false));
  }

  function createUiSvg(kind) {
    const svg = svgEl('svg', { viewBox: '0 0 24 24', class: 'ui-ico', 'aria-hidden': 'true' });
    if (kind === 'clock') {
      svg.append(
        svgEl('circle', { cx: 12, cy: 12, r: 9 }),
        svgEl('path', { d: 'M12 7v5l3 2' })
      );
    } else if (kind === 'lock') {
      svg.append(
        svgEl('rect', { x: 5, y: 11, width: 14, height: 10, rx: 2 }),
        svgEl('path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' })
      );
    } else if (kind === 'duel') {
      svg.append(
        svgEl('path', { d: 'M5 19L19 5M14 5h5v5M5 5l14 14M10 5H5v5' })
      );
    }
    return svg;
  }

  function drawUiCanvasIcon(ctx, kind, cx, cy, size, color) {
    const s = size / 24;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'lock') {
      ctx.strokeRect(5, 11, 14, 10);
      ctx.beginPath();
      ctx.arc(12, 11, 4, Math.PI, 0);
      ctx.stroke();
    } else if (kind === 'clock') {
      ctx.beginPath(); ctx.arc(12, 12, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, 7); ctx.lineTo(12, 12); ctx.lineTo(15, 14); ctx.stroke();
    } else if (kind === 'scale') {
      ctx.beginPath(); ctx.moveTo(12, 3); ctx.lineTo(12, 21); ctx.moveTo(5, 7); ctx.lineTo(19, 7); ctx.moveTo(8, 21); ctx.lineTo(16, 21); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, 7); ctx.lineTo(4, 14); ctx.lineTo(10, 14); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17, 7); ctx.lineTo(14, 14); ctx.lineTo(20, 14); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawMoveCanvasIcon(ctx, kind, cx, cy, size, color) {
    const s = size / 64;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'scissors') {
      ctx.beginPath(); ctx.arc(19, 46, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(45, 46, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, 40.3); ctx.lineTo(47, 13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(40, 40.3); ctx.lineTo(17, 13); ctx.stroke();
      ctx.beginPath(); ctx.arc(32, 30.8, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'rock') {
      ctx.beginPath();
      ctx.moveTo(21, 18); ctx.lineTo(41, 16); ctx.lineTo(53, 28);
      ctx.lineTo(49, 44); ctx.lineTo(34, 50); ctx.lineTo(15, 45);
      ctx.lineTo(11, 31); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(21, 18); ctx.lineTo(29, 31); ctx.lineTo(15, 45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(29, 31); ctx.lineTo(53, 28); ctx.stroke();
    } else if (kind === 'paper') {
      ctx.beginPath();
      ctx.moveTo(15, 11); ctx.lineTo(39, 11); ctx.lineTo(49, 21);
      ctx.lineTo(49, 53); ctx.lineTo(15, 53); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(39, 11); ctx.lineTo(39, 21); ctx.lineTo(49, 21); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, 32); ctx.lineTo(42, 32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, 41); ctx.lineTo(37, 41); ctx.stroke();
    }
    ctx.restore();
  }

  // --- Language ---
  let langChoice = null;
  try {
    const qLang = new URLSearchParams(location.search).get('lang');
    langChoice = matchLanguage(qLang) || prefs.lang || null;
  } catch {}
  const currentLang = () => langChoice || detectLanguage(navigator.languages, navigator.language);
  const T = () => messages[currentLang()] || messages.en;

  // --- App State ---
  let activeTab = 'create'; // 'create' | 'join' | 'local' | 'solo'
  let formalMode = false; // false = ⚡ Quick RPS, true = ⚖️ Formal Agreement
  let sessionMode = 'lobby'; // 'lobby' | 'online' | 'local' | 'solo'
  let myRole = 'host'; // 'host' | 'guest'
  let roomCode = '';
  let pvpSession = null;
  let pvpConnected = false;
  let isSpectator = false;
  let spectatorCount = 0;
  let signalingAlive = false;
  let match = null;
  let pendingContract = E.defaultContract();
  let pendingNames = { hostName: '', guestName: '' };

  let roundState = null;
  let roundTimer = null;
  let roundSecondsLeft = 0;
  let nextRoundTimeout = null;
  let myReadyNext = false;
  let oppReadyNext = false;
  let myRematchReady = false;
  let oppRematchReady = false;
  let forfeitPending = false;
  let hostForfeitedAt = 0;
  let armedBtnId = null;
  let armedTimer = null;

  function disarmDangerBtns() {
    if (armedTimer) { clearTimeout(armedTimer); armedTimer = null; }
    if (!armedBtnId) return;
    const prev = el(armedBtnId);
    if (prev) {
      prev.classList.remove('is-armed');
      const key = prev.dataset.text;
      if (key && T()[key]) prev.textContent = T()[key];
    }
    armedBtnId = null;
  }

  function armDangerBtn(btnId, confirmKey) {
    disarmDangerBtns();
    const btn = el(btnId);
    if (!btn) return;
    armedBtnId = btnId;
    btn.classList.add('is-armed');
    btn.textContent = T()[confirmKey] || btn.textContent;
    armedTimer = setTimeout(disarmDangerBtns, 3000);
  }

  // Local 2P state
  let localTurn = 'host'; // 'host' | 'guest'
  let localHostPick = null;

  // Anti-peek horizontal slot rotation state
  let autoRotate = prefs.autoRotate !== false;
  let slotOrder = ['scissors', 'rock', 'paper'];
  let isRotating = false;
  let rotateGuardTimer = null;

  const ALL_PERMS = [
    ['scissors', 'rock', 'paper'],
    ['scissors', 'paper', 'rock'],
    ['rock', 'scissors', 'paper'],
    ['rock', 'paper', 'scissors'],
    ['paper', 'scissors', 'rock'],
    ['paper', 'rock', 'scissors']
  ];

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function syncAutoRotateUi() {
    const sw = el('autoRotateToggle');
    if (sw) sw.setAttribute('aria-checked', autoRotate ? 'true' : 'false');
  }

  function applySlotOrder(nextOrder, animate = true) {
    const grid = el('moveGrid');
    if (!grid) { slotOrder = nextOrder.slice(); return; }
    const btns = [...grid.querySelectorAll('.move-btn')];
    const byMove = new Map(btns.map(b => [b.dataset.move, b]));
    const firstLeft = new Map();
    const shouldAnimate = animate && !prefersReducedMotion() && !el('viewArena').hidden && !el('movePicker').hidden;
    if (shouldAnimate) {
      for (const b of btns) firstLeft.set(b.dataset.move, b.getBoundingClientRect().left);
    }
    slotOrder = nextOrder.slice();
    for (const m of slotOrder) {
      const b = byMove.get(m);
      if (b) grid.appendChild(b);
    }
    if (shouldAnimate) {
      isRotating = true;
      if (rotateGuardTimer) clearTimeout(rotateGuardTimer);
      for (const b of btns) {
        const prev = firstLeft.get(b.dataset.move);
        const curr = b.getBoundingClientRect().left;
        const dx = prev - curr;
        if (Math.abs(dx) > 1) {
          b.style.transition = 'none';
          b.style.transform = `translateX(${dx}px)`;
        }
      }
      // Force reflow so browser registers inverted positions before playing
      void grid.offsetWidth;
      for (const b of btns) {
        b.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease, color 0.16s ease';
        b.style.transform = '';
      }
      rotateGuardTimer = setTimeout(() => {
        rotateGuardTimer = null;
        isRotating = false;
        for (const b of btns) b.style.transition = '';
      }, 280);
    }
  }

  function rotateMoves(dir = 1) {
    if (isRotating) return;
    const [a, b, c] = slotOrder;
    const next = dir >= 0 ? [c, a, b] : [b, c, a];
    applySlotOrder(next, true);
    playFeedback('tick');
  }

  function shuffleMoves(animate = true) {
    const cur = slotOrder.join(',');
    const choices = ALL_PERMS.filter(p => p.join(',') !== cur);
    const pick = choices[Math.floor(Math.random() * choices.length)] || ALL_PERMS[0];
    applySlotOrder(pick, animate);
  }

  // Disconnect fairness state
  let peerWaitTimer = null;
  let peerWaitLeft = 0;
  let disconnectKind = null; // null | 'self' | 'peer_wait' | 'peer_timeout'

  // --- Lightweight Web Audio + Haptic Feedback ---
  let audioCtx = null;
  function playFeedback(kind) {
    try {
      if (navigator.vibrate) {
        if (kind === 'lock') navigator.vibrate(25);
        else if (kind === 'win') navigator.vibrate([30, 45, 30]);
        else if (kind === 'tie') navigator.vibrate(18);
      }
    } catch {}
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = kind === 'win' ? 'triangle' : 'sine';
      if (kind === 'tick') {
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(500, now + 0.035);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.05);
      } else if (kind === 'lock') {
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.08);
      } else if (kind === 'win') {
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.29);
      } else {
        osc.frequency.setValueAtTime(kind === 'tie' ? 392 : 260, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'tie' ? 392 : 190, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.15);
      }
    } catch {}
  }

  // --- Toast ---
  let toastTimer = null;
  function showToast(msg, anchorEl = null) {
    const toast = el('appToast');
    if (!toast || !msg) return;
    toast.textContent = msg;
    const trigger = anchorEl || (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null);
    toast.classList.remove('is-anchored');
    toast.style.left = '';
    toast.style.top = '';
    toast.hidden = false;
    try {
      if (typeof toast.showPopover === 'function') {
        if (toast.matches(':popover-open')) toast.hidePopover();
        toast.showPopover();
      }
    } catch {}
    if (trigger && typeof trigger.getBoundingClientRect === 'function') {
      const r = trigger.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        toast.classList.add('is-anchored');
        const tw = toast.offsetWidth || 180;
        const th = toast.offsetHeight || 36;
        const m = 12;
        const cx = Math.max(m + tw / 2, Math.min(window.innerWidth - m - tw / 2, r.left + r.width / 2));
        const topAbove = r.top - th - 10;
        const y = topAbove >= m ? topAbove : Math.min(window.innerHeight - th - m, r.bottom + 10);
        toast.style.left = `${Math.round(cx)}px`;
        toast.style.top = `${Math.round(y)}px`;
      }
    }
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        try { if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) toast.hidePopover(); } catch {}
        toast.hidden = true;
      }, 180);
    }, 1800);
  }

  function cleanShareUrl() {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return `${location.origin}${location.pathname}`;
    }
    return PUBLIC_URL;
  }

  async function shareContent(payload, anchorEl = null) {
    const url = payload && payload.url ? payload.url : cleanShareUrl();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ ...payload, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    await copyText(url, T().copiedShareLink, anchorEl);
  }

  async function copyText(text, okMsg, anchorEl = null) {
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); ok = true; } catch {}
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.focus({ preventScroll: true });
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    if (ok) showToast(okMsg, anchorEl);
    else {
      const dlg = el('copyFallbackDialog');
      const input = el('copyFallbackInput');
      if (dlg && input && typeof dlg.showModal === 'function') {
        el('copyFallbackTitle').textContent = okMsg || T().close;
        input.value = String(text ?? '');
        if (!dlg.open) dlg.showModal();
        input.focus();
        input.select();
      }
    }
  }
  if (el('copyFallbackCloseBtn') && el('copyFallbackDialog')) {
    el('copyFallbackCloseBtn').onclick = () => el('copyFallbackDialog').close();
    el('copyFallbackDialog').addEventListener('click', ev => {
      if (ev.target === el('copyFallbackDialog')) el('copyFallbackDialog').close();
    });
  }

  // --- Helpers ---
  function getNickname(fallback) {
    const raw = (el('nicknameInput')?.value || '').trim().slice(0, 24);
    return raw || fallback;
  }

  function displayHostName() {
    if (match && match.hostName) return match.hostName;
    if (sessionMode === 'solo') return getNickname(T().defaultYou);
    return T().defaultHost;
  }

  function displayGuestName() {
    if (match && match.guestName) return match.guestName;
    if (sessionMode === 'solo') return T().defaultAi;
    if (sessionMode === 'local') return T().defaultPlayer2;
    return T().defaultGuest;
  }

  function moveLabel(m) {
    const t = T();
    if (m === 'rock') return t.moveRock;
    if (m === 'paper') return t.movePaper;
    if (m === 'scissors') return t.moveScissors;
    return '?';
  }

  function formatContractSummaryRows(contract, hName, gName) {
    const t = T();
    const rows = [];
    rows.push([t.playersLabel, `${hName} vs ${gName}`]);
    if (contract.mode === 'casual') {
      rows.push([t.formatLabel, t.fmtCasual]);
    } else if (contract.hostTarget === contract.guestTarget) {
      rows.push([t.formatLabel, t.firstToN.replaceAll('{n}', String(contract.hostTarget))]);
    } else {
      rows.push([
        t.formatLabel,
        t.asymTargetSummary
          .replace('{host}', hName).replace('{hn}', String(contract.hostTarget))
          .replace('{guest}', gName).replace('{gn}', String(contract.guestTarget))
      ]);
    }
    if (contract.drawRule === 'host') {
      rows.push([t.drawRuleLabel, t.drawWinnerRule.replace('{name}', hName)]);
    } else if (contract.drawRule === 'guest') {
      rows.push([t.drawRuleLabel, t.drawWinnerRule.replace('{name}', gName)]);
    } else {
      rows.push([t.drawRuleLabel, t.drawReplay]);
    }
    if (contract.timeLimit > 0) {
      rows.push([t.timeLimitLabel, t.timerRuleFull.replace('{sec}', String(contract.timeLimit))]);
    } else {
      rows.push([t.timeLimitLabel, t.timerOff]);
    }
    if (contract.stakes) {
      rows.push([t.stakesLabel, contract.stakes]);
    }
    return rows;
  }

  function renderTermsList(container, rows) {
    container.innerHTML = '';
    for (const [k, v] of rows) {
      const div = document.createElement('div');
      div.className = 'terms-row';
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      div.append(dt, dd);
      container.appendChild(div);
    }
  }

  function buildRoomInviteUrl(code, includePreview = false) {
    const base = (location.protocol === 'http:' || location.protocol === 'https:')
      ? `${location.origin}${location.pathname}?room=${code}`
      : `${PUBLIC_URL}?room=${code}`;
    if (!includePreview) return base;
    const hp = new URLSearchParams();
    const hName = (pendingNames.hostName || '').trim();
    if (hName && hName !== T().defaultHost) hp.set('h', hName);
    if (pendingContract && pendingContract.stakes) hp.set('s', pendingContract.stakes);
    const qs = hp.toString();
    return qs ? `${base}#${qs}` : base;
  }

  function buildInviteShareMessage(code) {
    const t = T();
    const url = buildRoomInviteUrl(code, true);
    const hName = (pendingNames.hostName || t.defaultHost).trim();
    const stakes = pendingContract && pendingContract.stakes ? `｜${pendingContract.stakes}` : '';
    const fmt = pendingContract && pendingContract.mode === 'match'
      ? (pendingContract.hostTarget === pendingContract.guestTarget
        ? t.firstToN.replaceAll('{n}', String(pendingContract.hostTarget))
        : t.handicapTag)
      : t.fmtCasualShort;
    return `${t.inviteShareLine.replace('{host}', hName).replace('{fmt}', fmt)}${stakes}\n${url}`;
  }

  function renderQrInto(container, url) {
    container.innerHTML = '';
    if (typeof QrEncode !== 'function') return;
    const grid = QrEncode(url, 'raw', { border: 3, scale: 1 });
    let path = '';
    grid.forEach((row, y) => row.forEach((bit, x) => { if (bit) path += `M${x} ${y}h1v1h-1z`; }));
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${grid.length} ${grid.length}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('fill', '#1f2b26');
    p.setAttribute('d', path);
    svg.appendChild(p);
    container.appendChild(svg);
  }

  // --- View Switching ---
  function showView(viewId) {
    for (const id of ['viewLobby', 'viewAgree', 'viewArena', 'viewProof']) {
      el(id).hidden = id !== viewId;
    }
    const appMain = document.querySelector('.app');
    if (appMain) appMain.classList.toggle('is-arena', viewId === 'viewArena');
    const badge = el('modeBadge');
    const t = T();
    if (viewId === 'viewLobby') {
      badge.hidden = true;
    } else {
      badge.hidden = false;
      if (sessionMode === 'online') {
        let txt = t.badgeOnline.replace('{code}', roomCode);
        if (isSpectator) txt += ' · ' + t.badgeSpectator;
        else if (spectatorCount > 0) txt += ' · ' + t.spectatorCount.replaceAll('{n}', String(spectatorCount));
        badge.textContent = txt;
      } else if (sessionMode === 'local') badge.textContent = t.tabLocal;
      else badge.textContent = t.tabSolo;
    }
  }

  function readContractFromForm() {
    if (!formalMode) return E.defaultContract();
    const fmt = el('formatSelect').value;
    const mode = fmt === 'casual' ? 'casual' : 'match';
    const baseTarget = fmt === 'bo1' ? 1 : (fmt === 'bo3' ? 2 : (fmt === 'bo5' ? 3 : Number(el('customTargetInput').value) || 3));
    const hostTarget = mode === 'match' ? (Number(el('hostTargetInput').value) || baseTarget) : baseTarget;
    const guestTarget = mode === 'match' ? (Number(el('guestTargetInput').value) || baseTarget) : baseTarget;
    return E.normalizeContract({
      mode,
      hostTarget,
      guestTarget,
      drawRule: el('drawRuleSelect').value,
      timeLimit: Number(el('timeLimitSelect').value) || 0,
      stakes: el('stakesInput').value
    });
  }

  function syncFormVisibility(syncTargets = true) {
    const fmt = el('formatSelect').value;
    el('customTargetRow').hidden = fmt !== 'custom';
    const base = fmt === 'bo1' ? 1 : (fmt === 'bo3' ? 2 : (fmt === 'bo5' ? 3 : Number(el('customTargetInput').value) || 3));
    el('asymTargetWrap').hidden = fmt === 'casual';
    if (syncTargets) {
      el('hostTargetInput').value = String(base);
      el('guestTargetInput').value = String(base);
    }
    el('timerRuleNote').hidden = Number(el('timeLimitSelect').value) === 0;
  }

  function setFormalMode(isFormal) {
    formalMode = Boolean(isFormal);
    el('presetQuickBtn').setAttribute('aria-pressed', formalMode ? 'false' : 'true');
    el('presetFormalBtn').setAttribute('aria-pressed', formalMode ? 'true' : 'false');
    el('formalFields').hidden = !formalMode;
    if (formalMode && el('formatSelect').value === 'casual') {
      el('formatSelect').value = 'bo3';
      syncFormVisibility(true);
    }
  }

  function setLobbyTab(tab) {
    activeTab = tab;
    for (const [id, key] of [['tabCreate', 'create'], ['tabJoin', 'join'], ['tabLocal', 'local'], ['tabSolo', 'solo']]) {
      const sel = tab === key ? 'true' : 'false';
      el(id).setAttribute('aria-pressed', sel);
      el(id).setAttribute('aria-selected', sel);
    }
    if (el('nicknameRow')) el('nicknameRow').hidden = tab === 'solo';
    el('paneJoin').hidden = tab !== 'join';
    el('contractSetupBox').hidden = tab === 'join';
    el('paneLocalName').hidden = tab !== 'local';
    el('paneCreate').hidden = tab !== 'create';
    el('paneLocal').hidden = tab !== 'local';
    el('paneSolo').hidden = tab !== 'solo';
  }

  // --- Timers & Cleanup ---
  let soloAiLockTimer = null;
  let soloRevealTimer = null;
  let revealTimer = null;
  function clearRoundTimers() {
    if (roundTimer) { clearInterval(roundTimer); roundTimer = null; }
    if (nextRoundTimeout) { clearTimeout(nextRoundTimeout); nextRoundTimeout = null; }
    if (soloAiLockTimer) { clearTimeout(soloAiLockTimer); soloAiLockTimer = null; }
    if (soloRevealTimer) { clearTimeout(soloRevealTimer); soloRevealTimer = null; }
    if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
  }

  function clearPeerWaitTimer() {
    if (peerWaitTimer) { clearInterval(peerWaitTimer); peerWaitTimer = null; }
    peerWaitLeft = 0;
  }

  function teardownSession() {
    disarmDangerBtns();
    clearRoundTimers();
    clearPeerWaitTimer();
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    pvpConnected = false;
    isSpectator = false;
    spectatorCount = 0;
    signalingAlive = false;
    disconnectKind = null;
    myReadyNext = false;
    oppReadyNext = false;
    myRematchReady = false;
    oppRematchReady = false;
    forfeitPending = false;
    hostForfeitedAt = 0;
    el('disconnectBanner').hidden = true;
    el('createdRoomBox').hidden = true;
    el('createRoomBtn').disabled = false;
    el('joinRoomBtn').disabled = false;
    el('agreeAcceptBtn').disabled = false;
    el('rematchNotice').hidden = true;
    el('tamperEndBtn').hidden = true;
    sessionMode = 'lobby';
    roomCode = '';
    match = null;
    roundState = null;
  }

  // --- Fair Disconnect Banner ---
  function updateDisconnectBanner() {
    const banner = el('disconnectBanner');
    const txt = el('disconnectText');
    const acts = el('disconnectActions');
    const t = T();
    if (sessionMode !== 'online' || !match || match.status !== 'playing' || !disconnectKind) {
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    banner.className = 'disconnect-banner' + (disconnectKind === 'self' ? ' is-self-offline' : '');
    if (disconnectKind === 'self') {
      txt.textContent = t.selfOfflineNotice;
      acts.hidden = true;
    } else if (disconnectKind === 'spectator_lost') {
      txt.textContent = t.spectatorDisconnectedNotice;
      acts.hidden = true;
    } else if (disconnectKind === 'peer_wait') {
      txt.textContent = t.peerWaitingNotice.replace('{sec}', String(peerWaitLeft));
      acts.hidden = true;
    } else if (disconnectKind === 'peer_timeout') {
      txt.textContent = t.peerTimeoutNotice
        .replace('{h}', String(match.hostWins))
        .replace('{g}', String(match.guestWins));
      acts.hidden = false;
    }
  }

  function evaluateDisconnectState() {
    if (sessionMode !== 'online' || !match || match.status !== 'playing') return;
    if (isSpectator) {
      clearPeerWaitTimer();
      disconnectKind = pvpConnected ? null : 'spectator_lost';
      updateDisconnectBanner();
      updateScoreboard();
      return;
    }
    const selfOffline = !navigator.onLine || (pvpSession && !pvpSession.isSignalingOpen());
    if (selfOffline) {
      clearPeerWaitTimer();
      disconnectKind = 'self';
      clearRoundTimers();
      updateDisconnectBanner();
      updateScoreboard();
      return;
    }
    if (!pvpConnected) {
      if (disconnectKind !== 'peer_wait' && disconnectKind !== 'peer_timeout') {
        startPeerWaitCountdown();
      }
    }
  }

  function startPeerWaitCountdown() {
    clearPeerWaitTimer();
    clearRoundTimers();
    disconnectKind = 'peer_wait';
    peerWaitLeft = 30;
    updateDisconnectBanner();
    updateScoreboard();
    peerWaitTimer = setInterval(() => {
      if (!navigator.onLine || (pvpSession && !pvpSession.isSignalingOpen())) {
        evaluateDisconnectState();
        return;
      }
      peerWaitLeft--;
      if (peerWaitLeft <= 0) {
        clearPeerWaitTimer();
        disconnectKind = 'peer_timeout';
      }
      updateDisconnectBanner();
    }, 1000);
  }

  window.addEventListener('offline', () => {
    if (sessionMode === 'online' && match && match.status === 'playing') {
      evaluateDisconnectState();
    }
  });
  window.addEventListener('online', () => {
    if (sessionMode === 'online' && match && match.status === 'playing') {
      if (pvpConnected) {
        disconnectKind = null;
        clearPeerWaitTimer();
        updateDisconnectBanner();
        updateScoreboard();
      } else {
        evaluateDisconnectState();
      }
    }
  });

  // --- Arena Rendering ---
  function updateScoreboard() {
    if (!match) return;
    const t = T();
    const hName = displayHostName();
    const gName = displayGuestName();
    el('scoreHostName').textContent = hName;
    el('scoreGuestName').textContent = gName;
    if (match.contract.mode === 'match') {
      el('scoreHostNum').textContent = `${match.hostWins}/${match.contract.hostTarget}`;
      el('scoreGuestNum').textContent = `${match.guestWins}/${match.contract.guestTarget}`;
      el('scoreTargetText').textContent = match.contract.hostTarget === match.contract.guestTarget
        ? t.firstToN.replaceAll('{n}', String(match.contract.hostTarget))
        : t.handicapTag;
    } else {
      el('scoreHostNum').textContent = String(match.hostWins);
      el('scoreGuestNum').textContent = String(match.guestWins);
      el('scoreTargetText').textContent = t.fmtCasualShort;
    }

    const conn = el('connBadge');
    if (sessionMode === 'online') {
      conn.hidden = false;
      conn.className = 'conn-badge' + (pvpConnected ? '' : ' is-warn');
      conn.textContent = pvpConnected ? t.connOnline : t.connReconnecting;
    } else {
      conn.hidden = true;
    }

    const cDet = el('arenaContractDetails');
    if (E.requiresAgreement(match.contract)) {
      cDet.hidden = false;
      const rows = formatContractSummaryRows(match.contract, hName, gName);
      el('arenaContractBody').innerHTML = rows.map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`).join('');
    } else {
      cDet.hidden = true;
    }

    el('forfeitBtn').hidden = isSpectator || match.contract.mode !== 'match' || match.status !== 'playing';
    el('copySpectateBtn').hidden = sessionMode !== 'online' || !roomCode;
    if (sessionMode === 'online') {
      const badge = el('modeBadge');
      let txt = t.badgeOnline.replace('{code}', roomCode);
      if (isSpectator) txt += ' · ' + t.badgeSpectator;
      else if (spectatorCount > 0) txt += ' · ' + t.spectatorCount.replaceAll('{n}', String(spectatorCount));
      badge.textContent = txt;
    }
    renderRoundHistory();
  }

  function escapeHtml(s) {
    return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }

  function renderRoundHistory() {
    const box = el('roundHistory');
    if (!match || match.history.length === 0) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML = '';
    const recent = match.history.slice(-12);
    for (const h of recent) {
      const chip = document.createElement('span');
      const isWin = (myRole === 'host' && h.outcome === 'host') || (myRole === 'guest' && h.outcome === 'guest');
      const isLose = (myRole === 'host' && h.outcome === 'guest') || (myRole === 'guest' && h.outcome === 'host');
      chip.className = 'hist-chip' + (isWin ? ' is-win' : (isLose ? ' is-lose' : ''));
      const leftM = myRole === 'host' ? h.hostMove : h.guestMove;
      const rightM = myRole === 'host' ? h.guestMove : h.hostMove;
      chip.append(
        document.createTextNode(`#${h.round} `),
        createMoveSvg(leftM, true),
        document.createTextNode('×'),
        createMoveSvg(rightM, true)
      );
      box.appendChild(chip);
    }
    box.scrollLeft = box.scrollWidth;
  }

  function startNewRound() {
    disarmDangerBtns();
    clearRoundTimers();
    if (!match || match.status !== 'playing') return;
    myReadyNext = false;
    oppReadyNext = false;
    localTurn = 'host';
    localHostPick = null;
    roundState = {
      round: match.round,
      myDraft: null,
      myMove: null,
      myNonce: null,
      myCommit: null,
      myAuto: false,
      myLocked: false,
      oppCommit: null,
      oppMove: null,
      oppNonce: null,
      oppAuto: false,
      pendingReveal: null,
      revealedSent: false,
      settled: false,
      tamperError: false,
      revealTimeout: false
    };
    el('casualNextBar').hidden = true;
    el('localPassOverlay').hidden = true;
    el('verifyBadge').hidden = true;
    el('verifyDetail').hidden = true;
    el('tamperEndBtn').hidden = true;
    el('timerPill').hidden = true;
    el('movePicker').hidden = isSpectator;
    if (!isSpectator && autoRotate) {
      shuffleMoves(match.round > 1);
    }
    updateScoreboard();
    renderStage();
    // In Solo Practice with a move timer, AI locks after a short beat so the player experiences the "opponent locked -> your countdown starts" flow.
    if (sessionMode === 'solo' && (match.contract.timeLimit || 0) > 0) {
      const targetRound = roundState.round;
      soloAiLockTimer = setTimeout(() => {
        soloAiLockTimer = null;
        if (!roundState || roundState.round !== targetRound || roundState.settled || roundState.oppCommit) return;
        const aiMove = E.randomMove();
        const aiNonce = E.generateNonce();
        roundState._soloAiMove = aiMove;
        roundState._soloAiNonce = aiNonce;
        roundState.oppCommit = E.computeCommit('solo', targetRound, 'guest', aiMove, aiNonce, match.matchId);
        renderStage();
        if (!roundState.myLocked) startCountdownAfterLock('self');
      }, 1100);
    }
  }

  function startCountdownAfterLock(waitingSide) {
    if (roundTimer) { clearInterval(roundTimer); roundTimer = null; }
    const limit = match?.contract?.timeLimit || 0;
    const pill = el('timerPill');
    if (!limit || !match || match.status !== 'playing' || !roundState || roundState.settled || sessionMode === 'local') {
      pill.hidden = true;
      return;
    }
    if (roundState.myLocked && roundState.oppCommit) {
      pill.hidden = true;
      return;
    }
    roundSecondsLeft = limit;
    pill.hidden = false;
    pill.className = 'timer-pill';
    pill.replaceChildren(createUiSvg('clock'), document.createTextNode(`${roundSecondsLeft}s`));
    roundTimer = setInterval(() => {
      if (!roundState || roundState.settled || disconnectKind) return;
      if (roundState.myLocked && roundState.oppCommit) {
        clearInterval(roundTimer);
        roundTimer = null;
        pill.hidden = true;
        return;
      }
      roundSecondsLeft--;
      pill.replaceChildren(createUiSvg('clock'), document.createTextNode(`${Math.max(0, roundSecondsLeft)}s`));
      pill.className = 'timer-pill' + (roundSecondsLeft <= 5 ? ' is-urgent' : '');
      if (roundSecondsLeft <= 0) {
        clearInterval(roundTimer);
        roundTimer = null;
        if (waitingSide === 'self' && !roundState.myLocked) {
          lockMyMove(E.randomMove(), true);
        }
      }
    }, 1000);
  }

  function renderStage() {
    if (!match || !roundState) return;
    const t = T();
    const hName = displayHostName();
    const gName = displayGuestName();
    const isLocal = sessionMode === 'local';
    const selfName = isSpectator ? hName : (isLocal ? (localTurn === 'host' ? hName : gName) : (myRole === 'host' ? hName : gName));
    const oppName = isSpectator ? gName : (isLocal ? (localTurn === 'host' ? gName : hName) : (myRole === 'host' ? gName : hName));

    el('selfSlotName').textContent = selfName;
    el('oppSlotName').textContent = oppName;
    el('roundBadge').textContent = t.roundLabel.replaceAll('{n}', String(roundState.round));

    const selfHand = el('selfHand');
    const oppHand = el('oppHand');
    const banner = el('roundBanner');

    selfHand.className = 'hand-orb';
    oppHand.className = 'hand-orb';
    banner.className = 'round-banner';

    if (roundState.settled) {
      const myM = isLocal ? roundState.myMove : roundState.myMove;
      const oppM = roundState.oppMove;
      setOrbIcon(selfHand, myM || 'unknown');
      setOrbIcon(oppHand, oppM || 'unknown');
      el('selfSlotStatus').textContent = moveLabel(myM) + (roundState.myAuto ? ' · auto' : '');
      el('oppSlotStatus').textContent = moveLabel(oppM) + (roundState.oppAuto ? ' · auto' : '');

      const last = match.history[match.history.length - 1];
      if (last) {
        if (last.outcome === 'draw') {
          banner.className = 'round-banner is-draw';
          banner.textContent = t.tieReplayBanner;
        } else if (isLocal || isSpectator) {
          const wName = last.outcome === 'host' ? hName : gName;
          banner.className = 'round-banner is-win';
          banner.textContent = (last.wasSameMove ? t.tieHandicapWin : t.roundWinnerBanner).replace('{name}', wName);
          if (last.outcome === 'host') { selfHand.classList.add('is-win'); oppHand.classList.add('is-lose'); }
          else { oppHand.classList.add('is-win'); selfHand.classList.add('is-lose'); }
        } else {
          const iWon = last.outcome === myRole;
          banner.className = 'round-banner ' + (iWon ? 'is-win' : 'is-lose');
          if (last.wasSameMove) {
            const wName = last.outcome === 'host' ? hName : gName;
            banner.textContent = t.tieHandicapWin.replace('{name}', wName);
          } else {
            banner.textContent = iWon ? t.youWinRound : t.youLoseRound;
          }
          selfHand.classList.add(iWon ? 'is-win' : 'is-lose');
          oppHand.classList.add(iWon ? 'is-lose' : 'is-win');
        }
      }
      el('movePicker').hidden = true;
    } else if (roundState.tamperError || roundState.revealTimeout) {
      const errTxt = roundState.revealTimeout ? t.revealTimeoutErr : t.tamperDetected;
      banner.className = 'round-banner is-lose';
      banner.textContent = errTxt;
      el('verifyBadge').hidden = false;
      el('verifyBadge').className = 'verify-badge is-tamper';
      el('verifyBadge').textContent = '! ' + errTxt;
      el('tamperEndBtn').hidden = isSpectator;
      el('movePicker').hidden = true;
    } else {
      // Picking / Locking phase
      if (roundState.myLocked) {
        setOrbIcon(selfHand, 'locked');
        selfHand.classList.add('is-locked');
        el('selfSlotStatus').textContent = t.statusLocked + (roundState.myAuto ? ' (auto)' : '');
      } else if (roundState.myDraft) {
        // Anti-peek: do not expose the drafted move icon in the large stage orb
        setOrbIcon(selfHand, 'pending');
        selfHand.classList.add('is-pending');
        el('selfSlotStatus').textContent = t.statusPickedNotLocked;
      } else {
        setOrbIcon(selfHand, 'unknown');
        el('selfSlotStatus').textContent = t.statusChooseMove;
      }

      if (roundState.oppCommit) {
        setOrbIcon(oppHand, 'locked');
        oppHand.classList.add('is-locked');
        el('oppSlotStatus').textContent = t.statusOppLocked;
      } else {
        setOrbIcon(oppHand, 'thinking');
        el('oppSlotStatus').textContent = isLocal ? t.statusWaitingTurn : t.statusThinking;
      }
      banner.textContent = isSpectator ? t.spectatorWatching : (roundState.myLocked ? t.waitingOppLock : 'VS');
      el('movePicker').hidden = isSpectator;
    }

    // Single-source-of-truth button enablement + double-tap lock hint
    const blocked = roundState.myLocked || roundState.settled || roundState.tamperError || roundState.revealTimeout || Boolean(disconnectKind) || forfeitPending;
    for (const btn of document.querySelectorAll('.move-btn')) {
      const m = btn.dataset.move;
      const isSelected = !roundState.myLocked && roundState.myDraft === m;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.disabled = blocked;
      let sub = btn.querySelector('.move-sub');
      if (isSelected && !blocked) {
        if (!sub) { sub = document.createElement('span'); sub.className = 'move-sub'; btn.appendChild(sub); }
        sub.textContent = t.tapAgainLock;
      } else if (sub) {
        sub.remove();
      }
    }
    el('lockMoveBtn').disabled = blocked || !roundState.myDraft;
    if (el('rotateMovesBtn')) el('rotateMovesBtn').disabled = blocked;
    el('forfeitBtn').disabled = forfeitPending;
  }

  // --- Commit-Reveal Core ---
  function lockMyMove(move, isAuto = false) {
    if (!match || !roundState || roundState.myLocked || roundState.settled) return;
    if (!E.isValidMove(move)) return;

    if (sessionMode === 'local') {
      handleLocalLock(move);
      return;
    }

    const nonce = E.generateNonce();
    const commit = E.computeCommit(roomCode || 'solo', roundState.round, myRole, move, nonce, match.matchId);
    roundState.myMove = move;
    roundState.myNonce = nonce;
    roundState.myCommit = commit;
    roundState.myAuto = Boolean(isAuto);
    roundState.myLocked = true;
    playFeedback('lock');
    renderStage();

    if (sessionMode === 'solo') {
      if (soloAiLockTimer) { clearTimeout(soloAiLockTimer); soloAiLockTimer = null; }
      const aiMove = roundState._soloAiMove || E.randomMove();
      const aiNonce = roundState._soloAiNonce || E.generateNonce();
      if (!roundState.oppCommit) {
        roundState.oppCommit = E.computeCommit('solo', roundState.round, 'guest', aiMove, aiNonce, match.matchId);
        renderStage();
      }
      soloRevealTimer = setTimeout(() => {
        soloRevealTimer = null;
        if (!roundState || roundState.settled) return;
        roundState.oppMove = aiMove;
        roundState.oppNonce = aiNonce;
        roundState.oppAuto = false;
        trySettleRound();
      }, 240);
      return;
    }

    if (sessionMode === 'online' && pvpSession) {
      pvpSession.send({ type: 'commit', round: roundState.round, commit, auto: roundState.myAuto });
      if (!roundState.oppCommit) startCountdownAfterLock('opp');
      broadcastSpectators();
      maybeSendReveal();
    }
  }

  function startRevealTimeout() {
    if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
    if (sessionMode !== 'online' || !roundState || roundState.settled) return;
    const expectedRound = roundState.round;
    revealTimer = setTimeout(() => {
      revealTimer = null;
      if (!roundState || roundState.round !== expectedRound || roundState.settled || disconnectKind) return;
      roundState.revealTimeout = true;
      renderStage();
    }, 10000);
  }

  function maybeSendReveal() {
    if (sessionMode !== 'online' || !pvpSession || !roundState) return;
    if (roundState.myLocked && roundState.oppCommit && !roundState.revealedSent) {
      roundState.revealedSent = true;
      pvpSession.send({
        type: 'reveal',
        round: roundState.round,
        move: roundState.myMove,
        nonce: roundState.myNonce,
        auto: roundState.myAuto
      });
      if (!roundState.oppMove) startRevealTimeout();
      trySettleRound();
    }
  }

  function handleLocalLock(move) {
    const t = T();
    if (localTurn === 'host') {
      const nonce = E.generateNonce();
      localHostPick = {
        move,
        nonce,
        commit: E.computeCommit('local', roundState.round, 'host', move, nonce, match.matchId)
      };
      localTurn = 'guest';
      roundState.myDraft = null;
      el('localPassText').textContent = t.localPassPrompt.replace('{name}', displayGuestName());
      el('localPassOverlay').hidden = false;
      el('movePicker').hidden = true;
      return;
    }
    // Guest locks -> settle immediately with full SHA-256 verify
    const gNonce = E.generateNonce();
    const gCommit = E.computeCommit('local', roundState.round, 'guest', move, gNonce, match.matchId);
    roundState.myMove = localHostPick.move;
    roundState.myNonce = localHostPick.nonce;
    roundState.myCommit = localHostPick.commit;
    roundState.myLocked = true;
    roundState.oppMove = move;
    roundState.oppNonce = gNonce;
    roundState.oppCommit = gCommit;
    localTurn = 'host';
    trySettleRound();
  }

  function trySettleRound() {
    if (!match || !roundState || roundState.settled) return;
    if (!roundState.myLocked || !roundState.oppCommit || !roundState.oppMove || !roundState.oppNonce) return;

    clearRoundTimers();
    el('timerPill').hidden = true;

    const oppRole = sessionMode === 'local' ? 'guest' : (myRole === 'host' ? 'guest' : 'host');
    const codeKey = sessionMode === 'online' ? roomCode : sessionMode;
    const verified = E.verifyReveal(roundState.oppCommit, codeKey, roundState.round, oppRole, roundState.oppMove, roundState.oppNonce, match.matchId);
    if (!verified) {
      roundState.tamperError = true;
      renderStage();
      return;
    }

    roundState.settled = true;
    const isHostPerspective = sessionMode === 'local' || myRole === 'host';
    const hostMove = isHostPerspective ? roundState.myMove : roundState.oppMove;
    const guestMove = isHostPerspective ? roundState.oppMove : roundState.myMove;
    const hostAuto = isHostPerspective ? roundState.myAuto : roundState.oppAuto;
    const guestAuto = isHostPerspective ? roundState.oppAuto : roundState.myAuto;
    const hostCommit = isHostPerspective ? roundState.myCommit : roundState.oppCommit;
    const guestCommit = isHostPerspective ? roundState.oppCommit : roundState.myCommit;

    const entry = E.applyRoundResult(match, {
      hostMove, guestMove, hostAuto, guestAuto, verified: true, hostCommit, guestCommit
    });

    if (entry) {
      if (entry.outcome === 'draw') playFeedback('tie');
      else if (sessionMode === 'local' || entry.outcome === myRole) playFeedback('win');
      else playFeedback('lose');
    }

    updateScoreboard();
    renderStage();
    broadcastSpectators();

    const vb = el('verifyBadge');
    vb.hidden = false;
    vb.className = 'verify-badge';
    vb.textContent = '✓ ' + T().verifiedFair;
    el('verifyDetail').textContent =
      `SHA-256 ✓ | ${displayHostName()}: ${hostCommit.slice(0, 10)}… | ${displayGuestName()}: ${guestCommit.slice(0, 10)}…`;

    if (match.status === 'finished') {
      nextRoundTimeout = setTimeout(() => {
        nextRoundTimeout = null;
        showProofView();
      }, 1400);
      return;
    }

    if (entry && entry.outcome === 'draw') {
      // User spec: show "平手！再出一次" for 1 second, then auto-clear
      nextRoundTimeout = setTimeout(() => {
        nextRoundTimeout = null;
        startNewRound();
      }, 1000);
      return;
    }

    if (match.contract.mode === 'casual') {
      el('casualNextBar').hidden = false;
      el('casualNextPrompt').textContent = T().casualNextPrompt;
      el('nextRoundBtn').disabled = false;
    } else {
      nextRoundTimeout = setTimeout(() => {
        nextRoundTimeout = null;
        startNewRound();
      }, 1350);
    }
  }

  // --- Proof / Settlement Card & PNG Export ---
  function computeProofFlavor(m) {
    if (!m || !m.winner || m.finishReason !== 'target_reached') return '';
    const t = T();
    const wWins = m.winner === 'host' ? m.hostWins : m.guestWins;
    const lWins = m.winner === 'host' ? m.guestWins : m.hostWins;
    const wTarget = m.winner === 'host' ? m.contract.hostTarget : m.contract.guestTarget;
    const lTarget = m.winner === 'host' ? m.contract.guestTarget : m.contract.hostTarget;
    const againstDrawHandicap = (m.winner === 'host' && m.contract.drawRule === 'guest') || (m.winner === 'guest' && m.contract.drawRule === 'host');
    if (wTarget > lTarget || againstDrawHandicap) return t.flavorHandicapWin;
    if (m.draws >= 3) return t.flavorManyTies.replaceAll('{n}', String(m.draws));
    if (wWins >= 2 && lWins === 0) return t.flavorCleanSweep.replace('{w}', String(wWins));
    return '';
  }

  function buildProofPlainText() {
    if (!match) return '';
    const t = T();
    const hName = displayHostName();
    const gName = displayGuestName();
    const lines = [];
    lines.push(`【${t.appTitle}】`);
    if (match.finishReason === 'peer_timeout') {
      lines.push(t.proofTimeoutTitle);
    } else if (match.winner) {
      const wName = match.winner === 'host' ? hName : gName;
      lines.push(t.proofWinnerTitle.replace('{name}', wName));
    }
    lines.push(`${hName} ${match.hostWins} : ${match.guestWins} ${gName}` + (match.draws > 0 ? ` (${t.drawsCount.replace('{n}', String(match.draws))})` : ''));
    const flavor = computeProofFlavor(match);
    if (flavor) lines.push(flavor);
    for (const [k, v] of formatContractSummaryRows(match.contract, hName, gName)) {
      lines.push(`${k}: ${v}`);
    }
    if (match.finishReason === 'host_forfeit') lines.push(t.reasonForfeit.replace('{name}', hName));
    else if (match.finishReason === 'guest_forfeit') lines.push(t.reasonForfeit.replace('{name}', gName));
    else if (match.finishReason === 'peer_timeout') lines.push(t.reasonPeerTimeout);
    lines.push('---');
    for (const h of match.history) {
      const resTxt = h.outcome === 'draw' ? t.roundTieShort : (h.outcome === 'host' ? hName : gName);
      const autoTag = (h.hostAuto || h.guestAuto) ? ` [${t.autoPickTag}]` : '';
      lines.push(`#${h.round} ${moveLabel(h.hostMove)} vs ${moveLabel(h.guestMove)} → ${resTxt}${autoTag} ✓`);
    }
    lines.push(`${t.verifiedAllCount.replaceAll('{n}', String(match.history.length))} · ${new Date(match.finishedAt || Date.now()).toLocaleString()}`);
    return lines.join('\n');
  }

  function showProofView() {
    clearRoundTimers();
    clearPeerWaitTimer();
    disconnectKind = null;
    el('disconnectBanner').hidden = true;
    if (!match) return;
    const t = T();
    const hName = displayHostName();
    const gName = displayGuestName();

    const badge = el('proofBadge');
    const isAnomaly = match.finishReason === 'tamper_abort' || match.finishReason === 'reveal_timeout';
    if (match.finishReason === 'peer_timeout') {
      badge.className = 'proof-badge is-timeout';
      badge.textContent = t.proofTimeoutBadge;
      el('proofHeadline').textContent = t.proofTimeoutTitle;
    } else if (match.finishReason === 'mutual_forfeit') {
      badge.className = 'proof-badge is-timeout';
      badge.textContent = t.proofForfeitBadge;
      el('proofHeadline').textContent = t.proofMutualForfeitTitle;
    } else if (isAnomaly) {
      badge.className = 'proof-badge is-timeout';
      badge.textContent = t.proofAnomalyBadge;
      el('proofHeadline').textContent = match.finishReason === 'reveal_timeout' ? t.revealTimeoutErr : t.tamperDetected;
    } else {
      badge.className = 'proof-badge';
      badge.textContent = match.finishReason && match.finishReason.endsWith('_forfeit') ? t.proofForfeitBadge : t.proofOfficialBadge;
      const wName = match.winner === 'host' ? hName : gName;
      el('proofHeadline').textContent = t.proofWinnerTitle.replace('{name}', wName);
    }

    el('proofScoreLine').textContent = `${hName}  ${match.hostWins} : ${match.guestWins}  ${gName}`;
    const flavor = computeProofFlavor(match);
    el('proofFlavorLine').textContent = flavor;
    el('proofFlavorLine').hidden = !flavor;
    const ts = new Date(match.finishedAt || Date.now()).toLocaleString();
    const metaParts = [ts];
    if (roomCode) metaParts.push(t.badgeOnline.replace('{code}', roomCode));
    if (match.draws > 0) metaParts.push(t.drawsCount.replaceAll('{n}', String(match.draws)));
    el('proofMetaLine').textContent = metaParts.join(' · ');

    const rows = formatContractSummaryRows(match.contract, hName, gName);
    if (match.finishReason === 'host_forfeit') rows.push([t.resultNoteLabel, t.reasonForfeit.replace('{name}', hName)]);
    else if (match.finishReason === 'guest_forfeit') rows.push([t.resultNoteLabel, t.reasonForfeit.replace('{name}', gName)]);
    else if (match.finishReason === 'mutual_forfeit') rows.push([t.resultNoteLabel, t.proofMutualForfeitTitle]);
    else if (match.finishReason === 'peer_timeout') rows.push([t.resultNoteLabel, t.reasonPeerTimeout]);
    else if (match.finishReason === 'reveal_timeout') rows.push([t.resultNoteLabel, t.revealTimeoutErr]);
    else if (match.finishReason === 'tamper_abort') rows.push([t.resultNoteLabel, t.tamperDetected]);
    renderTermsList(el('proofTermsList'), rows);

    const rBox = el('proofRoundsBox');
    rBox.innerHTML = '';
    for (const h of match.history) {
      const row = document.createElement('div');
      row.className = 'proof-round-row';
      const resTxt = h.outcome === 'draw' ? t.roundTieShort : (h.outcome === 'host' ? `${hName} ✓` : `${gName} ✓`);
      const leftSpan = document.createElement('span');
      leftSpan.className = 'proof-round-moves';
      leftSpan.append(
        document.createTextNode(`#${h.round}`),
        createMoveSvg(h.hostMove, true),
        document.createTextNode('vs'),
        createMoveSvg(h.guestMove, true)
      );
      if (h.hostAuto || h.guestAuto) leftSpan.append(createUiSvg('clock'));
      const rightStrong = document.createElement('strong');
      rightStrong.textContent = resTxt;
      row.append(leftSpan, rightStrong);
      rBox.appendChild(row);
    }

    el('proofVerifyFoot').replaceChildren(
      createUiSvg('lock'),
      document.createTextNode(t.verifiedAllCount.replaceAll('{n}', String(match.history.length)))
    );
    myRematchReady = false;
    oppRematchReady = false;
    el('rematchNotice').hidden = true;
    el('rematchProofBtn').disabled = false;
    el('rematchProofBtn').hidden = isSpectator || (sessionMode === 'online' && !pvpConnected);
    showView('viewProof');
  }

  function renderProofCanvasBlob() {
    if (!match) return Promise.resolve(null);
    const t = T();
    const hName = displayHostName();
    const gName = displayGuestName();
    const rows = formatContractSummaryRows(match.contract, hName, gName);
    if (match.finishReason === 'host_forfeit') rows.push([t.resultNoteLabel, t.reasonForfeit.replace('{name}', hName)]);
    else if (match.finishReason === 'guest_forfeit') rows.push([t.resultNoteLabel, t.reasonForfeit.replace('{name}', gName)]);
    else if (match.finishReason === 'mutual_forfeit') rows.push([t.resultNoteLabel, t.proofMutualForfeitTitle]);
    else if (match.finishReason === 'peer_timeout') rows.push([t.resultNoteLabel, t.reasonPeerTimeout]);
    else if (match.finishReason === 'reveal_timeout') rows.push([t.resultNoteLabel, t.revealTimeoutErr]);
    else if (match.finishReason === 'tamper_abort') rows.push([t.resultNoteLabel, t.tamperDetected]);

    const MAX_PNG_ROUNDS = 24;
    const recent = match.history.slice(0, MAX_PNG_ROUNDS);
    const omittedCount = Math.max(0, match.history.length - recent.length);
    const flavor = computeProofFlavor(match);
    const hasStakesBanner = Boolean(match.contract.stakes);
    const W = 760;
    const H = 270 + (flavor ? 30 : 0) + (hasStakesBanner ? 64 : 0) + rows.length * 36 + recent.length * 30 + (omittedCount > 0 ? 30 : 0) + 128;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);

    ctx.fillStyle = '#f5f3ec';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fffef9';
    ctx.strokeStyle = '#dcd5c5';
    ctx.lineWidth = 2;
    ctx.fillRect(28, 28, W - 56, H - 56);
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // Digital red circular verification stamp in top-right corner
    ctx.save();
    ctx.translate(W - 118, 108);
    ctx.rotate(-0.24);
    ctx.strokeStyle = 'rgba(182, 46, 40, 0.78)';
    ctx.fillStyle = 'rgba(182, 46, 40, 0.06)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(182, 46, 40, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.sealMainText, 0, -9);
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.fillText('SHA-256 ✓', 0, 14);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    let y = 76;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2f5244';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.appTitle, W / 2, y);

    y += 46;
    ctx.fillStyle = '#24231f';
    ctx.font = '800 30px system-ui, -apple-system, sans-serif';
    let headline = '';
    if (match.finishReason === 'peer_timeout') headline = t.proofTimeoutTitle;
    else if (match.finishReason === 'mutual_forfeit') headline = t.proofMutualForfeitTitle;
    else if (match.finishReason === 'reveal_timeout') headline = t.revealTimeoutErr;
    else if (match.finishReason === 'tamper_abort') headline = t.tamperDetected;
    else if (match.winner) headline = t.proofWinnerTitle.replace('{name}', match.winner === 'host' ? hName : gName);
    else headline = t.proofOfficialBadge;
    ctx.fillText(headline, W / 2, y);

    y += 46;
    ctx.fillStyle = '#2f5244';
    ctx.font = '800 36px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${hName}  ${match.hostWins} : ${match.guestWins}  ${gName}`, W / 2, y);

    if (flavor) {
      y += 30;
      ctx.fillStyle = '#9a5b13';
      ctx.font = '700 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(flavor, W / 2, y);
    }

    if (hasStakesBanner) {
      y += 18;
      ctx.fillStyle = '#eef5f1';
      ctx.strokeStyle = '#c3dfd0';
      ctx.lineWidth = 1.5;
      ctx.fillRect(56, y, W - 112, 46);
      ctx.strokeRect(56, y, W - 112, 46);
      ctx.fillStyle = '#1f4536';
      ctx.font = '700 21px system-ui, -apple-system, sans-serif';
      const sTxt = match.contract.stakes.length > 32 ? match.contract.stakes.slice(0, 31) + '…' : match.contract.stakes;
      const tw = ctx.measureText(sTxt).width;
      drawUiCanvasIcon(ctx, 'scale', W / 2 - tw / 2 - 16, y + 23, 20, '#1f4536');
      ctx.fillText(sTxt, W / 2 + 8, y + 30);
      y += 46;
    }

    y += 32;
    ctx.fillStyle = '#6c665c';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${new Date(match.finishedAt || Date.now()).toLocaleString()}${roomCode ? ' · #' + roomCode : ''}`, W / 2, y);

    y += 32;
    ctx.strokeStyle = '#dcd5c5';
    ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();

    y += 30;
    for (const [k, v] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6c665c';
      ctx.font = '500 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(k, 56, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#24231f';
      ctx.font = '600 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(v.length > 36 ? v.slice(0, 35) + '…' : v, W - 56, y);
      y += 36;
    }

    if (recent.length > 0) {
      y += 8;
      ctx.strokeStyle = '#dcd5c5';
      ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();
      y += 28;
      for (const h of recent) {
        const resTxt = h.outcome === 'draw' ? t.roundTieShort : (h.outcome === 'host' ? hName : gName);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#24231f';
        ctx.font = '500 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(`#${h.round}`, 56, y);
        drawMoveCanvasIcon(ctx, h.hostMove, 112, y - 6, 20, '#24231f');
        ctx.fillStyle = '#6c665c';
        ctx.fillText('vs', 132, y);
        drawMoveCanvasIcon(ctx, h.guestMove, 168, y - 6, 20, '#24231f');
        if (h.hostAuto || h.guestAuto) {
          drawUiCanvasIcon(ctx, 'clock', 194, y - 6, 16, '#9a5b13');
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = '#23684a';
        ctx.font = '600 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${resTxt}  ✓`, W - 56, y);
        y += 30;
      }
      if (omittedCount > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#6c665c';
        ctx.font = '500 16px system-ui, -apple-system, sans-serif';
        ctx.fillText(`… (+${omittedCount})`, W / 2, y);
      }
    }

    // Mini QR code in bottom-right corner so bystanders can scan & start their own match
    if (typeof QrEncode === 'function') {
      const grid = QrEncode(PUBLIC_URL, 'raw', { border: 1, scale: 1 });
      const qrPx = 74;
      const cell = qrPx / grid.length;
      const qx = W - 52 - qrPx;
      const qy = H - 44 - qrPx;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qx - 4, qy - 4, qrPx + 8, qrPx + 8);
      ctx.fillStyle = '#1f2b26';
      grid.forEach((row, ry) => row.forEach((bit, rx) => {
        if (bit) ctx.fillRect(qx + rx * cell, qy + ry * cell, Math.ceil(cell), Math.ceil(cell));
      }));
    }

    ctx.textAlign = 'left';
    drawUiCanvasIcon(ctx, 'lock', 64, H - 78, 17, '#23684a');
    ctx.fillStyle = '#23684a';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.verifiedAllCount.replaceAll('{n}', String(match.history.length)), 78, H - 72);
    ctx.fillStyle = '#6c665c';
    ctx.font = '500 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('peterkuo.github.io/rock-paper-scissors/', 56, H - 48);

    return new Promise(resolve => canvas.toBlob(blob => resolve(blob || null), 'image/png'));
  }

  async function downloadProofPng() {
    const blob = await renderProofCanvasBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = `rps-proof-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(T().downloadedProof, el('downloadProofBtn'));
  }

  // --- Online P2P Message Protocol ---
  function buildSpectatorPayload() {
    return {
      type: 'spectator_sync',
      contract: match ? match.contract : pendingContract,
      names: match ? { hostName: match.hostName, guestName: match.guestName } : pendingNames,
      match,
      round: roundState ? {
        round: roundState.round,
        hostLocked: roundState.myLocked,
        guestLocked: Boolean(roundState.oppCommit),
        hostCommit: roundState.myCommit || null,
        guestCommit: roundState.oppCommit || null,
        hostAuto: roundState.myAuto,
        guestAuto: roundState.oppAuto,
        settled: roundState.settled,
        // Never leak unrevealed moves!
        hostMove: roundState.settled ? roundState.myMove : null,
        guestMove: roundState.settled ? roundState.oppMove : null
      } : null,
      spectators: spectatorCount
    };
  }

  function broadcastSpectators() {
    if (sessionMode !== 'online' || myRole !== 'host' || !pvpSession || typeof pvpSession.sendToSpectators !== 'function') return;
    pvpSession.sendToSpectators(buildSpectatorPayload());
  }

  function handleOnlineMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    const t = T();

    if (msg.type === 'spectator_sync' && myRole === 'guest') {
      isSpectator = true;
      spectatorCount = Math.max(1, Number(msg.spectators) || 1);
      pendingContract = E.normalizeContract(msg.contract);
      pendingNames = msg.names || { hostName: '', guestName: '' };
      if (!msg.match) {
        renderAgreementView(true);
        el('agreeSubtitle').textContent = t.spectatorWaitingAgree;
        el('agreeHostWaitText').textContent = t.spectatorWaitingAgree;
        showView('viewAgree');
        return;
      }
      const validSpec = E.validateSyncedMatch(msg.match, null);
      if (!validSpec) return;
      match = validSpec;
      if (match.status === 'finished') {
        showProofView();
        return;
      }
      const r = msg.round || { round: match.round };
      roundState = {
        round: r.round || match.round,
        myDraft: null,
        myMove: r.hostMove || null,
        myNonce: null,
        myCommit: r.hostCommit || null,
        myAuto: Boolean(r.hostAuto),
        myLocked: Boolean(r.hostLocked),
        oppCommit: r.guestCommit || null,
        oppMove: r.guestMove || null,
        oppNonce: null,
        oppAuto: Boolean(r.guestAuto),
        revealedSent: false,
        settled: Boolean(r.settled),
        tamperError: false
      };
      el('casualNextBar').hidden = true;
      el('localPassOverlay').hidden = true;
      el('timerPill').hidden = true;
      showView('viewArena');
      updateScoreboard();
      renderStage();
      if (roundState.settled && roundState.myCommit && roundState.oppCommit) {
        const vb = el('verifyBadge');
        vb.hidden = false;
        vb.className = 'verify-badge';
        vb.textContent = '✓ ' + t.verifiedFair;
        el('verifyDetail').textContent =
          `SHA-256 ✓ | ${displayHostName()}: ${roundState.myCommit.slice(0, 10)}… | ${displayGuestName()}: ${roundState.oppCommit.slice(0, 10)}…`;
      } else {
        el('verifyBadge').hidden = true;
        el('verifyDetail').hidden = true;
      }
      return;
    }

    if (msg.type === 'spectators' && myRole === 'guest' && !isSpectator) {
      spectatorCount = Math.max(0, Number(msg.count) || 0);
      if (match) updateScoreboard();
      return;
    }

    if (msg.type === 'hello' && myRole === 'guest') {
      pendingContract = E.normalizeContract(msg.contract);
      const savedGuest = (el('nicknameInput')?.value || '').trim().slice(0, 24);
      pendingNames = {
        hostName: typeof msg.hostName === 'string' ? msg.hostName.slice(0, 24) : '',
        guestName: savedGuest
      };
      if (msg.autoStart && !E.requiresAgreement(pendingContract)) {
        if (msg.contractFp && msg.contractFp !== E.contractFingerprint(pendingContract)) return;
        if (savedGuest && pvpSession) pvpSession.send({ type: 'guest_name', guestName: savedGuest });
        beginMatch(pendingContract, pendingNames, msg.matchId);
        return;
      }
      el('agreeAcceptBtn').disabled = false;
      el('agreeGuestNameInput').value = savedGuest;
      renderAgreementView(false);
      showView('viewAgree');
    } else if (msg.type === 'guest_name' && myRole === 'host' && match) {
      const gName = typeof msg.guestName === 'string' ? msg.guestName.trim().slice(0, 24) : '';
      if (gName) {
        pendingNames.guestName = gName;
        match.guestName = gName;
        updateScoreboard();
        renderStage();
        broadcastSpectators();
      }
    } else if (msg.type === 'agree' && myRole === 'host') {
      if (msg.contractFp && msg.contractFp !== E.contractFingerprint(pendingContract)) return;
      pendingNames.guestName = typeof msg.guestName === 'string' ? msg.guestName.slice(0, 24) : '';
      const nextMatchId = E.generateNonce().slice(0, 16);
      pvpSession.send({
        type: 'start_match',
        matchId: nextMatchId,
        contractFp: E.contractFingerprint(pendingContract),
        hostName: pendingNames.hostName,
        guestName: pendingNames.guestName,
        agreedAt: new Date().toISOString()
      });
      beginMatch(pendingContract, pendingNames, nextMatchId);
    } else if (msg.type === 'decline_agree' && myRole === 'host') {
      showToast(t.oppDeclinedAgree);
      teardownSession();
      showView('viewLobby');
    } else if (msg.type === 'start_match' && myRole === 'guest') {
      if (msg.contractFp && msg.contractFp !== E.contractFingerprint(pendingContract)) return;
      pendingNames.hostName = msg.hostName || pendingNames.hostName;
      pendingNames.guestName = msg.guestName || pendingNames.guestName;
      beginMatch(pendingContract, pendingNames, msg.matchId);
    } else if (msg.type === 'commit' && roundState && msg.round === roundState.round) {
      if (typeof msg.commit === 'string' && /^[0-9a-f]{64}$/.test(msg.commit) && !roundState.oppCommit) {
        roundState.oppCommit = msg.commit;
        roundState.oppAuto = Boolean(msg.auto);
        if (roundState.pendingReveal) {
          roundState.oppMove = roundState.pendingReveal.move;
          roundState.oppNonce = roundState.pendingReveal.nonce;
          roundState.oppAuto = Boolean(roundState.pendingReveal.auto);
          roundState.pendingReveal = null;
        }
        renderStage();
        if (!roundState.myLocked) startCountdownAfterLock('self');
        broadcastSpectators();
        maybeSendReveal();
        trySettleRound();
      }
    } else if (msg.type === 'reveal' && roundState && msg.round === roundState.round) {
      if (!roundState.oppCommit) {
        // Buffer out-of-order reveal until commit arrives
        roundState.pendingReveal = { move: msg.move, nonce: msg.nonce, auto: Boolean(msg.auto) };
        return;
      }
      roundState.oppMove = msg.move;
      roundState.oppNonce = msg.nonce;
      roundState.oppAuto = Boolean(msg.auto);
      trySettleRound();
    } else if (msg.type === 'ready_next' && match && match.contract.mode === 'casual') {
      if (!roundState || !roundState.settled || msg.round !== match.round) return;
      oppReadyNext = true;
      if (myReadyNext && oppReadyNext) startNewRound();
      else el('casualNextPrompt').textContent = t.oppReadyNext;
    } else if (msg.type === 'forfeit_req' && myRole === 'host' && match) {
      if (match.status === 'playing') {
        E.applyForfeit(match, 'guest');
        pvpSession.send({ type: 'match_end', finishReason: match.finishReason, winner: match.winner });
        broadcastSpectators();
        showProofView();
      } else if (match.finishReason === 'host_forfeit' && Date.now() - hostForfeitedAt < 2500) {
        // Simultaneous forfeit -> mutual forfeit (no split-brain)
        E.applyMutualForfeit(match);
        pvpSession.send({ type: 'match_end', finishReason: 'mutual_forfeit', winner: null });
        broadcastSpectators();
        showProofView();
      }
    } else if (msg.type === 'match_end' && myRole === 'guest' && match) {
      forfeitPending = false;
      if (msg.finishReason === 'mutual_forfeit') E.applyMutualForfeit(match);
      else if (msg.finishReason === 'host_forfeit') E.applyForfeit(match, 'host');
      else if (msg.finishReason === 'guest_forfeit') E.applyForfeit(match, 'guest');
      else if (msg.finishReason === 'reveal_timeout' || msg.finishReason === 'tamper_abort') E.applyTamperAbort(match, msg.finishReason);
      showProofView();
    } else if (msg.type === 'rematch_req' && match && match.status === 'finished') {
      oppRematchReady = true;
      if (myRematchReady && oppRematchReady) {
        const nextId = E.generateNonce().slice(0, 16);
        if (myRole === 'host' && pvpSession) pvpSession.send({ type: 'start_rematch', matchId: nextId });
        if (myRole === 'host') beginMatch(match.contract, { hostName: match.hostName, guestName: match.guestName }, nextId);
      } else {
        el('rematchNotice').hidden = false;
        el('rematchNotice').textContent = t.oppWantsRematch;
      }
    } else if (msg.type === 'start_rematch' && myRole === 'guest' && match && match.status === 'finished') {
      beginMatch(match.contract, { hostName: match.hostName, guestName: match.guestName }, msg.matchId);
    } else if (msg.type === 'sync_state' && myRole === 'guest' && msg.match) {
      const validated = E.validateSyncedMatch(msg.match, match);
      if (!validated) return;
      match = validated;
      disconnectKind = null;
      clearPeerWaitTimer();
      updateDisconnectBanner();
      if (match.status === 'finished') {
        showProofView();
      } else {
        showView('viewArena');
        if (!roundState || roundState.round !== match.round) startNewRound();
        if (msg.oppCommit && !roundState.oppCommit) {
          roundState.oppCommit = msg.oppCommit;
        }
        // Reset revealedSent on reconnect so in-flight Commit-Reveal completes cleanly
        if (roundState.myLocked && roundState.oppCommit && !roundState.settled) {
          roundState.revealedSent = false;
        }
        renderStage();
        maybeSendReveal();
      }
    }
  }

  function renderAgreementView(isHost) {
    const t = T();
    const hName = pendingNames.hostName || t.defaultHost;
    const gName = pendingNames.guestName || t.defaultGuest;
    el('agreeSubtitle').textContent = isHost ? t.agreeHostSub : t.agreeGuestSub;
    el('agreeGuestNameRow').hidden = isHost;
    el('agreeGuestNameInput').placeholder = t.defaultGuest;
    renderTermsList(el('agreeTermsList'), formatContractSummaryRows(pendingContract, hName, gName));
    el('agreeFingerprint').textContent = '#' + E.contractFingerprint(pendingContract);
    el('agreeGuestActions').hidden = isHost;
    el('agreeHostWait').hidden = !isHost;
    if (isHost) el('agreeHostWaitText').textContent = t.waitingGuestAgree;
  }

  function beginMatch(contract, names, matchId = null) {
    forfeitPending = false;
    hostForfeitedAt = 0;
    myRematchReady = false;
    oppRematchReady = false;
    match = E.createMatchState(contract, names, matchId);
    match.agreedAt = new Date().toISOString();
    showView('viewArena');
    startNewRound();
    broadcastSpectators();
  }

  function startOnlineHost(customCode) {
    if (!PVP) return;
    teardownSession();
    const code = customCode || PVP.generateRoomCode();
    sessionMode = 'online';
    myRole = 'host';
    roomCode = code;
    pendingContract = readContractFromForm();
    pendingNames = { hostName: getNickname(T().defaultHost), guestName: '' };

    el('createRoomBtn').disabled = true;
    el('createdRoomCode').textContent = code;
    el('createdRoomBox').hidden = false;
    renderQrInto(el('roomQrBox'), buildRoomInviteUrl(code, true));

    pvpSession = PVP.createRoom('rps', code, {
      onSignalingChange(alive) {
        signalingAlive = alive;
        if (match && match.status === 'playing' && (!alive || !pvpConnected)) evaluateDisconnectState();
      },
      onHeartbeatStale() {
        if (match && match.status === 'playing' && !disconnectKind) evaluateDisconnectState();
      },
      onHeartbeatOk() {
        if (disconnectKind === 'peer_wait' || disconnectKind === 'peer_timeout') {
          disconnectKind = null;
          clearPeerWaitTimer();
          updateDisconnectBanner();
        }
      },
      onStatus(st, detail) {
        const t = T();
        const note = el('lobbyStatus');
        note.className = 'status-note';
        if (st === 'signaling') note.textContent = t.statusSignaling;
        else if (st === 'waiting') note.textContent = t.statusWaitingJoin.replace('{code}', code);
        else if (st === 'connecting') note.textContent = t.statusConnecting;
        else if (st === 'connected') {
          pvpConnected = true;
          disconnectKind = null;
          clearPeerWaitTimer();
          updateDisconnectBanner();
          if (match) {
            // Reconnected mid-match! Sync authoritative match state + our commit if locked
            pvpSession.send({
              type: 'sync_state',
              match,
              oppCommit: roundState && roundState.myLocked ? roundState.myCommit : null
            });
            if (roundState && roundState.myLocked && roundState.oppCommit && !roundState.settled) {
              roundState.revealedSent = false;
              maybeSendReveal();
            }
            updateScoreboard();
            renderStage();
          } else if (!E.requiresAgreement(pendingContract)) {
            const nextMatchId = E.generateNonce().slice(0, 16);
            pvpSession.send({
              type: 'hello',
              contract: pendingContract,
              hostName: pendingNames.hostName,
              autoStart: true,
              matchId: nextMatchId,
              contractFp: E.contractFingerprint(pendingContract)
            });
            beginMatch(pendingContract, pendingNames, nextMatchId);
          } else {
            pvpSession.send({ type: 'hello', contract: pendingContract, hostName: pendingNames.hostName });
            renderAgreementView(true);
            showView('viewAgree');
          }
        } else if (st === 'disconnected') {
          pvpConnected = false;
          if (match && match.status === 'playing') {
            evaluateDisconnectState();
          } else if (!el('viewAgree').hidden) {
            showToast(t.statusDisconnected);
            teardownSession();
            showView('viewLobby');
          } else {
            note.textContent = t.statusDisconnected;
          }
        } else if (st === 'error') {
          if (detail === 'roomTaken') {
            startOnlineHost(PVP.generateRoomCode());
          } else {
            note.className = 'status-note is-error';
            note.textContent = detail === 'unsupported' ? t.errUnsupported : t.errNetwork;
            el('createRoomBtn').disabled = false;
          }
        }
      },
      onMessage: handleOnlineMessage,
      onSpectator(ev, count, sendOne) {
        spectatorCount = count;
        if (ev === 'joined' && typeof sendOne === 'function') {
          sendOne(buildSpectatorPayload());
        }
        if (pvpConnected && pvpSession) {
          pvpSession.send({ type: 'spectators', count });
        }
        broadcastSpectators();
        if (match) updateScoreboard();
      }
    });
  }

  function startOnlineGuest(rawCode) {
    if (!PVP) return;
    const code = PVP.sanitizeRoomCode(rawCode);
    const note = el('joinStatus');
    if (code.length < 4) {
      note.className = 'status-note is-error';
      note.textContent = T().errInvalidCode;
      return;
    }
    teardownSession();
    sessionMode = 'online';
    myRole = 'guest';
    roomCode = code;
    el('joinRoomBtn').disabled = true;
    note.className = 'status-note';

    pvpSession = PVP.joinRoom('rps', code, {
      onSignalingChange(alive) {
        signalingAlive = alive;
        if (match && match.status === 'playing' && (!alive || !pvpConnected)) evaluateDisconnectState();
      },
      onHeartbeatStale() {
        if (match && match.status === 'playing' && !disconnectKind) evaluateDisconnectState();
      },
      onHeartbeatOk() {
        if (disconnectKind === 'peer_wait' || disconnectKind === 'peer_timeout') {
          disconnectKind = null;
          clearPeerWaitTimer();
          updateDisconnectBanner();
        }
      },
      onStatus(st, detail) {
        const t = T();
        if (st === 'signaling') note.textContent = t.statusSignaling;
        else if (st === 'connecting') note.textContent = t.statusConnecting;
        else if (st === 'connected') {
          pvpConnected = true;
          disconnectKind = null;
          clearPeerWaitTimer();
          updateDisconnectBanner();
          note.textContent = t.statusConnected;
          if (match) updateScoreboard();
        } else if (st === 'disconnected') {
          pvpConnected = false;
          if (match && match.status === 'playing') {
            evaluateDisconnectState();
          } else if (!el('viewAgree').hidden) {
            showToast(t.statusDisconnected);
            teardownSession();
            showView('viewLobby');
          } else {
            note.textContent = t.statusDisconnected;
            el('joinRoomBtn').disabled = false;
          }
        } else if (st === 'error') {
          teardownSession();
          note.className = 'status-note is-error';
          note.textContent = detail === 'roomNotFound' ? t.errRoomNotFound : (detail === 'unsupported' ? t.errUnsupported : t.errNetwork);
        }
      },
      onMessage: handleOnlineMessage,
      onSpectator(ev, count, sendOne) {
        spectatorCount = count;
        if (ev === 'joined' && typeof sendOne === 'function') {
          sendOne(buildSpectatorPayload());
        }
        if (pvpConnected && pvpSession) {
          pvpSession.send({ type: 'spectators', count });
        }
        broadcastSpectators();
        if (match) updateScoreboard();
      }
    });
  }

  // --- Wire UI Events ---
  el('tabCreate').onclick = () => setLobbyTab('create');
  el('tabJoin').onclick = () => setLobbyTab('join');
  el('tabLocal').onclick = () => setLobbyTab('local');
  el('tabSolo').onclick = () => setLobbyTab('solo');
  el('presetQuickBtn').onclick = () => setFormalMode(false);
  el('presetFormalBtn').onclick = () => setFormalMode(true);

  el('nicknameInput').oninput = () => {
    savePrefs({ nickname: el('nicknameInput').value.trim().slice(0, 24) });
  };
  el('formatSelect').onchange = () => syncFormVisibility(true);
  el('customTargetInput').oninput = () => syncFormVisibility(true);
  el('timeLimitSelect').onchange = () => syncFormVisibility(false);

  for (const chip of document.querySelectorAll('[data-stake-key]')) {
    chip.onclick = () => {
      el('stakesInput').value = T()[chip.dataset.stakeKey] || chip.textContent;
    };
  }

  el('createRoomBtn').onclick = () => startOnlineHost();
  el('cancelRoomBtn').onclick = () => { teardownSession(); el('lobbyStatus').textContent = ''; };
  el('copyInviteBtn').onclick = () => {
    if (!roomCode) return;
    copyText(buildInviteShareMessage(roomCode), T().copiedInvite.replace('{code}', roomCode), el('copyInviteBtn'));
  };
  el('joinRoomBtn').onclick = () => startOnlineGuest(el('joinCodeInput').value);
  el('joinCodeInput').addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      startOnlineGuest(el('joinCodeInput').value);
    }
  });

  el('startLocalBtn').onclick = () => {
    teardownSession();
    sessionMode = 'local';
    myRole = 'host';
    const c = readContractFromForm();
    const hName = getNickname(T().defaultPlayer1);
    const gName = (el('localGuestName').value || '').trim().slice(0, 24) || T().defaultPlayer2;
    beginMatch(c, { hostName: hName, guestName: gName });
  };

  el('startSoloBtn').onclick = () => {
    teardownSession();
    sessionMode = 'solo';
    myRole = 'host';
    const c = readContractFromForm();
    const hName = getNickname(T().defaultYou);
    beginMatch(c, { hostName: hName, guestName: T().defaultAi });
  };

  el('agreeGuestNameInput').oninput = () => {
    const val = el('agreeGuestNameInput').value.trim().slice(0, 24);
    pendingNames.guestName = val;
    el('nicknameInput').value = val;
    savePrefs({ nickname: val });
    renderAgreementView(false);
  };
  el('agreeAcceptBtn').onclick = () => {
    if (!pvpSession) return;
    const val = el('agreeGuestNameInput').value.trim().slice(0, 24);
    pendingNames.guestName = val || T().defaultGuest;
    el('agreeAcceptBtn').disabled = true;
    pvpSession.send({ type: 'agree', guestName: pendingNames.guestName, contractFp: E.contractFingerprint(pendingContract) });
  };
  el('agreeDeclineBtn').onclick = () => {
    if (pvpSession) pvpSession.send({ type: 'decline_agree' });
    teardownSession();
    showView('viewLobby');
  };
  el('agreeHostCancelBtn').onclick = () => {
    teardownSession();
    showView('viewLobby');
  };

  for (const btn of document.querySelectorAll('.move-btn')) {
    const iconHost = btn.querySelector('.move-icon');
    if (iconHost && btn.dataset.move) iconHost.replaceChildren(createMoveSvg(btn.dataset.move, false));
    btn.onclick = () => {
      if (isRotating || !roundState || roundState.myLocked || roundState.settled || disconnectKind || forfeitPending) return;
      const m = btn.dataset.move;
      if (roundState.myDraft === m) {
        lockMyMove(m, false);
        return;
      }
      roundState.myDraft = m;
      renderStage();
    };
  }
  if (el('autoRotateToggle')) {
    el('autoRotateToggle').onclick = () => {
      autoRotate = !autoRotate;
      savePrefs({ autoRotate });
      syncAutoRotateUi();
    };
  }
  if (el('rotateMovesBtn')) {
    el('rotateMovesBtn').onclick = () => {
      if (!roundState || roundState.myLocked || roundState.settled || disconnectKind || forfeitPending) return;
      rotateMoves(1);
    };
  }
  // Horizontal swipe on moveGrid to rotate slots smoothly
  (() => {
    const grid = el('moveGrid');
    if (!grid) return;
    let startX = 0, startY = 0, tracking = false;
    grid.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      startX = ev.clientX;
      startY = ev.clientY;
      tracking = true;
    }, { passive: true });
    grid.addEventListener('pointerup', ev => {
      if (!tracking) return;
      tracking = false;
      if (!roundState || roundState.myLocked || roundState.settled || disconnectKind || forfeitPending) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        rotateMoves(dx > 0 ? 1 : -1);
      }
    }, { passive: true });
    grid.addEventListener('pointercancel', () => { tracking = false; }, { passive: true });
  })();
  el('lockMoveBtn').onclick = () => {
    if (roundState && roundState.myDraft) lockMyMove(roundState.myDraft, false);
  };
  document.addEventListener('keydown', ev => {
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const dlg = document.querySelector('dialog');
    if (ev.key === '?' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && dlg && !dlg.open) {
      ev.preventDefault();
      dlg.showModal();
      return;
    }
    if (el('viewArena').hidden || el('movePicker').hidden || (dlg && dlg.open)) return;
    if (isRotating || !roundState || roundState.myLocked || roundState.settled || disconnectKind || forfeitPending) return;
    if (ev.key === '1') { roundState.myDraft = slotOrder[0]; renderStage(); }
    else if (ev.key === '2') { roundState.myDraft = slotOrder[1]; renderStage(); }
    else if (ev.key === '3') { roundState.myDraft = slotOrder[2]; renderStage(); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); rotateMoves(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); rotateMoves(1); }
    else if (ev.key === 'Enter' && roundState.myDraft) { ev.preventDefault(); lockMyMove(roundState.myDraft, false); }
  });
  el('localPassReadyBtn').onclick = () => {
    el('localPassOverlay').hidden = true;
    el('movePicker').hidden = false;
    if (autoRotate) shuffleMoves(false);
    renderStage();
  };
  el('verifyBadge').onclick = () => {
    el('verifyDetail').hidden = !el('verifyDetail').hidden;
  };

  el('nextRoundBtn').onclick = () => {
    if (!match || match.contract.mode !== 'casual') return;
    if (sessionMode === 'online' && pvpSession) {
      myReadyNext = true;
      el('nextRoundBtn').disabled = true;
      pvpSession.send({ type: 'ready_next', round: match.round });
      if (myReadyNext && oppReadyNext) startNewRound();
      else el('casualNextPrompt').textContent = T().waitingOppNext;
    } else {
      startNewRound();
    }
  };
  el('backLobbyCasualBtn').onclick = () => { teardownSession(); showView('viewLobby'); };

  el('tamperEndBtn').onclick = () => {
    if (isSpectator || !match || match.status !== 'playing') return;
    const reason = roundState && roundState.revealTimeout ? 'reveal_timeout' : 'tamper_abort';
    E.applyTamperAbort(match, reason);
    if (sessionMode === 'online' && myRole === 'host' && pvpSession) {
      pvpSession.send({ type: 'match_end', finishReason: reason, winner: null });
      broadcastSpectators();
    }
    showProofView();
  };

  el('forfeitBtn').onclick = () => {
    if (isSpectator || forfeitPending || !match || match.status !== 'playing') return;
    if (armedBtnId !== 'forfeitBtn') {
      armDangerBtn('forfeitBtn', 'confirmForfeitBtn');
      return;
    }
    disarmDangerBtns();
    if (sessionMode === 'online' && pvpSession && pvpConnected) {
      forfeitPending = true;
      renderStage();
      if (myRole === 'host') {
        hostForfeitedAt = Date.now();
        E.applyForfeit(match, 'host');
        pvpSession.send({ type: 'match_end', finishReason: 'host_forfeit', winner: 'guest' });
        broadcastSpectators();
        showProofView();
      } else {
        pvpSession.send({ type: 'forfeit_req' });
      }
      return;
    }
    const forfeiter = sessionMode === 'local' ? localTurn : myRole;
    E.applyForfeit(match, forfeiter);
    broadcastSpectators();
    showProofView();
  };
  el('copySpectateBtn').onclick = () => {
    if (!roomCode) return;
    copyText(buildRoomInviteUrl(roomCode), T().copiedInvite.replace('{code}', roomCode), el('copySpectateBtn'));
  };
  el('leaveArenaBtn').onclick = () => {
    if (match && match.status === 'playing' && !isSpectator && armedBtnId !== 'leaveArenaBtn') {
      armDangerBtn('leaveArenaBtn', 'confirmLeaveBtn');
      return;
    }
    disarmDangerBtns();
    teardownSession();
    showView('viewLobby');
  };

  el('waitMoreBtn').onclick = () => {
    if (sessionMode === 'online' && match && match.status === 'playing') startPeerWaitCountdown();
  };
  el('endTimeoutBtn').onclick = () => {
    if (!match || match.status !== 'playing') return;
    E.applyPeerTimeout(match);
    broadcastSpectators();
    showProofView();
  };

  el('downloadProofBtn').onclick = downloadProofPng;
  el('copyProofBtn').onclick = () => copyText(buildProofPlainText(), T().copiedProof, el('copyProofBtn'));
  if (el('shareAppBtn')) {
    el('shareAppBtn').onclick = () => shareContent({
      title: T().appTitle,
      text: T().tagline,
      url: cleanShareUrl()
    }, el('shareAppBtn'));
  }
  if (el('shareProofBtn')) {
    el('shareProofBtn').onclick = async () => {
      const title = T().appTitle;
      const text = match
        ? `${title} — ${displayHostName()} ${match.hostWins}:${match.guestWins} ${displayGuestName()}`
        : T().tagline;
      try {
        if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function') {
          const blob = await renderProofCanvasBlob();
          if (blob) {
            const file = new File([blob], `rps-proof-${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({ title, text, files: [file] });
              return;
            }
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
      shareContent({ title, text, url: cleanShareUrl() }, el('shareProofBtn'));
    };
  }
  if (el('errorReloadBtn')) {
    el('errorReloadBtn').onclick = () => history.go(0);
  }
  if (el('errorResetBtn')) {
    el('errorResetBtn').onclick = () => {
      clearAllPrefs();
      history.go(0);
    };
  }
  window.rpsCanApplyUpdate = () => !match;
  el('rematchProofBtn').onclick = () => {
    if (isSpectator || !match) return;
    if (sessionMode === 'online' && pvpSession && pvpConnected) {
      myRematchReady = true;
      el('rematchProofBtn').disabled = true;
      pvpSession.send({ type: 'rematch_req' });
      if (myRematchReady && oppRematchReady) {
        if (myRole === 'host') {
          const nextId = E.generateNonce().slice(0, 16);
          pvpSession.send({ type: 'start_rematch', matchId: nextId });
          beginMatch(match.contract, { hostName: match.hostName, guestName: match.guestName }, nextId);
        }
      } else {
        el('rematchNotice').hidden = false;
        el('rematchNotice').textContent = T().waitingOppRematch;
      }
      return;
    }
    beginMatch(match.contract, { hostName: match.hostName, guestName: match.guestName });
  };
  el('proofBackLobbyBtn').onclick = () => { teardownSession(); showView('viewLobby'); };

  // --- Help Dialog & Translation ---
  const languageEl = el('language');
  const helpDialog = document.querySelector('dialog');
  el('version').textContent = RELEASE;
  languageEl.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) languageEl.add(new Option(text.name, code));

  function translate() {
    disarmDangerBtns();
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    languageEl.options[0].textContent = t.auto;
    languageEl.value = langChoice || 'auto';
    for (const id of ['language', 'help', 'close']) if (el(id)) el(id).setAttribute('aria-label', t[id]);
    for (const node of document.querySelectorAll('[data-text]')) {
      const val = t[node.dataset.text];
      if (val !== undefined) node.textContent = val;
    }
    el('nicknameInput').placeholder = t.nicknamePlaceholder;
    el('localGuestName').placeholder = t.defaultPlayer2;
    el('stakesInput').placeholder = t.stakesPlaceholder;
    if (el('rotateMovesBtn')) el('rotateMovesBtn').setAttribute('title', t.rotateMovesBtn);
    if (match) {
      updateScoreboard();
      renderStage();
      updateDisconnectBanner();
    }
  }

  languageEl.onchange = () => {
    langChoice = matchLanguage(languageEl.value);
    savePrefs({ lang: langChoice });
    if (location.protocol !== 'file:') {
      const u = new URL(location.href);
      u.searchParams.delete('lang');
      history.replaceState(null, '', u);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!langChoice) translate(); });
  el('help').onclick = () => helpDialog.showModal();

  // --- Boot ---
  if (prefs.nickname) el('nicknameInput').value = prefs.nickname;
  syncAutoRotateUi();
  syncFormVisibility();
  translate();
  showView('viewLobby');

  // Auto-join from ?room=XXXX (with optional #h=host&s=stakes preview)
  const searchP = new URLSearchParams(location.search);
  const hashP = new URLSearchParams(location.hash.replace(/^#/, ''));
  const urlRoom = searchP.get('room') || hashP.get('room');
  const previewHost = (hashP.get('h') || '').trim().slice(0, 24);
  const previewStakes = (hashP.get('s') || '').trim().slice(0, 160);
  if (urlRoom && PVP) {
    const clean = PVP.sanitizeRoomCode(urlRoom);
    if (clean.length >= 4) {
      if (previewHost || previewStakes) {
        const parts = [];
        if (previewHost) parts.push(T().joinPreviewHost.replace('{host}', previewHost));
        if (previewStakes) parts.push(previewStakes);
        el('joinPreviewBanner').replaceChildren(createUiSvg('duel'), document.createTextNode(parts.join('｜')));
        el('joinPreviewBanner').hidden = false;
      }
      if (location.protocol !== 'file:') {
        const cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete('room');
        cleanUrl.hash = '';
        history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search);
      }
      setLobbyTab('join');
      el('joinCodeInput').value = clean;
      startOnlineGuest(clean);
    }
  }
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
