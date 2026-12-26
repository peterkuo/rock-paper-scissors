# 產品評審團審查意見：`rock-paper-scissors`

> 修繕進度：已於 v006 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**79 / 100**（🟡 75-89 堪用待打磨）｜美學 80 · 介面合理性 72 · 極簡 74 · 傳播 84 · 護城河 88
> 一句總評：密碼學防作弊核心與防偷窺洗牌極具巧思，但手機直向舞台過高擠壓出拳區、快速對決強卡合約頁、認輸鍵零防呆且介面殘留 Emoji 與 SHA 雜訊。

---

## 1. 一句總評與五維短評

> **一句總評：** 密碼學防作弊核心與「防實體偷窺洗牌」打磨得極有巧思，卻敗在把對戰舞台堆得過高擠掉手機拇指操作區、快速對決硬卡一層合約確認頁，以及滿臉工程師雜湊與殘留 Emoji 的介面細節。

| 評審維度 | 分數 | 一句短評 |
|---|---:|---|
| 🎨 美學與視覺設計 | **80** | 無印紙感配色與 `64×64` 幾何線稿 SVG 質感出色，但預設鈕與主 CTA 殘留 `⚡⚖️🔒⏱⚔️` 等系統 Emoji 破功，視覺語彙分裂。 |
| 🖐️ 介面合理性與人體工學 | **72** | `390×844` 手機直向對戰舞台把出拳按鈕擠到螢幕底緣之外，且 `.arena-footer` 的「認輸／離開」零防誤觸一按即毀局。 |
| ✂️ 80/20 極簡與 KISS | **74** | 進階讓分已收折值得肯定，但「快速猜拳」仍強制走合約確認頁、大廳常駐暱稱與說明折疊，對戰區還夾帶自動洗牌開關與 `SHA` 字串。 |
| 🚀 病毒傳播與分享力 | **84** | 邀請連結預覽賭注、掃碼觀戰與帶紅印＋QR 的 PNG 結算憑證極具話題性，唯獨 `#shareProofBtn` 沒直傳 PNG 圖檔（Web Share `files`）太可惜。 |
| 🛡️ 差異化與技術護城河 | **88** | 純 JS SHA-256 Commit-Reveal（連 `file://` 都能跑）＋防偷窺 FLIP 橫向洗牌＋斷線三態歸責，在同類小遊戲中建立真實可驗算護城河。 |

**綜合評分：79 / 100（🟡 75–89 堪用待打磨）**

---

## 2. 七問直擊

### Q1. 賣點是什麼？誰在什麼情境下最受益？
- **核心賣點：** 「免登入、免伺服器、有憑有據的現場／線上公平猜拳裁決器」——靠 SHA-256 Commit-Reveal 消滅慢出與反悔，靠合約條款與紅印 PNG 結算卡讓「輸了請飲料／洗碗」賴不掉。
- **最受益情境：**
  1. **遠端聊天室或語音打賭（誰買單、誰值班）**：傳一串含賭注預覽的 `?room=` 連結，兩邊鎖拳再揭曉，誰都沒辦法偷看結果才出拳。
  2. **面對面同桌／同機對決**：開「同機雙人」交接遮罩或開「自動隨機洗牌」防眼角餘光偷瞄手指位置。
- **定位矛盾處：** 賣點明明主打「1 tap 即決」，實作卻把「正式約定合約流程」強行套在所有線上對戰頭上，讓 80% 只是想立刻猜一拳的人被迫像簽借據一樣走完確認流程。

### Q2. 操作方式與介面配置合理、最佳化了嗎？
這正是本案扣分最重的地方，實際程式碼暴露了四個明顯痛點：
1. **手機直向首屏動線倒掛（#viewArena）：** 在 `390×844` 螢幕上，頂部列 ＋ `.scoreboard-card` ＋ `.stage-card`（上下兩顆 `104×104px` 大圓盤 `#oppHand` / `#selfHand` ＋ 中央 `#stageCenter` 約佔 ~400px）疊在 `#movePicker` 上方，導致高頻拇指區（`#moveGrid` 與 `#lockMoveBtn`）直接被推到螢幕最底邊甚至捲軸外；若在 iOS Safari 或 LINE 內建瀏覽器開啟，選拳鎖定還得先往下滑。
2. **高風險破壞鍵零防呆（`.arena-footer`）：** `#forfeitBtn`（認輸）與 `#leaveArenaBtn`（離開）緊貼在 `#lockMoveBtn` 正下方，但 `app.js` 點擊即執行 `E.applyForfeit()` 進結算或 `teardownSession()` 拆房——**沒有二次確認、沒有長按、沒有 Undo**。五戰三勝打到最後一局手滑點到「認輸」，紅印結算卡直接判對方勝出。
3. **快速模式強插多餘頁面（`startOnlineHost` / `handleOnlineMessage`）：** `engine.js` 明明寫好了 `E.requiresAgreement(contract)`，卻只用來決定對戰頁是否隱藏 `#arenaContractDetails`；線上連線一建立，不管是不是「快速猜拳」，房主與房客一律被送進 `#viewAgree` 看著四行預設條款按「同意並開始」，多出 2 次點擊與等待交握的空轉。
4. **桌面與鍵盤流半調子：** 對戰區支援 `1`/`2`/`3`、`←`/`→`、`Enter` 與 `?` 很棒，但畫面上完全沒有任何按鍵提示，一般桌機玩家根本無從得知；而大廳的 `#joinCodeInput` 輸入 4 碼房號按 `Enter` 並不會觸發 `#joinRoomBtn` 送出。

### Q3. KISS 了嗎？最簡了嗎？
**還沒，現況大概只做到「七成簡潔」。**
- **大廳（`#viewLobby`）多餘負荷：** 預設「線上開房」一進來就有 4 個模式分頁 ＋ `#nicknameInput`（連單人練拳 `#tabSolo` 都要掛著一個「你的暱稱」欄位） ＋ 2 顆預設膠囊 ＋ 主按鈕 ＋ `.trust-pill`（防作弊原理折疊） ＋ `#shareAppBtn`。首屏既然目標 1 秒開戰，`.trust-pill` 屬於低頻信任說明，應該收進「？」說明視窗，或只在「？防作弊」小字連結開啟；`#nicknameInput` 在單人練習時也應隱藏。
- **對戰區（`#viewArena`）夾帶設定與工程師腔：**
  - `.picker-toolbar` 把 `#autoRotateToggle`（「自動洗牌位置」）這種整場開一次就好的偏好設定，塞在每一局出拳的正上方跟 `#rotateMovesBtn` 搶拇指空間。
  - `#selfCommitTag`、`#oppCommitTag` 直接在兩顆手勢圓盤下印出 `SHA 8f3a1c2d…`；`#agreeFingerprint` 印著協定雜湊 ID。一般人想猜個拳決定晚餐吃什麼，看到滿螢幕 `SHA` 碼只會覺得像區塊鏈工程測試頁——這些雜湊應收在 `#verifyBadge`（「✓ 已透過密碼學驗證」點開才看明細）裡，不該常駐在主視覺舞台上。

### Q4. 有達到預期的目標嗎？
- **密碼學與防呆底線：超標達標。** 從 `AUDIT_REPORT.md` 與 `engine.js` 可見：補齊了 `matchId` 防再戰重放、`validateSyncedMatch` 逐局重算防惡意房主偽造比分、`contractFp` 雙向指紋校驗、`rps_prefs` schema v1 容錯、全域錯誤逃生出口，工程品質在靜態小工具裡非常頂尖。
- **產品體驗落差（對照 README）：**
  1. README 宣稱「⚡ Quick RPS: 1 tap to create a room & QR code for instant single-round decisions」，但實際上連線後還卡了一頁 `#viewAgree`，不夠「instant」。
  2. README 主打 P2P 隨時掃碼對戰，但 `pvp.js` 僅配置公開 PeerJS Cloud 信令（`0.peerjs.com`）與 Google/Cloudflare **STUN**（無 TURN 中繼）。兩支手機在 4G/5G CGNAT 或公司 Wi-Fi 面對面實戰時，WebRTC 穿牆失敗率不低，容易卡在「正在建立點對點連線」直到逾時。

### Q5. 有更好的做法嗎？
1. **快速模式跳過合約確認頁，做到真・一掃即打：** 檢查 `!E.requiresAgreement(pendingContract)` 時，`hello` 直接帶出開局或自動進入 `#viewArena`，只在「正式約定（BoN／限時／讓分／賭注）」才顯示 `#viewAgree`。
2. **手機直向改為「上精簡戰況＋下固定出拳匣」：** 把 `#oppSlot` 與 `#selfSlot` 在小螢幕並排橫列（精簡成左右兩顆 `68px` 圓盤＋中央小 `VS`），整個 `.stage-card` 高度立刻從 ~400px 壓縮到 ~165px，讓 `#moveGrid` 與 `#lockMoveBtn` 穩穩落在單手拇指免捲動熱區內。
3. **全面清零 UI Emoji＋直接分享 PNG 圖檔：** 把 `⚡⚖️🔒⏱⚔️` 全部換成既有風格的細線 SVG（就像你們已經為石頭剪刀布做的那樣），並在 `#shareProofBtn` 優先使用 `navigator.canShare({ files: [pngFile] })` 直接把紅印結算圖傳進 LINE／群組。

---

## 3. 六大評審犀利點評

- **🎨 美學與視覺總監：** 「剪刀石頭布三枚幾何線稿與紅印 PNG 憑證非常有無印良品＋司法公證書的反差美，但 `#presetQuickBtn` 的 `⚡`、`#lockMoveBtn` 的 `🔒` 跟 `#timerPill` 的 `⏱` 一出現，就像高檔和紙筆記本上貼了免費卡通貼紙，必須徹底替換成統一線寬 SVG。」
- **🖐️ 互動與介面合理性審查員：** 「手機直向時 `.stage-card` 獨佔半個螢幕，把真正的戰場 `#moveGrid` 和 `#lockMoveBtn` 擠到畫面邊緣；更致命的是 `.arena-footer` 的 `#forfeitBtn` 就在鎖定鍵下方幾十像素，誤觸一秒認輸還直接產出證據圖，這在產品體驗上是 P1 級地雷。」
- **✂️ 80/20 減法極簡師：** 「為什麼出拳每一局上面都要擺一個『自動洗牌位置』切換開關？為什麼猜拳中途兩邊圓盤底下要一直掛著 `SHA 9d12ab3c…`？把設定收進『？』或僅留一顆純圖示洗牌鈕，把雜湊放進可點開的 `#verifyBadge`，畫面立刻乾淨 30%。」
- **🚀 病毒傳播與分享顧問：** 「結算憑證內建紅色驗證章＋小 QR Code 是極高明的自然裂變設計，但 `#shareProofBtn` 卻只呼叫 `navigator.share` 傳文字跟首頁網址——誰想在群組分享純文字說自己贏了？直接把 Canvas 轉成的 `File` 丟進 Web Share API，一鍵發圖到 LINE 才是真正的病毒引爆點。」
- **😈 魔鬼代言人：** 「你們花了九牛二虎之力做 128-bit nonce 與突變測試，但現實中兩個人用 4G 網路開房掃碼，只要碰上電信商對稱型 NAT，沒有 TURN 伺服器的 `pvp.js` 連連線都連不上，最後還是乖乖切回『同機雙人』或直接用嘴巴喊『剪刀石頭布』。」
- **🎯 領域／目標族群專家：** 「對跟朋友打賭誰洗碗的人來說，這套系統有『立據』的儀式感非常對味；但如果只是喝飲料想三秒猜一次，誰要看『約定條款：單局自由、平手重猜、無時間限制』還要點同意？把快速與正式兩條路真正切開，這款工具才會從科技玩具變成日常決策工具。」

> **⚡ 評審團觀點衝突處：**
> - **✂️ 極簡師 vs 🎯 領域專家（信任機制的可見度）：** 極簡師主張將大廳的 `.trust-pill`（「防作弊如何運作？」）與舞台上的 `#selfCommitTag` 全數移入「？」或摺疊，讓主畫面只剩玩法；領域專家則認為「防作弊」是本產品唯一存在的理由，若首屏完全不解釋「為什麼無法偷看慢出」，新用戶掃碼進來會以為這只是畫風比較樸素的普通猜拳。**折衷解：** 保留大廳 1 句極短信任提示或可點開小標籤，但徹底移除舞台區即時顯示的 `SHA` 碼，統一收進結算／回合驗證徽章點擊展開。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **【P0｜極低成本×超高體感】修復手機直向摺疊線、幫危險鍵加防呆、快速模式免進合約頁**
   - **哪裡改：**
     - `style.css`（手機預設版面）：將 `.stage-card` 改為橫向緊湊三欄（`self` | `VS` | `opp`，`.hand-orb` 縮小至 `68×68px`），讓整個 `#viewArena` 在 `390×844` 免捲動即可同時看見比分、雙方狀態與 `#moveGrid` ＋ `#lockMoveBtn`。
     - `app.js`（`startOnlineHost` / `handleOnlineMessage`）：當 `!E.requiresAgreement(pendingContract)` 時，直接發送/進入 `beginMatch` 跳過 `#viewAgree`。
     - `app.js`（`#forfeitBtn` / `#leaveArenaBtn`）：改為兩段式確認（首次點擊變換文案為「確定認輸？」／「確定離開？」並於 3 秒後復原）或內嵌確認列，杜絕手滑毀局。
   - **為什麼爽：** 立刻解決手機玩起來要上下滑動、快速猜拳多卡一關、以及手滑按到認輸的三大實戰痛點。

2. **【P1｜中低成本×高視覺統一與去雜訊】清光殘留 Emoji、收斂出拳工具列與工程雜湊**
   - **哪裡改：**
     - `index.html`、`locales.js`、`app.js`：將 `#presetQuickBtn`（`⚡`）、`#presetFormalBtn`（`⚖️`）、`.trust-pill`（`🔒`）、`#lockMoveBtn`（`🔒`）、`#timerPill`（`⏱`）、`#joinPreviewBanner`（`⚔️`）、`#proofVerifyFoot`（`🔒`）及 PNG 畫布上的 `⚖️`／`🔒`／`⏱`，全面改用與 `ui-ico` 同套 `stroke-width: 2.2` 的純線條 SVG 與 Canvas 向量繪製（連 `verify.mjs` 檢查後可達成零 Emoji 污染）。
     - `index.html` `#movePicker` 與 `#viewArena`：將 `#autoRotateToggle` 移入「？」設定或對局開始前的設定項，`.picker-toolbar` 僅留低調精巧的 `#rotateMovesBtn`（或做在 `#moveGrid` 旁小按鈕）；隱藏舞台上常駐的 `#selfCommitTag` / `#oppCommitTag`，只保留 `#verifyBadge` 點擊展開看雙方完整 `SHA` 指紋。
     - `index.html` `#tabSolo`：切換至單人練習時同步隱藏 `#nicknameInput`；`#joinCodeInput` 補上 `Enter` 送出監聽。
   - **為什麼爽：** 整體介面視覺純淨度直接拉到精品級，對戰時視覺焦點 100% 回到出拳與勝負，不再像密碼學 Debug 畫面。

3. **【P2｜低成本×高傳播槓桿】`#shareProofBtn` 支援 Web Share 圖片直傳（Web Share Level 2 `files`）**
   - **哪裡改：** `app.js` `downloadProofPng()` 抽共用出圖函式 `renderProofCanvasBlob()`；點擊 `#shareProofBtn` 時先檢查 `navigator.canShare && navigator.canShare({ files: [file] })`，支援就直接帶出含紅印憑證與 QR Code 的 PNG 圖檔分享至系統分享表單，不支援再降級現有的純文字＋連結分享。
   - **為什麼爽：** 用戶打贏賭局後一鍵把「紅印公證 PNG 圖」貼進朋友群組，看到圖的人掃右下角小 QR 就能馬上開下一場，直接把單機下載轉化為真實社交裂變。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **「防實體偷窺橫向輪換＋預選不露餡」機制：** `.move-grid` 支援每局隨機全洗牌（必異於上局）、FLIP 橫向位移動畫（尊崇 `prefers-reduced-motion`）、左右滑動輪換與跟隨視覺槽位的 `1/2/3` 快捷鍵，且未鎖定前 `#selfHand` 只顯示中性的 `pending` 待定環——這套設計真正解決了現場並肩玩猜拳會被瞄到手指位置的痛點，極具獨創性。
2. **純 JS FIPS 180-4 SHA-256 ＋ 嚴格對戰不信任驗證鏈：** 不依賴 `crypto.subtle`（連 `file://` 與非 HTTPS 區網都能運作），Commit 綁定 `roomCode|matchId|round|role|move|nonce`，且 `validateSyncedMatch` 逐局重算分數與合約指紋，還配有 12/12 全殺突變測試護航，工程可靠性極高。
3. **不栽贓對手的「三態斷線公平歸責」與紅印 PNG 結算卡：** 區分我方離線、對手 30 秒重連寬限期、與強制中斷異常標記；搭配自繪紅印章＋賭注橫幅＋小 QR Code 的結算圖，情緒價值與公信力兼備。
4. **雙層漸進式合約＋同機遮罩＋8 人唯讀觀戰：** 不需伺服器就做到「先簽約再出拳」、不洩漏未揭曉拳種給觀戰者，與單人離線可驗證整個 Commit-Reveal 流程的設計非常完整。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> 以下是給本案開發窗口的討論起手式（先討論確認再依序排程，暫勿直接動檔）：
>
> 「請依 `docs/REVIEW.md` 審查建議，先就以下四點與我對齊取捨後再進行 `v006` 改版：
> 1. **手機直向熱區壓縮（#viewArena）：** 在 `<720px` 直向螢幕，是否把 `.stage-card` 改為左右精簡並列（`68px` 圓盤＋中央小 `VS`），確保比分、舞台與 `#moveGrid`／`#lockMoveBtn` 在 `390×844` 一屏內免捲動直接可用？
> 2. **快速猜拳真一鍵開戰：** `startOnlineHost` 與 `handleOnlineMessage` 改用既有的 `E.requiresAgreement(pendingContract)` 判斷，當選擇「快速猜拳」時直接跳過 `#viewAgree` 進 `#viewArena`，只在正式約定（BoN／限時／讓分／賭注）才進入簽約畫面，是否同意？
> 3. **破壞鍵防誤觸與雜訊收斂：** `#forfeitBtn` 與 `#leaveArenaBtn` 改為兩段式防誤觸確認；移除 `#selfCommitTag`/`#oppCommitTag` 常駐雜湊字樣（統一收進 `#verifyBadge` 點擊展開）；將 `#autoRotateToggle` 移出每局出拳列，並清空所有 `⚡⚖️🔒⏱⚔️` UI Emoji 改用純線條 SVG／Canvas 繪製。
> 4. **結算圖直傳分享（Web Share `files`）：** `#shareProofBtn` 抽出共用 PNG 產生器，優先以 `navigator.canShare({ files })` 直接分享紅印結算圖檔，不支援再降級分享文字與乾淨網址。
> 請先評估上述 4 項對現有 `offline.html` 靜態規範、`locales.js` 文案及 `tools/smoke.mjs` 的影響並回覆確認。」
