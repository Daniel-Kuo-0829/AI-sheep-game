# Skills Registry

狀態依本機檢查與上游說明記錄。尚未安裝或未實測的能力不視為可用。

| Skill / 套件 | 來源 | 安裝狀態 | 驗證結果 | 適用階段 |
|---|---|---|---|---|
| game-feel | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | 已安裝於 `.agents/skills/game-feel` | `SKILL.md` 與 `references/feedback-recipes.md` 已閱讀；依 Phaser 採用離散事件回饋、降低鏡頭震動、取消自動彈幕命中的震屏及以穩定輪廓取代受傷閃爍；仍需遊戲畫面驗收 | STEP 05、STEP 09、STEP 12 |
| game-ui-ux | 同上 | 已安裝於 `.agents/skills/game-ui-ux` | `SKILL.md` 存在；遊戲內介面能力待驗證 | STEP 02、STEP 06、STEP 12 |
| level-design | 同上 | 已安裝於 `.agents/skills/level-design` | `SKILL.md` 存在；依本遊戲單地圖範圍適用性待驗證 | STEP 04、STEP 05 |
| procedural-gen | 同上 | 已安裝於 `.agents/skills/procedural-gen` | `SKILL.md` 存在；執行能力待驗證 | STEP 05、STEP 10 |
| shader-programming | 同上 | 已安裝於 `.agents/skills/shader-programming` | `SKILL.md` 存在；Phaser 相容性及實際效果待驗證 | STEP 09、STEP 12 |
| pixelfx | [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | 已安裝 Skill 至 `.agents/skills/pixelfx` | `SKILL.md` 已閱讀；上游將它描述為 Claude Code Skill，與 Codex 通用格式相容但仍需實測。安裝器標示 High Risk，現階段不執行 Skill 命令；MIT 程式庫及字型 NOTICE 各自適用 | STEP 09、STEP 10 |
| Agent Sprite Forge（含 generate2dsprite、generate2dmap、generate2dmedia、video2dsprite、codeart2d 等配套技能） | [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) | 已選取並複製配套 Skills 至 `.agents/skills` | 安裝器列為 Codex universal。Windows 上 `python.exe` 無法執行、`py` 未安裝、`ffmpeg` 不在 PATH；圖片/影片加工能力未驗證 | STEP 07–10 |
| setup-matt-pocock-skills、grill-with-docs、improve-codebase-architecture | [mattpocock/skills](https://github.com/mattpocock/skills) | 已安裝至 `.agents/skills` | SKILL.md 已檢查。setup 會改寫規格及詢問 issue tracker；其預設流程與本課程既定流程有差異，使用前須限制範圍。其餘技能依觸發情境使用 | STEP 02–05、STEP 12 |

## 環境檢查

- Node.js：`v26.13.1`。
- npm：`11.20.0`（透過 `npm.cmd` 執行；PowerShell 的 `npm.ps1` 受執行原則限制）。
- Git：`2.56.1.windows.1`。
- 使用者 Codex Skills 目錄目前只看到 `.system`；專案 `.agents/skills` 尚未建立。
- `npx skills@latest` 已依清單從三個上游 GitHub 儲存庫安裝所選 Skills；安裝器的風險評估為 PixelFX High、其他項目未見 High 標示。
- 本機 `python.exe` 無法啟動、`py` 不存在、`ffmpeg` 未安裝或不在 PATH；Agent Sprite Forge 的 Python 圖片加工流程目前不可用。
- 本次工具清單未提供內建 `image_gen` 工具；尚未呼叫任何付費 API。
