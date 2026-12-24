# Anti-Cheat Rock Paper Scissors (`防作弊猜拳`)

> **No late throws. No changing moves. Just fair play.**
> **不怕慢出，不怕反悔，公平決勝負。**

A calm, zero-dependency, offline-ready **Peer-to-Peer Rock Paper Scissors** web app built for fair everyday decisions — with cryptographic **SHA-256 Commit-Reveal**, QR code room joining, pre-match agreements, handicap rules, live spectating, and downloadable PNG proof cards.

- **Live App:** https://peterkuo.github.io/rock-paper-scissors/
- **Directory:** https://peterkuo.github.io/webApps/
- **License:** MIT

## Why this exists

In real life or over chat, Rock Paper Scissors often fails because someone throws a split-second late, changes their mind, or forgets what was agreed upon. This app solves that without requiring accounts, logins, or a central game server:

1. **Cryptographic Commit-Reveal (SHA-256 + 128-bit random nonce):** Each player hashes and locks their move first. Neither side reveals until both commitments are received, then both browsers verify the opponent's move locally (`roomCode | matchId | round | role | move | nonce`).
2. **Two-Tier Flow:**
   - **⚡ Quick RPS:** 1 tap to create a room & QR code for instant single-round decisions.
   - **⚖️ Formal Duel:** Set Best-of-N, asymmetric target wins or tie-attribution handicaps, move timer (auto random pick on timeout), and winner/loser stakes — locked via a mutual **Match Agreement** before round 1.
3. **Fair Disconnect Handling:** Distinguishes explicit forfeit, your own network going offline (never falsely accusing your opponent), and opponent timeout (30-second reconnect grace period, then objective score recording).
4. **Live Spectators (up to 8):** 3rd+ joiners scan the same QR code to watch live without seeing unrevealed moves.
5. **Proof Card (PNG + Text):** Save a timestamped settlement card with the locked agreement, round-by-round throws, and SHA-256 verification summary.
6. **Offline & Local Modes:** Includes same-device 2P (with a privacy hand-off shield), offline AI practice, 18 languages, PWA install, and a portable single-file `offline.html`.

## Verification & Security Audit

See [AUDIT_REPORT.md](./AUDIT_REPORT.md) for the full quality, security, fault-injection, and mutation testing report.

Run the entire verification, audit, and mutation test suite locally with Node.js (zero npm dependencies):

```bash
node tools/offline.mjs
node --test tools/verify.mjs tests/rps.test.mjs
node tools/audit-rps.mjs
node tools/audit-mutation.mjs
```
