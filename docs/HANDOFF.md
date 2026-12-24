# rock-paper-scissors 接手紀錄

## 目標與使用情境
- **防作弊猜拳（Anti-Cheat Rock Paper Scissors）**：零依賴、純靜態離線可用之 SHA-256 Commit-Reveal P2P 猜拳工具，支援 QR Code 開房、快速猜拳／正式約定（讓分、限時、賭注條款）、同機雙人交接遮罩、單人練習、觀戰與 PNG 結算證明卡。
- **適用裝置**：全裝置（手機直向／橫向優先，兼顧平板與桌面滑鼠／鍵盤）。無須實體鍵盤與 Siri 捷徑；多份主畫面安裝無特殊需求。

## 當前版本與 v004 重點更新（2026-12-25）
- **目前版本**：`v004`（規範查核基準 `webapp-kit` `b580bef6604c`）。
- **防實體偷窺「橫向旋轉／輪換位置」**：
  - 出拳區上方新增「自動輪換」開關（預設開啟，偏好存於 `localStorage` `rps_auto_rotate`）與「輪換位置」按鈕；並支援手機左右滑動（Swipe）與桌面方向鍵 `←` / `→` 橫向輪換，鍵盤 `1/2/3` 改為跟隨目前左／中／右視覺槽位。
  - 每局開局（含同機雙人「我準備好了」揭開遮罩時）自動做隨機全洗牌（6 種排列必異於上一局）；手動輪換則循環橫向位移一格。
  - 採用 FLIP 橫向平滑動畫（260ms，支援 `prefers-reduced-motion`），動畫期間防誤觸鎖定點擊，選中狀態跟隨原拳移動，且預選未鎖定時 `#selfHand` 顯示待定圓環（`pending`）不暴露拳種，消除斜看反光漏洞。
- **明快極簡線條 SVG 重塑**：
  - 以統一 `64×64` 內嵌幾何線稿 SVG（剪刀／多面卵石／折角紙＋淡色低彩度襯底）全面取代 Emoji，並同步線條化舞臺狀態（待選／思考呼吸點／預選／鎖頭）、歷史列、結算列與 Canvas PNG 結算證明圖（純文字複製改為在地化拳種文字）。
- **放大與響應式優化**：
  - 手機直向（`390×844`）：出拳圖示 `64px`、舞臺圓盤 `104px`，零溢位一屏操作。
  - 手機橫向（`844×390`）：左右雙欄並排，出拳圖示 `48px`、舞臺圓盤 `80px`，零溢位。
  - 桌面版（`1280×800`）：Arena 放寬至 `820px` 並改為左我右敵橫向對峙，出拳圖示 `84px`、舞臺圓盤 `144px`。
- **順手補齊共通規範**：補齊 `R042` 頂部 `v004 by TaiOne` 純文字署名與問號底部 `webApps` 公開清單連結（離線單檔自動剔除以符合單檔無外連規範），並加固 `#language` 最小寬度（`7.4rem`、`white-space: nowrap`）防截字；18 語系同步補齊新文案。

## 驗證與測試結果（v004）
- `node --test tools/verify.mjs tests/rps.test.mjs`：**22 / 22 PASS**（含 18 語系完整度、離線單檔、`sw.js` 快取隔離、GoatCounter、歷史歸檔驗證）。
- `node tools/audit-rps.mjs`：**11 / 11 PASS**（27 組窮舉、75 場讓分、5,000 場隨機、9,561 次狀態機轉移、713 項密碼學與安全測試）。
- `node tools/audit-mutation.mjs`：**12 / 12 KILLED (100%)**。
- 瀏覽器實機模擬 E2E（`http://127.0.0.1:4197/?lang=zh-TW`）：Console / Page Error = **0**；`390×844`、`844×390`、`1280×800` 皆 **0px 水平溢位**，出拳圖示／圓盤／防偷窺輪換／`localStorage` 持久化／同機雙人遮罩／結算頁／說明連結全數通過。
- 待實機驗證項目：iOS Safari / Android Chrome 主畫面實機觸控滑動與雙人面對面 WebRTC 實測。

## 常用指令
```powershell
Set-Location -LiteralPath 'C:\projects\webApp\rock-paper-scissors'
node .\tools\prepare-preview.mjs
node --test .\tools\verify.mjs .\tests\rps.test.mjs
node .\tools\audit-rps.mjs; node .\tools\audit-mutation.mjs
node .\tools\preview.mjs 4173
node .\tools\publish.mjs
```

## 發布與正式網址
- **GitHub 儲存庫**：`https://github.com/peterkuo/rock-paper-scissors`（分支 `main`）
- **正式網址**：`https://peterkuo.github.io/rock-paper-scissors/`
- **公開目錄**：`https://peterkuo.github.io/webApps/`
- **統計**：GoatCounter（`taione`，僅計正式站 `/rock-paper-scissors/`，離線與預覽不計數）。
