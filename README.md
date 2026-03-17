# VoiceAI 🎙 — 華人商務會議助理

> 粵語 / 普通話 / 英語混合轉錄 · AI 結構化紀要 · 數據飛輪記憶層

---

## 功能概覽

| 功能 | 說明 |
|------|------|
| 🎙 錄音 + 即時字幕 | 支援三語混合，翻轉手機→環境模式 |
| 📋 結構化紀要 | 摘要、行動項、決議、出席者自動提取 |
| ⚡ 積分系統 | 即時轉錄 10pts / 8小時轉錄 3pts |
| 🧠 記憶層 | 聯絡人、待辦、詞庫跨會話學習 |
| 🤖 多模型分析 | Claude（內建）/ ChatGPT / Grok |
| 🔒 隱私優先 | 「AI 知道我什麼」完全透明界面 |
| 📱 PWA | 可加入 iPhone 主屏幕 |

---

## 快速開始（本地開發）

### 前置需求
- Node.js 18+（建議 22）
- npm 9+
- Supabase 帳號（免費）
- OpenAI API Key（Whisper 轉錄）

### 第一步：克隆並安裝

```bash
git clone <repo>
cd voiceai
cp .env.example .env
```

### 第二步：設定 Supabase

1. 前往 [supabase.com](https://supabase.com) 建立新專案
2. 在 **SQL Editor** 執行 `backend/src/services/supabase.js` 中的 `SCHEMA_SQL`（複製貼上執行）
3. 在 **Storage** → 建立 bucket，名稱 `recordings`，設為 **Public**
4. 在 **Project Settings → API** 取得：
   - `Project URL` → `SUPABASE_URL`
   - `service_role` Key → `SUPABASE_SERVICE_KEY`

### 第三步：填寫 .env

```bash
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGci...
OPENAI_API_KEY=sk-...
FRONTEND_URL=http://localhost:5173
```

### 第四步：啟動

```bash
# 安裝所有依賴
npm install
cd backend && npm install && cd ..
cd frontend && npm install && cd ..

# 同時啟動前後端
npm run dev
```

打開 **http://localhost:5173** 即可使用。

---

## iPhone 安裝（PWA）

1. 用 Safari 打開你的部署網址
2. 點擊底部的「分享」按鈕 📤
3. 選擇「加入主畫面」
4. 完成！像原生 App 一樣使用

---

## Docker 部署（生產環境）

### 單機部署

```bash
# 複製並填寫環境變數
cp .env.example .env
nano .env  # 填入所有 key

# 一鍵啟動
docker compose up -d

# 查看日誌
docker compose logs -f
```

訪問 **http://your-server-ip** 即可。

### 推薦部署平台

| 平台 | 適合 | 月費 |
|------|------|------|
| **Railway** | 最簡單，一鍵部署 | ~$5 |
| **Render** | 免費層可用 | 免費起 |
| **DigitalOcean App Platform** | 穩定可靠 | ~$12 |
| **Fly.io** | 全球邊緣節點 | 免費起 |

### Railway 部署（推薦最快）

```bash
npm install -g @railway/cli
railway login
railway init
railway up
railway domain  # 取得公開網址
```

在 Railway 控制台設定環境變數即可。

---

## 積分系統說明

| 操作 | 積分消耗 |
|------|----------|
| 即時轉錄（每次，45分鐘） | 10 pts |
| 8小時排程轉錄 | 3 pts |
| AI 深度分析（每個任務） | 5 pts |
| 新用戶註冊 | +50 pts |

**測試兌換碼：**
- `VOICEAI50` → +50 pts
- `BETA100` → +100 pts
- `WELCOME20` → +20 pts

---

## 技術架構

```
voiceai/
├── frontend/          # React + Vite PWA
│   ├── src/
│   │   ├── pages/     # Auth, Home, Record, Library, Detail, Memory, Settings
│   │   ├── components/ # Waveform, UI primitives, NavBar
│   │   ├── hooks/     # useAuth, useRecorder
│   │   └── lib/       # API client
│   └── Dockerfile
│
├── backend/           # Node.js + Express
│   ├── src/
│   │   ├── routes/    # auth, recordings, transcribe, memory, credits
│   │   ├── middleware/ # auth
│   │   └── services/  # supabase, schema
│   └── Dockerfile
│
├── docker-compose.yml
├── nginx.conf
└── .env.example
```

**數據流：**
```
錄音 → Whisper API → 文字 → Claude → 結構化紀要
                               ↓
                         記憶提取（聯絡人、行動項、詞庫）
                               ↓
                         記憶層（跨會話學習）
                               ↓
                         下次會議前主動召回
```

---

## API 端點

| 方法 | 路徑 | 說明 |
|------|------|------|
| POST | `/api/auth/signup` | 註冊 |
| POST | `/api/auth/signin` | 登入 |
| GET  | `/api/auth/me` | 目前用戶 |
| GET  | `/api/recordings` | 錄音列表 |
| POST | `/api/recordings/upload` | 上傳錄音 |
| POST | `/api/transcribe/:id` | 執行轉錄 |
| POST | `/api/transcribe/:id/analyze` | AI 分析 |
| GET  | `/api/memory` | 記憶列表 |
| GET  | `/api/memory/recall?context=` | 記憶召回 |
| DELETE | `/api/memory/all/wipe` | 清除所有記憶 |
| GET  | `/api/credits` | 積分餘額 |
| POST | `/api/credits/redeem` | 兌換積分碼 |

---

## 常見問題

**Q：錄音後沒有文字？**
確認 `OPENAI_API_KEY` 已設定且有足夠餘額。Whisper API 每分鐘約 $0.006。

**Q：Claude 分析不工作？**
Claude 通過 Anthropic API 調用，確認網路可連接 `api.anthropic.com`。

**Q：ChatGPT / Grok 分析顯示「需要 API Key」？**
在 App 內「設定 → API Keys」貼上你的 Key，儲存在本機。

**Q：如何在 iPhone 上測試麥克風？**
必須使用 HTTPS。本地開發可用：`npx localtunnel --port 5173` 取得臨時 HTTPS 網址。

---

## 授權

MIT License — 自由使用、修改、部署。
