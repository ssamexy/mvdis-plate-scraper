# 🚗 台灣監理服務網選號車牌爬蟲 (AI Agent 協同版)

本專案是一個基於 **Playwright** 開發的台灣監理服務網（MVDIS）選號車牌爬蟲工具。本專案目前專為 **AI Agent 協同模式 (Human-in-the-loop / Agent-in-the-loop)** 設計，利用 AI Agent 完成圖形驗證碼辨識，並具有完整的檢查點 (Checkpoint) 與異常復原機制。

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
  "queryTerms": ["*52*", "*394*", "*8820*"],
  "carType": "C",
  "energyType": "C",
  "plateType": "1",
  "queryType": "2",
  "regionsFilter": [],
  "stationsFilter": []
}
```

#### 參數說明：

| 參數 | 說明 | 範例 |
|---|---|---|
| `queryTerms` | 欲查詢的號碼規則，支援 `*` 萬用字元，可同時查多組 | `["*52*", "*394*", "*8820*"]` |
| `carType` | 車輛種類（`"C"` 汽車）。其他車種可至監理網 HTML 對照 Option value | `"C"` |
| `energyType` | 電能種類（`"C"` 非電能、`"E"` 電動車） | `"C"` |
| `plateType` | 車牌類別（`"1"` 自用小客車/自用小客貨車） | `"1"` |
| `queryType` | 查詢方式（`"2"` 進階查詢、`"1"` 一般查詢） | `"2"` |
| `regionsFilter` | 限定縣市，留空查詢全台 | `["臺北市", "高雄市"]` |
| `stationsFilter` | 限定監理站，留空查詢全台 | `["士林監理站"]` |

#### `queryTerms` 號碼規則範例：

```json
"queryTerms": [
  "*52*",       // 包含 2 碼 "52"
  "*394*",      // 包含 3 碼 "394"
  "*8820*",     // 包含 4 碼 "8820"
  "52*",        // 以 "52" 開頭
  "*7",         // 以 "7" 結尾
  "*46*",       // 包含 "46"
  "*159*"       // 包含 "159"
]
```

> **提示**：`queryTerms` 支援同時查詢多組規則，每組規則會跑遍全台所有監理站，數量越多所需時間越長。

---

## 🤖 推薦搭配 AI Coding 工具使用

本專案的設計理念就是讓 AI Agent 幫你跑完所有繁瑣的驗證碼辨識流程。  
你只需要 **fork 本 repo → 改 `config.json` → 丟一句 Prompt 給 AI** 即可。

### ✨ 使用方式（以常見 AI Coding 工具為例）

---

#### 🟣 [Antigravity](https://antigravity.dev)（推薦）

Antigravity 是原作者實際使用的工具，可直接在 IDE 內對話控制整個查詢流程。

1. Fork 本 repo，並在 Antigravity 中開啟專案目錄
2. 修改 `config.json` 填入你想要的號碼
3. 在對話框輸入：

```
幫我執行選號車牌查詢流程，先跑 collect_stations.js 蒐集監理站，
再跑 query_all.js 開始查詢。遇到驗證碼 (captcha.png) 時請你辨識後
寫入 captcha.txt，全部跑完後再執行 summarize.js 產出報告。
```

Antigravity 會自動讀圖、辨識驗證碼並寫入檔案，全程不需要人工介入。

---

#### 🟡 [Claude Code](https://claude.ai/code)（Anthropic）

1. Fork 本 repo，在 Claude Code 中開啟專案目錄
2. 修改 `config.json`
3. 在 Claude Code 對話框輸入：

```
Please run the MVDIS plate scraper workflow:
1. Run `node collect_stations.js` to collect stations
2. Run `node query_all.js` to start querying
3. Whenever you see [CAPTCHA_REQUIRED] in the console,
   read the captcha.png file, recognize the 4-character code,
   and write it to captcha.txt (no newline)
4. After all stations are done, run `node summarize.js`
```

---

#### 🔵 [GitHub Copilot / Codex in VS Code](https://github.com/features/copilot)

1. Fork 本 repo，在 VS Code 中開啟
2. 修改 `config.json`
3. 開啟 Copilot Chat（`Ctrl+Shift+I`），切換至 **Agent 模式**，輸入：

```
@workspace 請執行選號車牌爬蟲：
先 node collect_stations.js，再 node query_all.js。
每次看到 [CAPTCHA_REQUIRED] 就讀取 captcha.png，
辨識後將 4 碼寫入 captcha.txt，之後執行 node summarize.js。
```

> **注意**：需確認 Copilot 的工具呼叫權限允許讀寫本機檔案與執行終端命令。

---

### 📋 AI Agent 的操作規則 (Contract)

若您自建 AI Agent 或接入其他平台，請提供以下 System Prompt：

```
你是一個爬蟲輔助 Agent。規則如下：
1. 當控制台出現 [CAPTCHA_REQUIRED] 時，讀取專案目錄下的 captcha.png。
2. 辨識圖中 4 碼英數驗證碼（大小寫敏感），將結果覆寫至 captcha.txt（不含換行）。
3. 寫入後繼續監聽控制台，直到下一次 [CAPTCHA_REQUIRED] 或查詢完成。
4. 最後執行 node summarize.js 產出報告。
```

---

## 🛠️ 常見問題 (Troubleshooting)

1. **為什麼出現 `Accept button not found`？**
   網站第一次進入時會有一個聲明視窗需要點選「接受」。本專案有自動點選機制，若因網路慢造成元件未加載，腳本會自動重試。

2. **手動使用時如何辨識驗證碼？**
   若您是手動運作此腳本（非 AI Agent 協同），當控制台暫停時，您可以直接打開資料夾中的 `captcha.png` 觀看，並新建/覆寫 `captcha.txt` 輸入答案保存，腳本亦會自動繼續。

3. **某個監理站的「車牌別」是空白的，正常嗎？**
   正常。部分監理站對特定車種不提供選號服務，腳本會自動跳過這些站點。
