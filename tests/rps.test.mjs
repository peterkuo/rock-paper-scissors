import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const E = req('../engine.js');

test('pure-JS SHA-256 matches Node crypto FIPS 180-4 for ASCII and UTF-8', () => {
  for (const sample of ['', 'abc', 'rock|paper|scissors', '對戰猜拳|1234|✌️✊🖐️']) {
    const expected = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
    assert.equal(E.sha256Hex(sample), expected);
  }
});

test('Commit-Reveal verifies honest moves and rejects any tampering', () => {
  const nonce = E.generateNonce();
  assert.equal(nonce.length, 32);
  const commit = E.computeCommit('4821', 1, 'host', 'rock', nonce);
  assert.equal(E.verifyReveal(commit, '4821', 1, 'host', 'rock', nonce), true);
  // Tampered move
  assert.equal(E.verifyReveal(commit, '4821', 1, 'host', 'paper', nonce), false);
  // Tampered round
  assert.equal(E.verifyReveal(commit, '4821', 2, 'host', 'rock', nonce), false);
  // Tampered role
  assert.equal(E.verifyReveal(commit, '4821', 1, 'guest', 'rock', nonce), false);
  // Tampered nonce
  assert.equal(E.verifyReveal(commit, '4821', 1, 'host', 'rock', E.generateNonce()), false);
  // Invalid move string
  assert.equal(E.verifyReveal(commit, '4821', 1, 'host', 'lizard', nonce), false);
});

test('judgeRound handles standard throws and tie-归属 handicaps accurately', () => {
  assert.equal(E.judgeRound('rock', 'scissors', 'replay'), 'host');
  assert.equal(E.judgeRound('scissors', 'paper', 'replay'), 'host');
  assert.equal(E.judgeRound('paper', 'rock', 'replay'), 'host');
  assert.equal(E.judgeRound('scissors', 'rock', 'replay'), 'guest');
  assert.equal(E.judgeRound('rock', 'rock', 'replay'), 'draw');
  assert.equal(E.judgeRound('rock', 'rock', 'host'), 'host');
  assert.equal(E.judgeRound('paper', 'paper', 'guest'), 'guest');
});

test('asymmetric target wins handicap finishes at each side’s own target', () => {
  const contract = E.normalizeContract({
    mode: 'match',
    hostTarget: 3,
    guestTarget: 1,
    drawRule: 'replay',
    timeLimit: 15,
    stakes: '輸的請喝飲料'
  });
  assert.equal(E.requiresAgreement(contract), true);
  assert.equal(E.hasHandicap(contract), true);
  assert.equal(E.requiresAgreement(E.defaultContract()), false);

  const m1 = E.createMatchState(contract, { hostName: '小明', guestName: '小華' });
  E.applyRoundResult(m1, { hostMove: 'rock', guestMove: 'scissors', verified: true });
  assert.equal(m1.status, 'playing');
  assert.equal(m1.hostWins, 1);
  // Guest wins 1 round -> reaches guestTarget=1 -> match finishes!
  E.applyRoundResult(m1, { hostMove: 'rock', guestMove: 'paper', verified: true });
  assert.equal(m1.status, 'finished');
  assert.equal(m1.winner, 'guest');
  assert.equal(m1.finishReason, 'target_reached');
});

test('explicit forfeit awards win, while peer timeout records score without accusing', () => {
  const contract = E.normalizeContract({ mode: 'match', hostTarget: 2, guestTarget: 2 });
  const mForfeit = E.createMatchState(contract);
  E.applyForfeit(mForfeit, 'guest');
  assert.equal(mForfeit.status, 'finished');
  assert.equal(mForfeit.winner, 'host');
  assert.equal(mForfeit.finishReason, 'guest_forfeit');

  const mTimeout = E.createMatchState(contract);
  E.applyRoundResult(mTimeout, { hostMove: 'rock', guestMove: 'scissors', verified: true });
  E.applyPeerTimeout(mTimeout);
  assert.equal(mTimeout.status, 'finished');
  assert.equal(mTimeout.winner, null);
  assert.equal(mTimeout.finishReason, 'peer_timeout');
  assert.equal(mTimeout.hostWins, 1);
});

test('mutual forfeit, tamper abort, and sync_state validation reject tampered packets', () => {
  const contract = E.normalizeContract({ mode: 'match', hostTarget: 3, guestTarget: 2, stakes: '輸的請喝飲料' });
  const m = E.createMatchState(contract, { hostName: 'A', guestName: 'B' });
  E.applyRoundResult(m, { hostMove: 'rock', guestMove: 'scissors', verified: true });

  // Valid sync passes
  const clone = JSON.parse(JSON.stringify(m));
  assert.ok(E.validateSyncedMatch(clone, m));

  // Tampered contract stakes rejected
  const badStakes = JSON.parse(JSON.stringify(m));
  badStakes.contract.stakes = '改掉約定';
  assert.equal(E.validateSyncedMatch(badStakes, m), null);

  // Tampered history move rejected
  const badHist = JSON.parse(JSON.stringify(m));
  badHist.history[0].hostMove = 'paper';
  assert.equal(E.validateSyncedMatch(badHist, m), null);

  // Malformed payload rejected
  assert.equal(E.validateSyncedMatch({ contract: {}, history: 'not-array' }, m), null);

  // Mutual forfeit & tamper abort leave winner = null
  E.applyMutualForfeit(m);
  assert.equal(m.winner, null);
  assert.equal(m.finishReason, 'mutual_forfeit');

  const m2 = E.createMatchState(contract);
  E.applyTamperAbort(m2, 'reveal_timeout');
  assert.equal(m2.winner, null);
  assert.equal(m2.finishReason, 'reveal_timeout');
});
