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
你只需要 **fork 本 repo → 把下面這句 Prompt 丟給 AI** 即可，不需要手動改任何設定檔。

> 🧠 **本專案附有 [`SKILL.md`](./SKILL.md)**：這是一份給 AI Agent 看的標準操作規則，  
> 涵蓋「缺資訊時該問什麼」、「驗證碼怎麼處理」、「結果怎麼回報」等完整流程。  
> AI Coding 工具（Antigravity / Claude Code / Copilot 等）開啟專案後會自動參考此檔案。

> 若資訊不完整，AI Agent 會主動詢問你缺少的條件（例如號碼、車種等），補齊後再自動開始執行。

---

### 💬 Prompt 範例（直接複製貼上）

```
請幫我查全台監理站的選號車牌，我想找包含這些數字的：52、394、8820。
車種是自小客車。
```

或者更簡單，只說你想要什麼，讓 AI 問你缺的：

```
請幫我抓監理站的車牌號碼。
```

AI Agent 會接著問你：
- 想查哪些號碼或數字組合？
- 車種是自小客車、機車、還是其他？
- 要查全台，還是只查特定縣市或監理站？
- 要電動車牌還是一般牌？

補齊後，AI 會自動更新 `config.json`、執行查詢、辨識驗證碼，最後產出報告，**全程不需要你下任何指令**。

---

### 🛠️ 支援的 AI Coding 工具

以下工具皆可使用上述 Prompt，開啟專案資料夾後直接貼上即可：

| 工具 | 平台 | 備註 |
|---|---|---|
| 🟣 [Antigravity](https://antigravity.dev) | Windows / macOS | 原作者使用，推薦 |
| 🟡 [Claude Code](https://claude.ai/code) | CLI | 支援繁體中文 Prompt |
| 🔵 [GitHub Copilot](https://github.com/features/copilot) | VS Code | 需切換至 Agent 模式 |
| ⚪ [Codex CLI](https://github.com/openai/codex) | CLI | 使用英文 Prompt 效果較佳 |

> **Copilot 使用者注意**：請在 VS Code 開啟 Copilot Chat（`Ctrl+Shift+I`），切換至 **Agent 模式**（而非 Ask / Edit 模式）後再貼上 Prompt。

---

### 📋 給進階用戶：AI Agent 操作規則 (Contract)

若您自建 AI Agent 或接入其他平台，可將以下規則加入 System Prompt：

```
你是一個爬蟲輔助 Agent，協助使用者查詢台灣監理服務網的選號車牌。

【執行前】若使用者未提供以下資訊，請逐一詢問：
- 想查的號碼或數字組合（必填）
- 車種（自小客車 / 機車 / 其他，預設自小客車）
- 查詢範圍（全台 / 特定縣市 / 特定監理站，預設全台）
- 是否電動車牌（預設否）

確認後，請更新 config.json，再依序執行：
1. node collect_stations.js
2. node query_all.js
   - 每次控制台出現 [CAPTCHA_REQUIRED]，讀取 captcha.png 辨識後寫入 captcha.txt（不含換行）
3. node summarize.js → 將報告內容呈現給使用者
```

---

## 🛠️ 常見問題 (Troubleshooting)

1. **為什麼出現 `Accept button not found`？**
   網站第一次進入時會有一個聲明視窗需要點選「接受」。本專案有自動點選機制，若因網路慢造成元件未加載，腳本會自動重試。

2. **手動使用時如何辨識驗證碼？**
   若您是手動運作此腳本（非 AI Agent 協同），當控制台暫停時，您可以直接打開資料夾中的 `captcha.png` 觀看，並新建/覆寫 `captcha.txt` 輸入答案保存，腳本亦會自動繼續。

3. **某個監理站的「車牌別」是空白的，正常嗎？**
   正常。部分監理站對特定車種不提供選號服務，腳本會自動跳過這些站點。
