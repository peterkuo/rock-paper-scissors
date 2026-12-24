'use strict';

// Pure Rock-Paper-Scissors engine + FIPS 180-4 SHA-256 Commit-Reveal + Contract/Handicap rules.
// Works identically in browsers (including non-HTTPS LAN / file://) and Node.js.
const RPSEngine = (() => {
  const MOVES = ['rock', 'paper', 'scissors'];
  const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  const VALID_TIME_LIMITS = [0, 10, 15, 20];

  // Compact pure-JS SHA-256 (FIPS 180-4) so Commit-Reveal works on http:// LAN and file:// too.
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function sha256Hex(message) {
    const bytes = utf8Bytes(String(message));
    const bitLen = bytes.length * 8;
    const totalLen = ((bytes.length + 9 + 63) & ~63);
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let off = 0; off < totalLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(x => x.toString(16).padStart(8, '0')).join('');
  }

  function randomBytes(len) {
    const out = new Uint8Array(len);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(out);
    } else {
      for (let i = 0; i < len; i++) out[i] = Math.floor(Math.random() * 256);
    }
    return out;
  }

  function generateNonce() {
    return Array.from(randomBytes(16), b => b.toString(16).padStart(2, '0')).join('');
  }

  function randomMove() {
    const b = randomBytes(1)[0];
    return MOVES[b % 3];
  }

  function isValidMove(m) {
    return m === 'rock' || m === 'paper' || m === 'scissors';
  }

  function computeCommit(roomCode, round, role, move, nonce, matchId = '') {
    return sha256Hex(`${String(roomCode || '')}|${String(matchId || '')}|${Number(round) || 1}|${String(role || '')}|${String(move || '')}|${String(nonce || '')}`);
  }

  function verifyReveal(expectedCommit, roomCode, round, role, move, nonce, matchId = '') {
    if (!isValidMove(move)) return false;
    if (typeof expectedCommit !== 'string' || !/^[0-9a-f]{64}$/.test(expectedCommit)) return false;
    if (typeof nonce !== 'string' || nonce.length < 16 || nonce.length > 128) return false;
    return computeCommit(roomCode, round, role, move, nonce, matchId) === expectedCommit;
  }

  function clampInt(v, min, max, fallback) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function defaultContract() {
    return {
      mode: 'casual', // 'casual' | 'match'
      hostTarget: 2,
      guestTarget: 2,
      drawRule: 'replay', // 'replay' | 'host' | 'guest'
      timeLimit: 0, // 0 | 10 | 15 | 20
      stakes: ''
    };
  }

  function normalizeContract(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const mode = input.mode === 'match' ? 'match' : 'casual';
    const hostTarget = clampInt(input.hostTarget, 1, 99, 2);
    const guestTarget = clampInt(input.guestTarget, 1, 99, hostTarget);
    const drawRule = (input.drawRule === 'host' || input.drawRule === 'guest') ? input.drawRule : 'replay';
    const tl = Number(input.timeLimit) || 0;
    const timeLimit = VALID_TIME_LIMITS.includes(tl) ? tl : 0;
    const stakes = typeof input.stakes === 'string' ? input.stakes.trim().slice(0, 160) : '';
    return { mode, hostTarget, guestTarget, drawRule, timeLimit, stakes };
  }

  function requiresAgreement(contract) {
    const c = normalizeContract(contract);
    return c.mode === 'match' || c.drawRule !== 'replay' || c.timeLimit > 0 || c.stakes.length > 0;
  }

  function hasHandicap(contract) {
    const c = normalizeContract(contract);
    return (c.mode === 'match' && c.hostTarget !== c.guestTarget) || c.drawRule !== 'replay';
  }

  function contractFingerprint(contract) {
    const c = normalizeContract(contract);
    return sha256Hex(JSON.stringify(c)).slice(0, 12);
  }

  function judgeRound(hostMove, guestMove, drawRule = 'replay') {
    if (!isValidMove(hostMove) || !isValidMove(guestMove)) return null;
    if (hostMove === guestMove) {
      if (drawRule === 'host') return 'host';
      if (drawRule === 'guest') return 'guest';
      return 'draw';
    }
    return BEATS[hostMove] === guestMove ? 'host' : 'guest';
  }

  function createMatchState(contract, names = {}, matchId = null) {
    const c = normalizeContract(contract);
    return {
      matchId: (typeof matchId === 'string' && matchId.length >= 8) ? matchId.slice(0, 32) : generateNonce().slice(0, 16),
      contract: c,
      hostName: typeof names.hostName === 'string' ? names.hostName.trim().slice(0, 24) : '',
      guestName: typeof names.guestName === 'string' ? names.guestName.trim().slice(0, 24) : '',
      hostWins: 0,
      guestWins: 0,
      draws: 0,
      round: 1,
      history: [],
      status: 'playing', // 'playing' | 'finished'
      winner: null, // null | 'host' | 'guest'
      finishReason: null, // null | 'target_reached' | 'host_forfeit' | 'guest_forfeit' | 'peer_timeout'
      agreedAt: null,
      finishedAt: null
    };
  }

  function applyRoundResult(match, data) {
    if (!match || match.status !== 'playing') return null;
    const hostMove = data.hostMove;
    const guestMove = data.guestMove;
    const outcome = judgeRound(hostMove, guestMove, match.contract.drawRule);
    if (!outcome) return null;
    const entry = {
      round: match.round,
      hostMove,
      guestMove,
      outcome,
      wasSameMove: hostMove === guestMove,
      hostAuto: Boolean(data.hostAuto),
      guestAuto: Boolean(data.guestAuto),
      verified: Boolean(data.verified),
      hostCommit: typeof data.hostCommit === 'string' ? data.hostCommit.slice(0, 12) : '',
      guestCommit: typeof data.guestCommit === 'string' ? data.guestCommit.slice(0, 12) : '',
      at: data.at || new Date().toISOString()
    };
    match.history.push(entry);
    if (outcome === 'host') match.hostWins++;
    else if (outcome === 'guest') match.guestWins++;
    else match.draws++;

    match.round++;
    if (match.contract.mode === 'match') {
      if (match.hostWins >= match.contract.hostTarget) {
        match.status = 'finished';
        match.winner = 'host';
        match.finishReason = 'target_reached';
        match.finishedAt = entry.at;
      } else if (match.guestWins >= match.contract.guestTarget) {
        match.status = 'finished';
        match.winner = 'guest';
        match.finishReason = 'target_reached';
        match.finishedAt = entry.at;
      }
    }
    return entry;
  }

  function applyForfeit(match, forfeiterRole) {
    if (!match || match.status !== 'playing') return false;
    if (forfeiterRole !== 'host' && forfeiterRole !== 'guest') return false;
    match.status = 'finished';
    match.winner = forfeiterRole === 'host' ? 'guest' : 'host';
    match.finishReason = forfeiterRole + '_forfeit';
    match.finishedAt = new Date().toISOString();
    return true;
  }

  function applyPeerTimeout(match) {
    if (!match || match.status !== 'playing') return false;
    match.status = 'finished';
    match.winner = null;
    match.finishReason = 'peer_timeout';
    match.finishedAt = new Date().toISOString();
    return true;
  }

  function applyMutualForfeit(match) {
    if (!match) return false;
    match.status = 'finished';
    match.winner = null;
    match.finishReason = 'mutual_forfeit';
    match.finishedAt = new Date().toISOString();
    return true;
  }

  function applyTamperAbort(match, reason = 'tamper_abort') {
    if (!match || match.status !== 'playing') return false;
    match.status = 'finished';
    match.winner = null;
    match.finishReason = reason === 'reveal_timeout' ? 'reveal_timeout' : 'tamper_abort';
    match.finishedAt = new Date().toISOString();
    return true;
  }

  function validateSyncedMatch(incoming, existing) {
    if (!incoming || typeof incoming !== 'object') return null;
    if (!incoming.contract || typeof incoming.contract !== 'object') return null;
    if (!Array.isArray(incoming.history)) return null;
    const contract = normalizeContract(incoming.contract);
    const hostWins = clampInt(incoming.hostWins, 0, 999, -1);
    const guestWins = clampInt(incoming.guestWins, 0, 999, -1);
    const draws = clampInt(incoming.draws, 0, 999, -1);
    const round = clampInt(incoming.round, 1, 9999, -1);
    if (hostWins < 0 || guestWins < 0 || draws < 0 || round < 1) return null;
    if (round !== incoming.history.length + 1) return null;

    // Recompute authoritative tallies from history to prevent score/winner forgery
    let reHost = 0, reGuest = 0, reDraws = 0;
    for (let i = 0; i < incoming.history.length; i++) {
      const h = incoming.history[i];
      if (!h || typeof h !== 'object') return null;
      if (h.round !== i + 1) return null;
      if (!isValidMove(h.hostMove) || !isValidMove(h.guestMove)) return null;
      const expectedOut = judgeRound(h.hostMove, h.guestMove, contract.drawRule);
      if (h.outcome !== expectedOut) return null;
      if (expectedOut === 'host') reHost++;
      else if (expectedOut === 'guest') reGuest++;
      else reDraws++;
    }
    if (reHost !== hostWins || reGuest !== guestWins || reDraws !== draws) return null;

    const status = incoming.status === 'finished' ? 'finished' : 'playing';
    const winner = (incoming.winner === 'host' || incoming.winner === 'guest') ? incoming.winner : null;
    const finishReason = typeof incoming.finishReason === 'string' ? incoming.finishReason : null;
    if (status === 'finished' && finishReason === 'target_reached') {
      if (winner === 'host' && reHost < contract.hostTarget) return null;
      if (winner === 'guest' && reGuest < contract.guestTarget) return null;
      if (!winner) return null;
    }

    if (existing) {
      if (contractFingerprint(contract) !== contractFingerprint(existing.contract)) return null;
      if (existing.matchId && incoming.matchId && incoming.matchId !== existing.matchId) return null;
      if (incoming.history.length < existing.history.length) return null;
      for (let i = 0; i < existing.history.length; i++) {
        const a = existing.history[i];
        const b = incoming.history[i];
        if (!b || a.round !== b.round || a.hostMove !== b.hostMove || a.guestMove !== b.guestMove || a.outcome !== b.outcome) {
          return null;
        }
      }
    }
    return {
      matchId: (typeof incoming.matchId === 'string' && incoming.matchId.length >= 8)
        ? incoming.matchId.slice(0, 32)
        : (existing?.matchId || generateNonce().slice(0, 16)),
      contract,
      hostName: typeof incoming.hostName === 'string' ? incoming.hostName.trim().slice(0, 24) : '',
      guestName: typeof incoming.guestName === 'string' ? incoming.guestName.trim().slice(0, 24) : '',
      hostWins: reHost,
      guestWins: reGuest,
      draws: reDraws,
      round,
      history: incoming.history.slice(),
      status,
      winner,
      finishReason,
      agreedAt: typeof incoming.agreedAt === 'string' ? incoming.agreedAt : null,
      finishedAt: typeof incoming.finishedAt === 'string' ? incoming.finishedAt : null
    };
  }

  return {
    MOVES,
    VALID_TIME_LIMITS,
    sha256Hex,
    generateNonce,
    randomMove,
    isValidMove,
    computeCommit,
    verifyReveal,
    defaultContract,
    normalizeContract,
    requiresAgreement,
    hasHandicap,
    contractFingerprint,
    judgeRound,
    createMatchState,
    applyRoundResult,
    applyForfeit,
    applyPeerTimeout,
    applyMutualForfeit,
    applyTamperAbort,
    validateSyncedMatch
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = RPSEngine;
}
