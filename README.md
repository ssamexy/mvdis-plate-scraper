# 🚗 台灣監理服務網選號車牌爬蟲 (AI Agent 協同版)

本專案是一個基於 **Playwright** 開發的台灣監理服務網（MV DIS）選號車牌爬蟲工具。本專案目前專為 **AI Agent 協同模式 (Human-in-the-loop / Agent-in-the-loop)** 設計，利用 AI Agent 完成圖形驗證碼辨識，並具有完整的檢查點 (Checkpoint) 與異常復原機制。

---

## 🌟 特色功能

* 🛡️ **規避 SSL 封鎖**：使用本機 Chrome 瀏覽器（Headful 模式）運行，完美繞過 headless 瀏覽器常見的 `net::ERR_SSL_PROTOCOL_ERROR` 封鎖。
* 🤖 **AI 協同驗證碼解鎖**：腳本截圖驗證碼 (`captcha.png`) 後暫停，由 AI Agent 辨識後寫入文字檔 (`captcha.txt`)，腳本自動讀取並繼續運行。
* 📝 **配置驅動 (Config-driven)**：所有車輛種類、電能種類、車牌類別與欲查詢的車牌號碼規則均可透過 `config.json` 靈活調整。
* 💾 **斷點續傳 (Checkpoint)**：自動記錄已完成的監理站至 `results.json`，若中途發生異常，重新啟動將自動跳過已完成部分，無需重新輸入驗證碼。
* 🚫 **自動對話框/防阻擋機制**：自動排除網站隨機彈出的說明 Modal（blockUI），確保流程不卡死。

---

## 📂 專案檔案結構

* `config.json`：主要配置文件，定義車型、查詢號碼、監理所過濾條件等。
* `collect_stations.js`：根據配置檔，自動抓取全台有哪些監理站支援此查詢條件，輸出為 `queryable_stations.json`。
* `query_all.js`：核心爬蟲腳本，負責遍歷所有站點並進行車牌查詢（需 AI 協助辨識驗證碼）。
* `summarize.js`：查詢結束後，快速將 `results.json` 的結果整理成漂亮的 Markdown 彙整表與統計數字。
* `captcha.png` & `captcha.txt`：腳本與 AI Agent 之間傳遞驗證碼的通訊媒介。

---

## 🚀 快速開始

### 1. 安裝環境與依賴

請確保本機已安裝 [Node.js](https://nodejs.org/) 與 Google Chrome 瀏覽器，並於專案目錄下執行：

```bash
npm install playwright
```

> **Chrome 路徑說明**：本工具預設會依照作業系統自動偵測 Chrome 路徑（Windows / macOS / Linux）。
> 若您的 Chrome 安裝在非預設路徑，請在執行前設定環境變數：
> ```bash
> # macOS / Linux
> export CHROME_PATH="/path/to/Google Chrome"
> # Windows (PowerShell)
> $env:CHROME_PATH = "C:\path\to\chrome.exe"
> ```

### 2. 設定參數 `config.json`

在 `config.json` 中設定您的查詢條件：

```json
{
  "queryTerms": ["*316*", "*777*"],
  "carType": "C",
  "energyType": "C",
  "plateType": "1",
  "queryType": "2",
  "regionsFilter": [],
  "stationsFilter": []
}
```

#### 參數說明：
* `queryTerms`：欲查詢的號碼規則（支援前後萬用字元 `*`）。
* `carType`：車輛種類（如 `"C"` 表示汽車，機車或其它車種可至監理網對照 HTML Option value）。
* `energyType`：電能種類（如 `"C"` 非電能，`"E"` 電能）。
* `plateType`：車牌類別（如 `"1"` 自用小客車/自用小客貨車）。
* `queryType`：查詢方式（`"2"` 進階查詢，`"1"` 一般查詢）。
* `regionsFilter`：若只想查特定縣市，可填入陣列如 `["臺北市", "高雄市"]`，留空則查詢全台。
* `stationsFilter`：若只想查特定監理站，可填入陣列如 `["士林監理站"]`，留空則查詢全台。

### 3. 執行步驟

#### Step 1: 蒐集監理站清單
執行以下指令，收集符合您 `config.json` 中車輛種類條件的監理站與視窗代碼：
```bash
node collect_stations.js
```
此步驟會生成 `queryable_stations.json`。

#### Step 2: 啟動爬蟲與 AI 協同
在 AI Agent 環境中啟動主腳本：
```bash
node query_all.js
```
* 腳本執行到輸入驗證碼時會截圖保存為 `captcha.png`。
* AI Agent 偵測到 `[CAPTCHA_REQUIRED]` 訊息後，會檢視 `captcha.png` 並將辨識結果寫入 `captcha.txt`。
* 腳本讀取到 `captcha.txt` 後會自動送出，並繼續進行下一個站點的查詢。

#### Step 3: 產生彙整報告
全部站點查詢完畢後，執行：
```bash
node summarize.js
```
將會自動輸出 Markdown 格式的查詢報告，並列出所有尋獲的車牌與價格。

---

## 💡 AI Agent 的對接合約 (Contract)
如果您使用的是自建的 AI Agent 或平台，請將以下 Prompt 提供給您的 Agent 作為操作指南：

> **Agent 操作指南：**
> 1. 當控制台出現 `[CAPTCHA_REQUIRED]` 提示時，請檢視專案目錄下的 `captcha.png`。
> 2. 將您辨識出的 4 碼英數字（大小寫需一致，但監理網通常不區分）寫入 `captcha.txt` 檔案（覆寫模式，且不要有額外的空白或換行）。
> 3. 寫入後，後台腳本會自動讀取並遞交，請保持監聽控制台輸出，直到下一次 `[CAPTCHA_REQUIRED]` 出現或完成全部查詢。

---

## 🛠️ 常見問題 (Troubleshooting)

1. **為什麼出現 `Accept button not found`？**
   網站第一次進入時會有一個聲明視窗需要點選「接受」。本專案有自動點選機制，若因網路慢造成元件未加載，腳本會自動重試。
2. **手動使用時如何辨識驗證碼？**
   若您是手動運作此腳本（非 AI Agent 協同），當控制台暫停時，您可以直接打開資料夾中的 `captcha.png` 觀看，並新建/覆寫 `captcha.txt` 輸入答案保存，腳本亦會自動繼續。
