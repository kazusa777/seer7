# seer7 賽爾號圖鑑

[開啟圖鑑](https://kazusa777.github.io/seer7/)


圖鑑資料以最近一次發布的版本為準異。

## 部署到 GitHub Pages

本專案是已建置的靜態網站，可直接用 GitHub 網頁操作。若只是更新現有圖鑑，請跳到下方「更新流程」。

1. 開啟 [seer7 儲存庫](https://github.com/kazusa777/seer7)，按 **Fork → Create fork**，將專案複製到自己的帳號。
2. 確認 `main` 分支根目錄有 `index.html` 和 `.nojekyll`，並保留 `assets/`、`css/`、`js/`、`data/` 和供更新使用的 `.github/`。
3. 在自己的儲存庫開啟 **Settings → Pages**，將 **Source** 設為 **Deploy from a branch**。
4. 選擇 **main** 和 **/(root)**，按 **Save**。
5. 到 **Actions** 確認 **pages build and deployment** 成功，再從 **Settings → Pages** 開啟網站。一般網址為 `https://你的帳號.github.io/儲存庫名稱/`。

若使用 Fork，請在自己的 **Actions** 頁面啟用工作流程，並從該處執行更新。下方連結指向原專案。

## 更新流程

開啟 [GitHub Actions 的「seer7 圖鑑更新」](https://github.com/kazusa777/seer7/actions/workflows/atlas.yml)，點右上角「執行工作流程」展開選單，分支保留 `main`。

1. 選擇 建立更新分支。
2. 按「執行工作流程」。
3. 等待綠色勾勾。
4. 點「檢視並建立合併請求」。
5. 按 Create pull request。
6. 按 Merge pull request。
7. 按 Confirm merge。
8. 按 Delete branch（可選）。

第 3 步完成後，點進該次執行的摘要查看變更。若沒有新版資料，就不需要繼續合併。合併後可到 [Actions](https://github.com/kazusa777/seer7/actions) 查看網站部署進度。

## 資料來源

- **圖鑑資料**來自 [SeerAPI/api-data 發布檔](https://github.com/SeerAPI/api-data/releases/tag/latest)，包含精靈、屬性、技能、魂印、皮膚與刻印。更新流程會下載資料並重建查詢索引。
- **精靈與皮膚圖片**取自賽爾號遊戲資源（`newseer.61.com/web/monster/`），網站使用 WebP 圖片減少下載量。
- **魂印圖示**使用 [SeerAPI 圖示設定](https://github.com/SeerAPI/config-sources)、[Unity 素材](https://github.com/SeerAPI/seer-unity-assets)、遊戲資源及 [賽爾號 Wiki](https://wiki.biligame.com/seer/) 補圖。沒有魂印描述的精靈不列為缺圖。
- **刻印圖示**取自遊戲資源（`seer.61.com/resource/countermark/icon/`），預先轉成圖片供瀏覽器載入。

網站讀取已發布的資料快照。上游有新版時，需完成更新、合併及部署，網站才會顯示新資料。若來源缺少素材，部分圖片可能暫時無法顯示。

## 參考

- [SeerAPI](https://github.com/SeerAPI/)
- [WhY15w/seer-info-summary](https://github.com/WhY15w/seer-info-summary)
- [yeeyu0512/seer-info](https://github.com/yeeyu0512/seer-info)
