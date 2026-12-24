// Comprehensive automated QA, Security, State-Machine, Fault-Injection,
// Independent Reference Model, and Property-Based Audit for rock-paper-scissors.
// Deterministic seed so every failure is 100% reproducible.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const E = req('../engine.js');

const SEED = 20261224;
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = makeRng(SEED);
const pick = arr => arr[Math.floor(rng() * arr.length)];

const stats = {
  seed: SEED,
  checksRun: 0,
  checksPassed: 0,
  checksFailed: 0,
  failures: [],
  counts: {
    referenceExhaustiveRounds: 0,
    referenceMatchesSimulated: 0,
    propertySequences: 0,
    stateMachineTransitions: 0,
    faultInjectionScenarios: 0,
    adversarialCryptoTests: 0
  }
};

function runCheck(category, name, fn) {
  stats.checksRun++;
  try {
    fn();
    stats.checksPassed++;
  } catch (err) {
    stats.checksFailed++;
    stats.failures.push({ category, name, message: err.message || String(err) });
  }
}

// ============================================================================
// 1. INDEPENDENT REFERENCE MODEL (zero shared code with engine.js)
// ============================================================================
function refJudge(hostMove, guestMove, drawRule) {
  if (hostMove === guestMove) {
    if (drawRule === 'host') return 'host';
    if (drawRule === 'guest') return 'guest';
    return 'draw';
  }
  if (
    (hostMove === 'rock' && guestMove === 'scissors') ||
    (hostMove === 'scissors' && guestMove === 'paper') ||
    (hostMove === 'paper' && guestMove === 'rock')
  ) return 'host';
  return 'guest';
}

function refSimulateMatch(contract, throws) {
  let hW = 0, gW = 0, dr = 0, round = 1, status = 'playing', winner = null;
  const hist = [];
  for (const [hm, gm] of throws) {
    if (status !== 'playing') break;
    const out = refJudge(hm, gm, contract.drawRule);
    hist.push({ round, hm, gm, out });
    if (out === 'host') hW++;
    else if (out === 'guest') gW++;
    else dr++;
    round++;
    if (contract.mode === 'match') {
      if (hW >= contract.hostTarget) { status = 'finished'; winner = 'host'; }
      else if (gW >= contract.guestTarget) { status = 'finished'; winner = 'guest'; }
    }
  }
  return { hW, gW, dr, round, status, winner, played: hist.length };
}

runCheck('ReferenceModel', 'All 9 move pairs x 3 drawRules match independent model', () => {
  const moves = ['rock', 'paper', 'scissors'];
  for (const dr of ['replay', 'host', 'guest']) {
    for (const hm of moves) {
      for (const gm of moves) {
        stats.counts.referenceExhaustiveRounds++;
        assert.equal(E.judgeRound(hm, gm, dr), refJudge(hm, gm, dr), `mismatch ${hm} vs ${gm} (${dr})`);
      }
    }
  }
});

runCheck('ReferenceModel', 'Exhaustive asymmetric targets (1..5 x 1..5) x drawRules x random sequences', () => {
  const moves = ['rock', 'paper', 'scissors'];
  for (let ht = 1; ht <= 5; ht++) {
    for (let gt = 1; gt <= 5; gt++) {
      for (const dr of ['replay', 'host', 'guest']) {
        const contract = E.normalizeContract({ mode: 'match', hostTarget: ht, guestTarget: gt, drawRule: dr });
        const seq = [];
        for (let k = 0; k < 25; k++) seq.push([pick(moves), pick(moves)]);
        const expected = refSimulateMatch(contract, seq);
        const m = E.createMatchState(contract, { hostName: 'H', guestName: 'G' });
        for (const [hm, gm] of seq) {
          E.applyRoundResult(m, { hostMove: hm, guestMove: gm, verified: true });
        }
        stats.counts.referenceMatchesSimulated++;
        assert.equal(m.hostWins, expected.hW);
        assert.equal(m.guestWins, expected.gW);
        assert.equal(m.draws, expected.dr);
        assert.equal(m.status, expected.status);
        assert.equal(m.winner, expected.winner);
        assert.equal(m.history.length, expected.played);
        // Post-finish invariant: extra calls must NOT mutate score or history
        if (m.status === 'finished') {
          const res = E.applyRoundResult(m, { hostMove: 'rock', guestMove: 'scissors', verified: true });
          assert.equal(res, null);
          assert.equal(m.history.length, expected.played);
        }
      }
    }
  }
});

runCheck('ReferenceModel', 'Boundary & malformed contract values normalize safely', () => {
  const cases = [
    null, undefined, {},
    { mode: 'match', hostTarget: 0, guestTarget: -5, drawRule: 'invalid', timeLimit: 999, stakes: 'x'.repeat(300) },
    { mode: 'match', hostTarget: 2.9, guestTarget: 1e9, drawRule: 'host', timeLimit: -10 },
    { mode: 'match', hostTarget: NaN, guestTarget: Infinity, drawRule: 'guest', timeLimit: 15 }
  ];
  for (const raw of cases) {
    const c = E.normalizeContract(raw);
    assert.ok(c.mode === 'casual' || c.mode === 'match');
    assert.ok(Number.isInteger(c.hostTarget) && c.hostTarget >= 1 && c.hostTarget <= 99);
    assert.ok(Number.isInteger(c.guestTarget) && c.guestTarget >= 1 && c.guestTarget <= 99);
    assert.ok(['replay', 'host', 'guest'].includes(c.drawRule));
    assert.ok([0, 10, 15, 20].includes(c.timeLimit));
    assert.ok(c.stakes.length <= 160);
  }
});

// ============================================================================
// 2. CRYPTOGRAPHIC & ADVERSARIAL COMMIT-REVEAL SECURITY AUDIT
// ============================================================================
runCheck('Security', 'SHA-256 matches FIPS 180-4 / Node crypto across 200 random & edge inputs', () => {
  const edge = ['', 'a', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(128), '✌️✊🖐️|對戰猜拳|1234'];
  for (const s of edge) {
    stats.counts.adversarialCryptoTests++;
    assert.equal(E.sha256Hex(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'));
  }
  for (let i = 0; i < 200; i++) {
    const len = Math.floor(rng() * 140);
    let s = '';
    for (let j = 0; j < len; j++) s += String.fromCharCode(32 + Math.floor(rng() * 94));
    stats.counts.adversarialCryptoTests++;
    assert.equal(E.sha256Hex(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'));
  }
});

runCheck('Security', 'Nonce has >= 128-bit entropy & uniqueness across 500 generations', () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const n = E.generateNonce();
    stats.counts.adversarialCryptoTests++;
    assert.match(n, /^[0-9a-f]{32}$/);
    assert.ok(!seen.has(n), 'nonce collision');
    seen.add(n);
  }
});

runCheck('Security', 'Commit binds move, nonce, roomCode, round, role AND matchId (prevents rematch replay)', () => {
  const nonce = E.generateNonce();
  // Cross-match (rematch) replay check: matchId1 vs matchId2 on same roomCode & round 1 MUST produce different commits!
  const c1 = E.computeCommit('4821', 1, 'host', 'rock', nonce, 'match_aaa');
  const c2 = E.computeCommit('4821', 1, 'host', 'rock', nonce, 'match_bbb');
  stats.counts.adversarialCryptoTests += 2;
  assert.notEqual(c1, c2, 'P0: Rematch round 1 commit collides with previous match (missing matchId binding!)');
  assert.equal(E.verifyReveal(c1, '4821', 1, 'host', 'rock', nonce, 'match_aaa'), true);
  assert.equal(E.verifyReveal(c1, '4821', 1, 'host', 'rock', nonce, 'match_bbb'), false);
});

runCheck('Security', 'Malformed/tampered sync_state cannot forge hostWins/guestWins/winner/status', () => {
  const contract = E.normalizeContract({ mode: 'match', hostTarget: 3, guestTarget: 3, stakes: '請喝飲料' });
  const m = E.createMatchState(contract, { hostName: 'Host', guestName: 'Guest' });
  E.applyRoundResult(m, { hostMove: 'rock', guestMove: 'scissors', verified: true });

  // Malicious host claims hostWins = 3 & status = 'finished' while history only has 1 round!
  const forgedScore = JSON.parse(JSON.stringify(m));
  forgedScore.hostWins = 3;
  forgedScore.status = 'finished';
  forgedScore.winner = 'host';
  forgedScore.finishReason = 'target_reached';
  stats.counts.adversarialCryptoTests++;
  assert.equal(
    E.validateSyncedMatch(forgedScore, m),
    null,
    'P0: validateSyncedMatch accepted forged hostWins=3 inconsistent with history!'
  );

  // Malicious host inflates hostWins during an ongoing match (status='playing', history has only 1 win)
  const forgedPlayingScore = JSON.parse(JSON.stringify(m));
  forgedPlayingScore.hostWins = 2;
  stats.counts.adversarialCryptoTests++;
  assert.equal(
    E.validateSyncedMatch(forgedPlayingScore, m),
    null,
    'P0: validateSyncedMatch accepted forged hostWins=2 during playing match!'
  );

  // Malicious host injects a fake guest_forfeit in sync_state without guest ever forfeiting
  const forgedHistoryMove = JSON.parse(JSON.stringify(m));
  forgedHistoryMove.history.push({ round: 2, hostMove: 'invalid', guestMove: 'rock', outcome: 'host' });
  forgedHistoryMove.hostWins = 2;
  forgedHistoryMove.round = 3;
  stats.counts.adversarialCryptoTests++;
  assert.equal(
    E.validateSyncedMatch(forgedHistoryMove, m),
    null,
    'P0: validateSyncedMatch accepted invalid move inside history!'
  );
});

runCheck('Security', 'Static XSS & innerHTML audit on app.js', () => {
  const appSrc = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const innerAssigns = [...appSrc.matchAll(/\.innerHTML\s*=\s*([^\n;]+)/g)].map(m => m[1]);
  for (const expr of innerAssigns) {
    if (expr.trim() === "''" || expr.trim() === '""') continue;
    // Every non-empty innerHTML assignment must escape dynamic strings
    assert.ok(expr.includes('escapeHtml('), `Potential XSS in innerHTML assignment: ${expr}`);
  }
});

// ============================================================================
// 3. PROPERTY-BASED TESTING (5,000 randomized matches + symmetry invariants)
// ============================================================================
runCheck('PropertyBased', '5,000 randomized matches obey all invariants & symmetry', () => {
  const moves = ['rock', 'paper', 'scissors'];
  for (let i = 0; i < 5000; i++) {
    stats.counts.propertySequences++;
    const mode = rng() < 0.8 ? 'match' : 'casual';
    const ht = 1 + Math.floor(rng() * 5);
    const gt = rng() < 0.5 ? ht : 1 + Math.floor(rng() * 5);
    const dr = pick(['replay', 'host', 'guest']);
    const c = E.normalizeContract({ mode, hostTarget: ht, guestTarget: gt, drawRule: dr });
    const m = E.createMatchState(c);

    // Mirror match with swapped roles & swapped contract
    const cMirror = E.normalizeContract({
      mode,
      hostTarget: gt,
      guestTarget: ht,
      drawRule: dr === 'host' ? 'guest' : (dr === 'guest' ? 'host' : 'replay')
    });
    const mMirror = E.createMatchState(cMirror);

    const nRounds = 1 + Math.floor(rng() * 14);
    for (let r = 0; r < nRounds; r++) {
      const hm = pick(moves);
      const gm = pick(moves);
      const e1 = E.applyRoundResult(m, { hostMove: hm, guestMove: gm, verified: true });
      const e2 = E.applyRoundResult(mMirror, { hostMove: gm, guestMove: hm, verified: true });
      assert.equal(Boolean(e1), Boolean(e2));
    }

    // Core invariants
    assert.equal(m.hostWins + m.guestWins + m.draws, m.history.length);
    assert.equal(m.round, m.history.length + 1);
    if (m.status === 'finished') {
      assert.ok(m.winner === 'host' || m.winner === 'guest');
      assert.ok(!(m.hostWins >= c.hostTarget && m.guestWins >= c.guestTarget), 'impossible dual winner');
    }
    // Exact role-swap symmetry
    assert.equal(m.hostWins, mMirror.guestWins);
    assert.equal(m.guestWins, mMirror.hostWins);
    assert.equal(m.draws, mMirror.draws);
    assert.equal(m.status, mMirror.status);
    if (m.winner === 'host') assert.equal(mMirror.winner, 'guest');
    else if (m.winner === 'guest') assert.equal(mMirror.winner, 'host');
    else assert.equal(mMirror.winner, null);
  }
});

// ============================================================================
// 4. TWO-CLIENT STATE MACHINE TRAVERSAL + NETWORK FAULT INJECTION SIMULATOR
// ============================================================================
function createSimClient(role, roomCode, contract) {
  const match = E.createMatchState(contract, { hostName: 'Host', guestName: 'Guest' });
  return {
    role,
    roomCode,
    match,
    round: null,
    outbox: [],
    startRound() {
      if (this.match.status !== 'playing') return;
      this.round = {
        round: this.match.round,
        myMove: null, myNonce: null, myCommit: null, myLocked: false,
        oppCommit: null, oppMove: null, oppNonce: null,
        pendingReveal: null, revealedSent: false, settled: false, tamper: false
      };
    },
    lock(move) {
      if (!this.round || this.round.myLocked || this.round.settled || this.match.status !== 'playing') return false;
      const nonce = E.generateNonce();
      const commit = E.computeCommit(this.roomCode, this.round.round, this.role, move, nonce, this.match.matchId);
      this.round.myMove = move;
      this.round.myNonce = nonce;
      this.round.myCommit = commit;
      this.round.myLocked = true;
      this.outbox.push({ type: 'commit', round: this.round.round, commit });
      this.maybeReveal();
      return true;
    },
    maybeReveal() {
      if (this.round && this.round.myLocked && this.round.oppCommit && !this.round.revealedSent) {
        this.round.revealedSent = true;
        this.outbox.push({ type: 'reveal', round: this.round.round, move: this.round.myMove, nonce: this.round.myNonce });
        this.trySettle();
      }
    },
    receive(msg) {
      stats.counts.stateMachineTransitions++;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'commit' && this.round && msg.round === this.round.round) {
        if (typeof msg.commit === 'string' && /^[0-9a-f]{64}$/.test(msg.commit) && !this.round.oppCommit) {
          this.round.oppCommit = msg.commit;
          if (this.round.pendingReveal) {
            this.round.oppMove = this.round.pendingReveal.move;
            this.round.oppNonce = this.round.pendingReveal.nonce;
            this.round.pendingReveal = null;
          }
          this.maybeReveal();
          this.trySettle();
        }
      } else if (msg.type === 'reveal' && this.round && msg.round === this.round.round) {
        if (!this.round.oppCommit) {
          this.round.pendingReveal = { move: msg.move, nonce: msg.nonce };
          return;
        }
        this.round.oppMove = msg.move;
        this.round.oppNonce = msg.nonce;
        this.trySettle();
      }
    },
    trySettle() {
      if (!this.round || this.round.settled) return;
      if (!this.round.myLocked || !this.round.oppCommit || !this.round.oppMove || !this.round.oppNonce) return;
      const oppRole = this.role === 'host' ? 'guest' : 'host';
      const ok = E.verifyReveal(this.round.oppCommit, this.roomCode, this.round.round, oppRole, this.round.oppMove, this.round.oppNonce, this.match.matchId);
      if (!ok) { this.round.tamper = true; return; }
      this.round.settled = true;
      const hm = this.role === 'host' ? this.round.myMove : this.round.oppMove;
      const gm = this.role === 'host' ? this.round.oppMove : this.round.myMove;
      E.applyRoundResult(this.match, { hostMove: hm, guestMove: gm, verified: true });
    }
  };
}

runCheck('FaultInjection', '500 two-client matches under packet duplication, reordering, old-round replay & reconnect', () => {
  const moves = ['rock', 'paper', 'scissors'];
  for (let s = 0; s < 500; s++) {
    stats.counts.faultInjectionScenarios++;
    const contract = E.normalizeContract({
      mode: 'match',
      hostTarget: 1 + Math.floor(rng() * 3),
      guestTarget: 1 + Math.floor(rng() * 3),
      drawRule: pick(['replay', 'host', 'guest'])
    });
    const host = createSimClient('host', '4821', contract);
    const guest = createSimClient('guest', '4821', contract);
    // Sync matchId as agreed on hello/start_match
    guest.match.matchId = host.match.matchId;

    const oldPackets = [];
    let guard = 0;
    while (host.match.status === 'playing' && guard++ < 30) {
      host.startRound();
      guest.startRound();

      const hm = pick(moves);
      const gm = pick(moves);
      // Randomly choose who locks first, plus spam duplicate locks
      if (rng() < 0.5) {
        host.lock(hm); host.lock(pick(moves)); // duplicate lock must be ignored!
        guest.lock(gm); guest.lock(pick(moves));
      } else {
        guest.lock(gm);
        host.lock(hm);
      }

      // Deliver packets with adversarial reordering, duplication, and old-packet replay
      for (let tick = 0; tick < 6 && (!host.round.settled || !guest.round.settled); tick++) {
        const toGuest = host.outbox.splice(0);
        const toHost = guest.outbox.splice(0);
        // Duplicate random packets
        if (toGuest.length && rng() < 0.4) toGuest.push({ ...toGuest[0] });
        if (toHost.length && rng() < 0.4) toHost.push({ ...toHost[0] });
        // Reverse order (e.g., reveal before commit!)
        if (rng() < 0.5) toGuest.reverse();
        if (rng() < 0.5) toHost.reverse();
        // Inject stale packets from previous rounds
        if (oldPackets.length && rng() < 0.5) {
          guest.receive(pick(oldPackets));
          host.receive(pick(oldPackets));
        }
        for (const p of toGuest) { oldPackets.push(p); guest.receive(p); }
        for (const p of toHost) { oldPackets.push(p); host.receive(p); }
      }

      assert.equal(host.round.settled, true, 'host stuck in round');
      assert.equal(guest.round.settled, true, 'guest stuck in round');
      assert.equal(host.match.hostWins, guest.match.hostWins);
      assert.equal(host.match.guestWins, guest.match.guestWins);
      assert.equal(host.match.draws, guest.match.draws);
      assert.equal(host.match.status, guest.match.status);
      assert.equal(host.match.winner, guest.match.winner);
    }
  }
});

runCheck('FaultInjection', 'Malicious tampered reveal is rejected and does NOT score', () => {
  const c = E.normalizeContract({ mode: 'match', hostTarget: 2, guestTarget: 2 });
  const host = createSimClient('host', '9999', c);
  const guest = createSimClient('guest', '9999', c);
  guest.match.matchId = host.match.matchId;
  host.startRound();
  guest.startRound();
  host.lock('rock');
  guest.lock('scissors');
  const hCommit = host.outbox.shift();
  const gCommit = guest.outbox.shift();
  guest.receive(hCommit);
  host.receive(gCommit);
  // Guest receives host's honest reveal (rock), then maliciously sends tampered reveal (paper)
  const hReveal = host.outbox.shift();
  guest.receive(hReveal);
  host.receive({ type: 'reveal', round: 1, move: 'paper', nonce: guest.round.myNonce });
  stats.counts.faultInjectionScenarios++;
  assert.equal(host.round.tamper, true);
  assert.equal(host.round.settled, false);
  assert.equal(host.match.hostWins, 0);
  assert.equal(host.match.guestWins, 0);
});

// Output compact summary
console.log(JSON.stringify(stats, null, 2));
if (stats.checksFailed > 0) process.exit(1);
