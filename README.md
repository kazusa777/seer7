# seer7 賽爾號圖鑑

# [**開啟圖鑑**](https://kazusa777.github.io/seer7/)

## 使用方式

- **精靈圖鑑**：按 `/` 聚焦搜尋欄，輸入名稱、序號或已收錄的外號。可依屬性、多型態及台服進度篩選。詳情頁可查看立繪、種族值、克制倍率、魂印和技能。
- **魂印名詞**：有匹配詞條時會自動展開解釋。點三色圓鈕依序切換紅色專屬名詞、綠色通用與時點名詞、藍色語法解釋，再按一次回到第一個有內容的分類。沒有內容的分類會跳過。
- **皮膚圖鑑**：以名稱或序號搜尋，也可從精靈詳情開啟相關皮膚。
- **刻印圖鑑**：依名稱、序號、系列或種類篩選。能力與全能刻印直接在卡片顯示最終數值、總和及角數，技能刻印顯示效果說明。
- **異常圖鑑**：直接在卡片上閱讀效果與說明。
- **巔峰圖鑑**可查詢台服、陸服的競技限制、專家禁用與大師點數，並管理陣容、體系和對位。

## 巔峰圖鑑使用與備份

首次進入會選取極度冰凌·阿克希亞（#4942），之後會回到上次選取的精靈。點選巔峰工具列的「備註」即可顯示或隱藏備註，隱藏不會刪除內容。

1. 選擇伺服器與模式，再點限制或點數篩選精靈。左右兩側的伺服器和模式同步切換。
2. 用「編輯精靈」修改定位、評級與備註。若 A 的劣勢對位是 B，B 的優勢對位也會列出 A。
3. 用「管理體系」整理成員與連線，或從精靈下方的體系直接進入編輯。
4. 個人修改保存在目前網站的瀏覽器儲存空間。換裝置、清除網站資料或從本機移到線上前，先按「備份」下載檔案，再到目標網站按「還原」。還原前請先備份目標網站的資料。

介面預設繁體中文，可切換簡體中文並記住選擇。發現資料有誤或功能異常，可透過深色模式左側的「問題與建議」聯絡 Discord @kazusa777。

## 部署到 GitHub Pages

本專案是已建置的靜態網站，可直接用 GitHub 網頁操作。若只是更新現有圖鑑，請跳到下方「更新流程」。

1. 開啟 [seer7 儲存庫](https://github.com/kazusa777/seer7)，按 **Fork → Create fork**，將專案複製到自己的帳號。
2. 確認 `main` 分支根目錄有 `index.html` 和 `.nojekyll`，並保留 `assets/`、`css/`、`js/`、`data/` 和供更新使用的 `.github/`。
3. 在自己的儲存庫開啟 **Settings → Pages**，將 **Source** 設為 **Deploy from a branch**。
4. 選擇 **main** 和 **/(root)**，按 **Save**。
5. 到 **Actions** 確認 **pages build and deployment** 成功，再從 **Settings → Pages** 開啟網站。一般網址為 `https://你的帳號.github.io/儲存庫名稱/`。

**Fork 注意事項**：靜態網站可依上方步驟部署。若要自行更新資料，請先將 `.github/workflows/atlas.yml` 中的儲存庫、執行者及重新執行者限制改成自己的儲存庫和授權帳號，再到自己的 Actions 啟用工作流程。下方連結指向原專案。

## 更新流程

開啟 [GitHub Actions 的「seer7 圖鑑更新」](https://github.com/kazusa777/seer7/actions/workflows/atlas.yml)，點右上角「執行工作流程」展開選單，分支保留 `main`。

只想確認版本可選「檢查新版」。選「試跑更新與測試」可驗證流程，不會推送。要發布更新，請依下列步驟操作。

1. 選擇「建立更新分支」。
2. 按「執行工作流程」。
3. 等待綠色勾勾。
4. 點「檢視並建立合併請求」。
5. 按 Create pull request。
6. 按 Merge pull request。
7. 按 Confirm merge。
8. 按 Delete branch（可選）。

第 3 步完成後，點進該次執行的摘要查看變更。綠色勾勾表示工作流程成功。若摘要顯示沒有待合併的變更，流程到此結束。合併後可到 [Actions](https://github.com/kazusa777/seer7/actions) 查看網站部署進度。

## 維護提醒

- 更新流程會同步 SeerAPI 的魂印詞條（`glossary_entry`）與標籤（`soulmark_tag`），重建繁體中文詞庫，並檢查缺少的魂印圖示。
- **精靈外號需手動維護**。在 `js/data/pet-aliases.js` 依精靈序號新增或修改外號，精靈圖鑑與巔峰圖鑑共用這份設定。修改後請重新建置並部署，分別測試兩邊的搜尋。
- 若摘要列出刻印預覽圖轉換失敗的編號，請檢查對應素材。保留的 SWF 備援仍可能無法顯示。

## 已知缺圖

| 類別 | 缺少數量 | 編號與名稱 |
| --- | ---: | --- |
| 精靈頭像 | 2 | #3011 麒麟超進化、#3083 米殼 |
| 精靈立繪 | 3 | #2502 天天、#3011 麒麟超進化、#3083 米殼 |
| 刻印圖示 | 1 | #20447 靈魂之歌 |
| **合計** | **6** | |

## 資料來源

- **圖鑑資料**來自 [SeerAPI/api-data 發布檔](https://github.com/SeerAPI/api-data/releases/tag/latest)，包含精靈、屬性、技能、魂印、皮膚與刻印。更新流程會下載資料並重建查詢索引。
- **精靈與皮膚圖片**取自賽爾號遊戲資源（`newseer.61.com/web/monster/`），網站使用 WebP 圖片減少下載量。
- **魂印圖示**使用 [SeerAPI 圖示設定](https://github.com/SeerAPI/config-sources)、[Unity 素材](https://github.com/SeerAPI/seer-unity-assets)、遊戲資源及 [賽爾號 Wiki](https://wiki.biligame.com/seer/) 補圖。沒有魂印描述的精靈不列為缺圖。
- **刻印圖示**取自遊戲資源（`seer.61.com/resource/countermark/icon/`），預先轉成圖片供瀏覽器載入。

網站讀取已發布的資料快照。上游有新版時，需完成更新、合併及部署，網站才會顯示新資料。若來源缺少素材，部分圖片可能暫時無法顯示。

## 參考

- [xinm43473-stack/seer-pvp](https://github.com/xinm43473-stack/seer-pvp)（巔峰圖鑑）

- [SeerAPI](https://github.com/SeerAPI/)
- [WhY15w/seer-info-summary](https://github.com/WhY15w/seer-info-summary)
- [yeeyu0512/seer-info](https://github.com/yeeyu0512/seer-info)
