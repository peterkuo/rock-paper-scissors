# rock-paper-scissors 接手紀錄

## 目標與使用情境
- **防作弊猜拳（Anti-Cheat Rock Paper Scissors）**：零依賴、純靜態離線可用之 SHA-256 Commit-Reveal P2P 猜拳工具，支援 QR Code 開房、快速猜拳／正式約定（讓分、限時、賭注條款）、同機雙人交接遮罩、單人練習、觀戰與 PNG 結算證明卡。
- **適用裝置**：全裝置（手機直向／橫向優先，兼顧平板與桌面滑鼠／鍵盤）。無須實體鍵盤與 Siri 捷徑；多份主畫面安裝無特殊需求。

## 當前版本與 v007 重點更新（2026-12-27 Wave 3 底線修繕）
- **目前版本**：`v007`（已封存 `v006` 至 `history/v006.html` 並重建 `offline.html`）。
- `copyText()` 原生 `window.prompt()` 改為內嵌 `<dialog id="copyFallbackDialog">`（置於 `#helpDialog` 之後，保留 `#helpDialog` 為首位 `<dialog>`，提供唯讀文字框自動選取）。
- `app.js` 全部 9 處 `.replace('{n}', ...)` 改為 `.replaceAll('{n}', ...)`（R128/R149）。
- 驗證結果：`verify.mjs` + `tests/rps.test.mjs` 22/22 PASS、`audit-rps.mjs` 11/11 PASS、`stability-lint` 0 error（10 warn）、`stability-smoke` 8/8 PASS。

## 前版紀錄（v006｜2026-12-26）
- **目前版本**：`v006`（依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 校準，並重建離線單檔 `offline.html`）。
- **手機直向熱區壓縮（#viewArena）**：`<720px` 直向螢幕改為緊湊橫向三欄舞台（`self | VS | opp`，`.hand-orb` 縮小至 `68×68px`），讓比分、雙方狀態、出拳網格（`#moveGrid`）與鎖定鍵（`#lockMoveBtn`）在 `390×844` 首屏內免捲動即可完成操作。
- **快速猜拳真一鍵開戰**：`startOnlineHost` 與 `handleOnlineMessage` 改依 `E.requiresAgreement(pendingContract)` 分流；「快速猜拳」模式連線後直接帶 `autoStart` 進入 `#viewArena` 跳過 `#viewAgree` 合約頁（並支援房客暱稱同步），僅「正式約定（BoN／限時／讓分／賭注）」顯示合約確認頁。
- **高風險破壞鍵兩段式防誤觸**：`#forfeitBtn`（認輸）與 `#leaveArenaBtn`（離開）改為 3 秒兩段式確認（首次點擊切換為「確定認輸？」／「確定離開？」並套用 `.is-armed` 高亮，3 秒內再點才執行），18 語系同步補齊 `confirmForfeitBtn`、`confirmLeaveBtn` 與 `kbHint`。
- **清零殘留 UI Emoji 與介面去雜訊**：將 `#presetQuickBtn`、`#presetFormalBtn`、`.trust-pill`、`#lockMoveBtn`、`#timerPill`、`#joinPreviewBanner`、`#proofVerifyFoot`、PNG 結算畫布及全部 18 語系文案中的 `⚡⚖️🔒⏱⚔️🏆⚠️⏳👀` 全面替換為統一細線 SVG／Canvas 向量繪製；移除舞台常駐 `#selfCommitTag`/`#oppCommitTag`（SHA-256 指紋收整於 `#verifyBadge` 點擊展開）；將 `#autoRotateToggle` 移入「？」說明視窗，桌面出拳列補上低調鍵盤提示 `1–3 · ← → · Enter`；單人練習分頁隱藏 `#nicknameRow`；`#joinCodeInput` 補上 `Enter` 送出監聽。
- **結算圖直傳分享（Web Share Level 2 `files`）**：抽出共用 `renderProofCanvasBlob()`，`#shareProofBtn` 優先檢查 `navigator.canShare({ files: [file] })` 直接分享含紅印與小 QR Code 之 PNG 圖檔，不支援時平滑降級為純文字＋乾淨網址分享。
- **驗證與測試結果（v006）**：
  - `node --test tools/verify.mjs tests/rps.test.mjs`：**22 / 22 PASS**
  - `node tools/audit-rps.mjs`：**11 / 11 PASS**
  - `node tools/audit-mutation.mjs`：**12 / 12 KILLED (100%)**
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs rock-paper-scissors`：**PASS（0 error, 0 warn）**
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs rock-paper-scissors`：**PASS（5/5 gates）**

## 前版紀錄（v005｜2026-12-25）
- **目前版本**：`v005`（已封存 `v004` 至 `history/v004.html` 與 `history/index.json`；對齊 `webapp-kit` `d6540e5` 最新規範）。
- **四層知識庫與交接規範**：新建 [docs/KNOWLEDGE.md](./KNOWLEDGE.md)（願景／憲法／真人原話 → 技術真相與決策依據 → 核心決策與踩坑 → 近期收件區，壓縮 ≤ 150 行），同步對齊 [AGENTS.md](../AGENTS.md)。
- **R053 分享按鈕（`main` 歸類）**：本工具屬成果／互動／帶參數型，於**大廳底部**（`.lobby-share-row` `#shareAppBtn`）與**結算證明卡**（`.proof-actions` `#shareProofBtn`）新增分享按鈕，優先呼叫 `navigator.share`，不支援時降級複製乾淨正式網址（不含 `?room=` 或 `#` 私密參數）並顯示約 `1.8s`、不擠動版面的 `fixed` Toast；18 語系全數補齊 6 條新文案（`shareAppBtn`、`shareProofBtn`、`copiedShareLink`、`unexpectedError`、`reloadAppBtn`、`resetSettingsBtn`）。
- **穩健性底線（防禦性前端）**：
  - 偏好設定改為帶 `schemaVersion: 1` 的 JSON 儲存（`rps_prefs`），所有讀寫包 `try/catch`，相容遷移舊鍵（`rps_lang`、`rps_nickname`、`rps_auto_rotate`），讀到損毀 JSON 安全降級不白屏。
  - 新增全域 `error` / `unhandledrejection` 逃生出口（`#errorBanner`，正常時完全隱藏），提供「重新載入」（`history.go(0)`，通過 `offline.html` 靜態規範）與「重設設定」自救。
  - 修復 `site.js` 舊範本 `canApplyUpdate()` 誤參考未定義 `count` 之靜默例外，改接 `window.rpsCanApplyUpdate()`（對局中不中斷重載，同時保留既有單元測試相容）。
- **Design Tokens、無障礙與 UI 打磨**：
  - 統一 `:root` Design Tokens（`--bg`、`--surface`、`--ink`、`--accent`、`--line`、`--radius`、`--tap-min: 44px`），強化 `--muted`、`--warn`、`--win`、`--lose` 與 `.brand .byline` 對比達 WCAG AA（≥ 4.5:1）。
  - 主要互動觸控目標（頂部語系／`?`、分頁、輸入框、預設鈕、約定膠囊、輪換與自動洗牌、分享、說明視窗按鈕與連結）統一 ≥ `44×44px`；補齊全域 `:focus-visible` 並加大 `.move-grid` 內距避免焦點框被裁切；補齊等寬數字 `tabular-nums` 與完整 `@media (prefers-reduced-motion: reduce)`。
  - 補齊快捷鍵 `?` 開說明（避開輸入框與修飾鍵，保留 `Esc` 關彈窗與 `Ctrl/⌘+S` 存離線單檔）；補齊 `rotateMovesBtn` `title` 在地化；補齊 Open Graph meta 標籤（`og:type`、`og:title`、`og:description`、`og:url`、`og:image`）。
  - 視覺複檢修正：新增 `.status-note:empty { display: none; }` 消除主卡片底部 30px 多餘空白，並微調窄版（`≤ 420px`）分頁與預設鈕內距字級。
- **GitHub Actions CI 與煙霧測試腳本**：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（執行 `verify.mjs`、`tests/rps.test.mjs`、`audit-rps.mjs`、`audit-mutation.mjs`、桌面／手機無頭瀏覽器煙霧測試及 Pages 部署後查核）。

## 既有核心特色（v004 延續）
- **防實體偷窺橫向輪換**：每局開局（與同機雙人揭開遮罩時）隨機全洗牌（6 種排列必異於上一局），支援 FLIP 橫向動畫、左右滑動、方向鍵 `←`/`→` 與跟隨視覺槽位的 `1/2/3`；預選未鎖定時舞臺大圓盤僅顯示待定圓環。
- **明快極簡線條 SVG**：統一 `64×64` 內嵌幾何線稿 SVG 取代 Emoji，同步舞臺、歷史列、結算列與 PNG 結算證明圖。

## 驗證與測試結果（v005）
- `node --test tools/verify.mjs tests/rps.test.mjs`：**22 / 22 PASS**（含 18 語系完整度、`offline.html` 同步、`sw.js` 快取隔離、GoatCounter、`history/v004.html` 與 `history/index.json` 歸檔驗證）。
- `node tools/audit-rps.mjs`：**11 / 11 PASS**（27 組窮舉、75 場讓分、5,000 場隨機、9,561 次狀態機轉移、713 項密碼學與安全測試）。
- `node tools/audit-mutation.mjs`：**12 / 12 KILLED (100%)**。
- 無頭 Edge CDP 煙霧測試（涵蓋 `1280×800`、`390×844` 中／英文、`844×390` 橫向、`file:///.../offline.html`）：**9 / 9 PASS**（0 `console.error`、0 `pageerror`、0 HTTP≥400、0 水平溢位；確認 `v005`、Open Graph、`?`/`Esc` 快捷鍵、R053 分享降級複製乾淨網址＋1.8s 不擠動版面 Toast、`rps_prefs` `schemaVersion: 1` 重整還原、損毀 JSON 降級、單人 BO1 至結算卡與 `#shareProofBtn`、離線單檔同機雙人遮罩與 `unhandledrejection` 錯誤逃生出口）。
- 待實機驗證項目：iOS Safari / Android Chrome 主畫面安裝、實體觸控滑動與雙人面對面 WebRTC 實測。

## 常用指令
```powershell
Set-Location -LiteralPath 'C:\projects\webApp\rock-paper-scissors'
node .\tools\prepare-preview.mjs
node --test .\tools\verify.mjs .\tests\rps.test.mjs
node .\tools\audit-rps.mjs; node .\tools\audit-mutation.mjs
node .\tools\preview.mjs 4173
```

## 發布與正式網址
- **GitHub 儲存庫**：`https://github.com/peterkuo/rock-paper-scissors`（分支 `main`）
- **正式網址**：`https://peterkuo.github.io/rock-paper-scissors/`
- **公開目錄**：`https://peterkuo.github.io/webApps/`（本次依協調者安排未改寫公開清單，待批次同步）
- **統計**：GoatCounter（`taione`，僅計正式站 `/rock-paper-scissors/`，離線與預覽不計數）。
