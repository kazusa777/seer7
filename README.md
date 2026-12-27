# seer7 賽爾號圖鑑

# [**開啟圖鑑**](https://kazusa777.github.io/seer7/)

## 使用方式

- **精靈圖鑑**：按 `/` 聚焦搜尋欄，輸入名稱、序號或已收錄的外號。可依屬性、多型態及台服進度篩選。詳情頁可查看立繪、種族值、克制倍率、魂印和技能。必中技能直接顯示「必中」，其餘顯示命中率。有爆擊率資料時會保留小數。
- **魂印名詞**：有匹配詞條時會自動展開解釋。點三色圓鈕依序切換紅色專屬名詞、綠色通用與時點名詞、藍色語法解釋，再按一次回到第一個有內容的分類。沒有內容的分類會跳過。
- **皮膚圖鑑**：以名稱或序號搜尋，也可從精靈詳情開啟相關皮膚。
- **刻印圖鑑**：依名稱、序號、系列或種類篩選。能力與全能刻印直接在卡片顯示最終數值、總和及角數，技能刻印顯示效果說明。
- **異常圖鑑**：直接在卡片上閱讀效果與說明。
- **巔峰圖鑑**：可查詢台服、陸服的競技限制、專家禁用與大師點數，並管理陣容、體系和對位。

## 巔峰圖鑑使用與備份

首次進入會選取極度冰凌·阿克希亞（#4942），之後會回到上次選取的精靈。點選巔峰工具列的「備註」即可顯示或隱藏備註，隱藏不會刪除內容。

1. 選擇伺服器與模式，再點限制或點數篩選精靈。左右兩側的伺服器和模式同步切換。
2. 用「編輯精靈」修改定位、評級與備註。定位與相似定位皆無數量上限。若 A 的劣勢對位是 B，B 的優勢對位也會列出 A。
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

**平常更新只要直接選「建立更新分支」即可，不必先執行另外兩個選項。** 它會一併檢查新版、建置並測試。即使只有競技池變動，也可以直接選這項。

| 選項 | 什麼時候用 | 執行結果 |
| --- | --- | --- |
| 檢查新版 | 只想知道有沒有更新 | 比對 SeerAPI 版本、台服圖鑑進度及雙服巔峰規則，在摘要列出結果。不建置網站，也不推送。 |
| 試跑更新與測試 | 想先確認更新能否順利完成 | 依變更下載資料、處理素材並建置，檢查容量、資料完整性及瀏覽器功能。測試後不推送。 |
| **建立更新分支** | **平常要發布更新時** | 完成檢查、建置與測試後，有變更才推送到新分支。手動合併至 `main` 並完成 GitHub Pages 部署後，線上版才會更新。 |

### 發布步驟

1. 選擇「建立更新分支」。
2. 按「執行工作流程」。
3. 等待綠色勾勾。
4. 點「檢視並建立合併請求」。
5. 按 Create pull request。
6. 按 Merge pull request。
7. 按 Confirm merge。
8. 按 Delete branch（可選）。

第 3 步完成後，點進該次執行的摘要查看變更。綠色勾勾表示工作流程成功。若摘要顯示沒有待合併的變更，流程到此結束。合併後可到 [Actions](https://github.com/kazusa777/seer7/actions) 查看網站部署進度。

## 更新競技池、專家禁用與大師點數

**雙服共用上方的「seer7 圖鑑更新」工作流程。** 工作流程需手動啟動。即使 SeerAPI 沒有新版，仍會獨立檢查台服、陸服各三種模式。網站平時讀取已發布的 [巔峰規則檔](data/offline/peak-rules.json)。

| 模式 | 遊戲設定檔 | 規則檔欄位 | 網頁顯示 |
| --- | --- | --- | --- |
| 競技 | `pvp_ban` | `competitive.groups` | `ban` 禁止、`ban2` 限 2、`ban3` 限 3 |
| 專家 | `pvp_ban_expert` | `expert.groups.ban` | 專家禁用 |
| 大師 | `pvpCostMode_cost` | `master.groups` | 35、20、10、6 點。未列入者為 0 點，替補不計入主陣容總分 |

### 換期時怎麼操作

以下前兩項可按需要選用。平常換期直接從第 3 項開始即可。

1. 選「檢查新版」，打開執行摘要的「巔峰圖鑑雙服核對」。逐一確認兩服的期次、精靈序號、加入與移除、限 2／限 3 移動及點數調整。
2. 選「試跑更新與測試」。查看摘要有沒有「保留原資料」警告，再確認建置及瀏覽器測試通過。試跑不會發布。
3. 確認名單正確後，依[更新流程](#更新流程)選「建立更新分支」。在合併請求的 **Files changed** 檢查 `data/offline/peak-rules.json`。同一次執行也可能包含其他圖鑑更新，請一併核對。
4. 合併並等 Pages 部署完成後，重新整理巔峰圖鑑。切換台服與陸服，核對變動精靈的縮圖角標、篩選結果及右側陣容統計。滑鼠停在模式按鈕上可查看圖鑑期次。

### 如何判讀期次與警告

- `tw` 是台服，`cn` 是陸服。每種模式的 `groups` 以精靈序號分組，`period` 保留上游期次，`display` 是介面日期。兩者可能不同，例如台服專家與大師曾指定顯示 12/23。同一期沿用顯示日期，換期後才依新期次更新。
- [peak.py](.github/atlas/peak.py) 分別讀取 Windows 與 Android 的設定並交叉核對。`versions` 和 `hashes` 依此順序記錄採用該份名單時的來源。若只有遊戲版本變動，期次和名單都相同，就不改寫規則檔。
- **綠色勾勾仍可能包含警告。** 若來源無法連線、兩平台不一致、版本或期次倒退、名單空缺、序號重複或未知、出現未支援點數，受影響的模式會保留舊資料。其他模式可繼續核對。先看摘要定位伺服器與模式，待來源同步後重跑。若檢查與建置取得的候選資料不一致，流程會停止，請重新執行。
- 若官方新增點數級距，需同步修改 `peak.py` 的驗證、`assets/peak/` 下的圖示和樣式，並重新試跑。平常換期不需要手動修改 `view.js`。

## 專案架構

以下路徑以 GitHub 儲存庫根目錄為準。網站是靜態頁面，資料擷取與建置由 GitHub Actions 執行。訪客開啟圖鑑時直接讀取網站內的檔案。

```text
seer7/
├── index.html                  網站入口、圖鑑分頁與共用工具列
├── .nojekyll                   直接發布靜態檔案
├── css/                        主站樣式與主題
├── js/
│   ├── atlas-main.js           分頁切換、主題、疏密與巔峰預載
│   ├── atlas-language.js       繁簡切換與語言記憶
│   ├── atlas-contact.js        問題與建議
│   ├── seer-lookup.js          精靈與皮膚搜尋入口
│   ├── lookup/                 詳情、技能、魂印詞條與屬性克制
│   ├── data/pet-aliases.js     兩個圖鑑共用的手動外號表
│   ├── seer-mintmarks.js       刻印圖鑑
│   ├── seer-abnormal.js        異常圖鑑
│   ├── local-data.js           索引與分批資料讀取
│   ├── media-map.js            重複圖片共用對照
│   ├── unpack.js               解壓縮資料
│   └── runtime/                建置產生的入口與分段程式
├── assets/
│   ├── offline/                頭像、立繪與刻印素材
│   ├── icons/                  屬性、魂印與技能等圖示
│   ├── vendor/                 繁簡轉換等共用程式
│   └── peak/
│       ├── panel.html          巔峰頁面結構
│       ├── peak.css            巔峰專用樣式
│       ├── local.js            載入主站資料、預設值與瀏覽器紀錄
│       ├── view.js             篩選、陣容、體系、備註與對位
│       ├── catalog.json.bin    巔峰基礎資料
│       └── defaults.json       公開預設資料
├── data/
│   ├── abnormal.json           異常狀態
│   ├── mintmarks/              刻印清單及分類資料
│   └── offline/
│       ├── catalog/            查詢索引與分批資料
│       ├── details/            精靈詳情
│       ├── server-settings.json 台服圖鑑進度
│       ├── peak-rules.json     雙服競技、專家、大師規則
│       └── media-report.json   素材下載紀錄
└── .github/
    ├── workflows/atlas.yml     手動更新入口、權限與候選分支
    └── atlas/
        ├── update.py           比對來源、匯入、建置與驗證
        ├── taiwan.py           同步台服圖鑑進度
        ├── peak.py             解析並核對雙服巔峰規則
        ├── test_peak.py        測試改分、跨組移動及異常回退
        ├── soulmarks.py        魂印圖示檢查與補圖
        ├── tools/              索引建置、壓縮與瀏覽器測試
        └── tests/              部署包完整性測試
```

### 巔峰圖鑑載入方式

主頁按需載入巔峰模組，透過 Shadow DOM 隔離樣式，與其他圖鑑共用精靈資料、技能、魂印、外號及語言設定。舊入口 `assets/peak/index.html` 會導回主站巔峰分頁。

### 規則、預設與個人資料

更新限制池只會改動規則資料，不會把瀏覽器裡的陣容、體系、備註或對位寫入公開預設。若要調整公開預設，請另外審核 [defaults.json](assets/peak/defaults.json)。請勿將私人備份提交到公開儲存庫。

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

- **巔峰規則**取自台服 `seerdf.61.com.tw` 與陸服 `newseer.61.com` 的 `Assets/{平台}/ConfigPackage/`，平台為 `StandaloneWindows64` 和 `Android`。
- **台服圖鑑進度**由 [taiwan.py](.github/atlas/taiwan.py) 讀取 [yeeyu0512/seer-info](https://github.com/yeeyu0512/seer-info) 使用的公開伺服器設定。台服進度與巔峰限制池分開更新。
- **圖鑑資料**來自 [SeerAPI/api-data 發布檔](https://github.com/SeerAPI/api-data/releases/tag/latest)，包含精靈、屬性、技能、魂印、皮膚與刻印。更新流程會下載資料並重建查詢索引。
- **精靈與皮膚圖片**取自賽爾號遊戲資源（`newseer.61.com/web/monster/`），網站使用 WebP 圖片減少下載量。
- **魂印圖示**使用 [SeerAPI 圖示設定](https://github.com/SeerAPI/config-sources)、[Unity 素材](https://github.com/SeerAPI/seer-unity-assets)、遊戲資源及 [賽爾號 Wiki](https://wiki.biligame.com/seer/) 補圖。沒有魂印描述的精靈不列為缺圖。
- **刻印圖示**取自遊戲資源（`seer.61.com/resource/countermark/icon/`），預先轉成圖片供瀏覽器載入。


## 參考

- [xinm43473-stack/seer-pvp](https://github.com/xinm43473-stack/seer-pvp)（巔峰圖鑑）
- [SeerAPI](https://github.com/SeerAPI/)
- [WhY15w/seer-info-summary](https://github.com/WhY15w/seer-info-summary)
- [yeeyu0512/seer-info](https://github.com/yeeyu0512/seer-info)
