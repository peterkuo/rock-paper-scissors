# Rock Paper Scissors (`rock-paper-scissors`) — 品質審計與驗收報告

- **審計日期**：2026-12-24
- **隨機種子**：`20261224`
- **發布建議**：**GO**（所有已確認 P0 / P1 / P2 問題已修復並通過全套回歸、突變測試與實機瀏覽器 E2E）

## 1. 實際執行測試統計

| 測試類型 | 測試檔案 | 實際執行數量 | 通過 / 失敗 / 跳過 |
|---|---|---|---|
| PWA / 18 語系 / 離線封裝 / 歸檔 | `tools/verify.mjs` | 16 測試 | 16 / 0 / 0 |
| 核心單元與回歸測試 | `tests/rps.test.mjs` | 6 測試 | 6 / 0 / 0 |
| 獨立 Reference Model 窮舉 | `tools/audit-rps.mjs` | 27 組單局（9 拳種 × 3 平手規則）＋ 75 場不對稱讓分（1..5 × 1..5 × 3 規則） | PASS |
| Property-Based Testing | `tools/audit-rps.mjs` | 5,000 場隨機對局（含角色對稱性驗證） | PASS |
| 雙獨立 Client 狀態機遍歷＋故障注入 | `tools/audit-rps.mjs` | 501 場（9,561 次狀態轉移：重複封包、亂序 `reveal` 先於 `commit`、舊局重放、惡意竄改揭露） | PASS |
| 密碼學與對抗性安全測試 | `tools/audit-rps.mjs` | 713 項（208 組 FIPS 180-4 SHA-256 比對、500 組 128-bit nonce 熵與唯一性、跨場/跨局/跨角色重放、竄改 `sync_state`、靜態 XSS） | PASS |
| 定向 Mutation Testing（隔離環境） | `tools/audit-mutation.mjs` | 12 個 P0/P1 突變體（M1～M12） | **12 / 12 KILLED (100%)** |
| 實機瀏覽器 E2E（LAN `192.168.1.25:4180`） | Browser Subagent | 6 大流程（`390×844` 與 `1280×800`、19 語系選單、開房 QR、單人練習、同機雙人遮罩） | 6 / 0 / 0（Console Error = 0，水平溢出 = 0px） |

## 2. 本輪發現與修復的 Bug 清單（P0: 2 / P1: 1 / P2: 1 / P3: 0）

1. **[P0] Commit-Reveal 缺少 `matchId` 綁定（再戰重放風險）**
   - **根因**：`computeCommit` 原本僅綁定 `roomCode|round|role|move|nonce`，同一房間再戰（Rematch）時第 1 局與上一場第 1 局前綴相同。
   - **重現**：`computeCommit('4821', 1, 'host', 'rock', nonce, 'match_aaa') === computeCommit('4821', 1, 'host', 'rock', nonce, 'match_bbb')`。
   - **修復**：`createMatchState` 產生獨立 `matchId` 並於 `start_match` / `start_rematch` 同步；`computeCommit` 與 `verifyReveal` 強制納入 `matchId`。
2. **[P0] `validateSyncedMatch` 未依 `history` 重算比分與勝者（惡意房主可偽造比分）**
   - **根因**：原本僅檢查既有 `history` 前綴相符，未從完整 `history` 重算 `hostWins`/`guestWins`/`draws` 與 `target_reached` 達標條件。
   - **重現**：送出 `history` 僅 1 局卻帶 `hostWins: 3, status: 'finished', winner: 'host'` 或進行中 `hostWins: 2` 的 `sync_state`。
   - **修復**：`validateSyncedMatch` 逐局驗證 `hostMove`/`guestMove`/`outcome` 並重算三項計數與達標條件，不符即整包拒絕。
3. **[P1] `agree` / `start_match` 未校驗雙方約定指紋一致性**
   - **根因**：房客同意約定時未回傳 `contractFingerprint`。
   - **修復**：`agree` 與 `start_match` 皆附帶 `contractFp: E.contractFingerprint(pendingContract)`，不符即拒收。
4. **[P2] 結算頁「共 1/{n} 局通過 SHA-256 驗證」第二個 `{n}` 未替換**
   - **根因**：`app.js` 使用 `.replace('{n}', ...)` 僅替換第一個佔位符（由實機瀏覽器 E2E 發現）。
   - **修復**：三處（結算頁、複製文字、PNG 證明圖）全數改為 `.replaceAll('{n}', ...)`。

（註：本輪測試期間 M11 突變體初次存活，揭露測試集漏測「進行中 `status='playing'` 偷改 `hostWins`」案例，已於 `tools/audit-rps.mjs` 補齊並達成 12/12 全數擊殺。）

## 3. 現有純前端 P2P 架構的公平性邊界（誠實揭露）

- **密碼學真正保證的公平性**：在對方揭露前無法反推出拳（128-bit 隨機 `nonce` + SHA-256）；承諾後無法偷偷換拳；無法跨房、跨場（再戰）、跨局、跨角色重放舊封包；無法透過偽造 `sync_state` 竄改已驗證歷史與約定條款。
- **純前端無第三方裁判架構無法徹底消除的限制**：
  1. **最後一步拒不揭露（Abort / Quit-on-Lose）**：當一方先收到對手 `reveal` 發現自己輸了而立刻惡意拔網線不送自己的 `reveal`，純 Commit-Reveal 無法強迫對方完成揭露。本系統以「10 秒 Reveal 逾時告警＋異常紀錄結算卡」處理，不讓惡意方白拿勝場。
  2. **無公證伺服器的斷線歸責**：若兩端斷線，只能依我方網路與信令狀態誠實呈現「你的網路中斷」或「對手逾時 30 秒未回應（非主動認輸）」，無法做法律級責任仲裁。
  3. **無帳號身分的 4 碼房號**：4 碼房號為便於口頭報號設計，無登入驗證；若第 3 人輸入房號僅會進入唯讀觀戰，無法干擾比賽。

## 4. 一鍵重跑全部測試指令

```powershell
Set-Location -LiteralPath 'C:\projects\webApp\rock-paper-scissors'
node .\tools\offline.mjs; node --test .\tools\verify.mjs .\tests\rps.test.mjs; node .\tools\audit-rps.mjs; node .\tools\audit-mutation.mjs
```
