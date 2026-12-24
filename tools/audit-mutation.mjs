// Isolated Targeted Mutation Testing for rock-paper-scissors/engine.js.
// Copies engine.js into a temporary directory, injects targeted P0/P1 mutations,
// and runs the audit + unit tests against each mutant without touching production files.
import { mkdtempSync, readFileSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const projectRoot = join(import.meta.dirname, '..');
const origEngine = readFileSync(join(projectRoot, 'engine.js'), 'utf8');

const MUTATIONS = [
  {
    name: 'M1: Flip RPS beats (rock beats paper)',
    find: "const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };",
    replace: "const BEATS = { rock: 'paper', paper: 'scissors', scissors: 'rock' };"
  },
  {
    name: 'M2: Off-by-one hostTarget (>= to >)',
    find: 'if (match.hostWins >= match.contract.hostTarget)',
    replace: 'if (match.hostWins > match.contract.hostTarget)'
  },
  {
    name: 'M3: Off-by-one guestTarget (>= to >)',
    find: 'else if (match.guestWins >= match.contract.guestTarget)',
    replace: 'else if (match.guestWins > match.contract.guestTarget)'
  },
  {
    name: 'M4: Disable commitment hash verification',
    find: 'return computeCommit(roomCode, round, role, move, nonce, matchId) === expectedCommit;',
    replace: 'return true;'
  },
  {
    name: 'M5: Drop round binding in computeCommit',
    find: '`${String(roomCode || \'\')}|${String(matchId || \'\')}|${Number(round) || 1}|${String(role || \'\')}|${String(move || \'\')}|${String(nonce || \'\')}`',
    replace: '`${String(roomCode || \'\')}|${String(matchId || \'\')}|0|${String(role || \'\')}|${String(move || \'\')}|${String(nonce || \'\')}`'
  },
  {
    name: 'M6: Drop role binding in computeCommit',
    find: '`${String(roomCode || \'\')}|${String(matchId || \'\')}|${Number(round) || 1}|${String(role || \'\')}|${String(move || \'\')}|${String(nonce || \'\')}`',
    replace: '`${String(roomCode || \'\')}|${String(matchId || \'\')}|${Number(round) || 1}|any|${String(move || \'\')}|${String(nonce || \'\')}`'
  },
  {
    name: 'M7: Drop matchId binding in computeCommit',
    find: '`${String(roomCode || \'\')}|${String(matchId || \'\')}|${Number(round) || 1}|${String(role || \'\')}|${String(move || \'\')}|${String(nonce || \'\')}`',
    replace: '`${String(roomCode || \'\')}|fixed|${Number(round) || 1}|${String(role || \'\')}|${String(move || \'\')}|${String(nonce || \'\')}`'
  },
  {
    name: 'M8: Allow scoring after match already finished',
    find: "if (!match || match.status !== 'playing') return null;",
    replace: 'if (!match) return null;'
  },
  {
    name: 'M9: Misclassify peer timeout as host win',
    find: "match.winner = null;\n    match.finishReason = 'peer_timeout';",
    replace: "match.winner = 'host';\n    match.finishReason = 'guest_forfeit';"
  },
  {
    name: 'M10: Allow contract modification during sync_state',
    find: 'if (contractFingerprint(contract) !== contractFingerprint(existing.contract)) return null;',
    replace: 'if (false) return null;'
  },
  {
    name: 'M11: Allow forged hostWins inconsistent with history in sync_state',
    find: 'if (reHost !== hostWins || reGuest !== guestWins || reDraws !== draws) return null;',
    replace: 'if (false) return null;'
  },
  {
    name: 'M12: Ignore drawRule handicap (always return draw)',
    find: "if (drawRule === 'host') return 'host';\n      if (drawRule === 'guest') return 'guest';",
    replace: "if (false) return 'host';"
  }
];

const results = [];
let killed = 0;
let survived = 0;
let notApplicable = 0;

for (const m of MUTATIONS) {
  if (!origEngine.includes(m.find)) {
    notApplicable++;
    results.push({ name: m.name, status: 'NOT_FOUND' });
    continue;
  }
  const tmp = mkdtempSync(join(tmpdir(), 'rps-mut-'));
  try {
    cpSync(join(projectRoot, 'engine.js'), join(tmp, 'engine.js'));
    cpSync(join(projectRoot, 'app.js'), join(tmp, 'app.js'));
    cpSync(join(projectRoot, 'tools', 'audit-rps.mjs'), join(tmp, 'tools', 'audit-rps.mjs'), { recursive: true });
    cpSync(join(projectRoot, 'tests', 'rps.test.mjs'), join(tmp, 'tests', 'rps.test.mjs'), { recursive: true });
    writeFileSync(join(tmp, 'engine.js'), origEngine.replace(m.find, m.replace), 'utf8');

    let died = false;
    try {
      execFileSync(process.execPath, ['tools/audit-rps.mjs'], { cwd: tmp, stdio: 'pipe', timeout: 15000 });
      execFileSync(process.execPath, ['--test', 'tests/rps.test.mjs'], { cwd: tmp, stdio: 'pipe', timeout: 15000 });
    } catch {
      died = true;
    }
    if (died) {
      killed++;
      results.push({ name: m.name, status: 'KILLED' });
    } else {
      survived++;
      results.push({ name: m.name, status: 'SURVIVED' });
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

console.log(JSON.stringify({ total: MUTATIONS.length, killed, survived, notApplicable, results }, null, 2));
if (survived > 0 || notApplicable > 0) process.exit(1);
