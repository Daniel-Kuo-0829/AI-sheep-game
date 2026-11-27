# 《角鳴秘林》STEP 12 整合紀錄

> 程式整合紀錄。已執行 Vite production build；開發者已回報瀏覽器可載入。以下玩法細項仍是程式碼盤點結果，完整遊玩尚待 STEP 13，不把頁面可載入誤記為玩法驗收通過。

## 已整合

- `src/main.js` 啟動 Phaser 4／Arcade Physics／Vite 單場景遊戲，邏輯視窗 960×640，Scale FIT。
- `src/game/ForestSurvivorScene.js` 在開始與難度選單、10 波戰鬥、波末經驗升級與商店、勝敗結算間管理流程。
- `config/game-balance.json` 是核心數值來源，場景以 JSON import 讀取玩家、敵人、Boss、升級、波次與生成設定。
- 正式視覺採 Phaser Graphics：羊主題角色、三種狼人、兩位 Boss、森林地面、樹木／岩石、彈幕、箭矢、精華、HUD 與戰鬥提示；清單見 `config/asset-manifest.json`。
- 戰鬥效果包括敵方攻擊預警、半月揮砍、Boss 震波及遠程魔彈、命中粒子、精華收集回饋、玩家環形掃射、小首領進化提示。
- 本次依確認的 VFX 規格將主動能力環波改成黃色；自動彈幕命中取消鏡頭震動；預設鏡頭震動降至 65%，V 鍵可完全關閉；玩家無敵期以固定金色輪廓提示，避免高頻交替閃色。
- 波間升級選擇保留 1/2/3 鍵和滑鼠操作；商店以 1/2/3 購買、Space 進入下一波；R 可重新開始。
- 商店新增 D 刷新：每個波間商店首次消耗 1 精華，每次刷新費用再加 1，進入新商店重置；購買最大生命升級時目前生命同步增加相同數值。
- 更新後的 README 啟動與操作說明已同步。

## 程式盤點及建置

- `npm.cmd run build`：成功；Vite 產生遊戲及概念展示頁。
- `config/image-generation.json`、`config/vfx-generation.json`、`config/asset-manifest.json`、`config/game-balance.json`、`PROGRESS.json`：JSON 可解析。
- 沒有加入新依賴或未核准的付費 API。遊戲素材以即時向量圖形存在程式中；不建立假的圖片檔或 sprite sheet。

## 尚待 STEP 13 實際檢查

- Codex 執行環境無法自行連接本機伺服器，因此尚未完成畫面檢查；開發者另行回報瀏覽器可載入。
- 實際操控 WASD、Space、滑鼠和 1/2/3，逐一遊玩波間流程、升級、商店、玩家死亡、重新開始、小首領進化與最終首領勝利。
- 核對碰撞範圍、遊戲內顯示尺寸、箭矢和敵方預警讀取性、減震狀態文字及不同難度下的實際節奏。
- Phaser bundle 約 1.37 MB 未壓縮，Vite 顯示單 chunk 超過 500 kB 的提醒；目前為 non-blocking build warning，仍需視裝置載入體驗決定是否拆分。
- 受傷無敵時間目前按場景更新次數計算，非以毫秒累計；刷新率會影響實際時間，建議在 STEP 13 驗收後改成 delta 計時或明確保留為更新 tick 規則。

## 狀態

STEP 12 的程式與設定整合完成，production build 成功，且開發者回報遊戲可載入。畫面檢查及實際玩法結果一律留待 STEP 13 記錄。
