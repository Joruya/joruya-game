# 身心靈桌遊 — Vercel 部署說明

> 目標日期：2026/05/19（週二）正式使用

---

## 專案結構

```
joruya-game/
├── index.html          ← 前端（玩家＋主持人全合一）
├── api/
│   └── webhook.js      ← LINE Bot Serverless Function
├── vercel.json         ← 路由設定
└── DEPLOY.md           ← 本文件
```

---

## Step 1：設定 Anthropic API Key

`api/webhook.js` 中的 Claude API 需要 key。請在 Vercel 環境變數中設定（Step 3 說明），**不要硬寫進程式碼**。

取得 API Key：https://console.anthropic.com/

---

## Step 2：部署到 Vercel

### 方法 A：GitHub + Vercel（推薦）

1. 建立 GitHub repo（例如 `joruya-game`），將整個資料夾推上去：
   ```bash
   cd joruya-game
   git init
   git add .
   git commit -m "init"
   git remote add origin https://github.com/YOUR_GITHUB/joruya-game.git
   git push -u origin main
   ```

2. 前往 https://vercel.com，用 `zcbmadgjl90108@gmail.com` 登入

3. 點選 **Add New Project** → Import 剛才的 GitHub repo

4. Project Name 填入：`joruya-game`
   → 部署後網址會是：`https://joruya-game.vercel.app`

5. 點 **Deploy**，等待完成（約 30 秒）

### 方法 B：Vercel CLI

```bash
npm i -g vercel
cd joruya-game
vercel login      # 用 zcbmadgjl90108@gmail.com
vercel --name joruya-game
```

---

## Step 3：設定環境變數

在 Vercel Dashboard → 你的專案 → **Settings** → **Environment Variables**，新增以下：

| 變數名稱 | 值 |
|---|---|
| `LINE_CHANNEL_SECRET` | `64e6d6d8bea1687975c4087d66da0257` |
| `LINE_CHANNEL_ACCESS_TOKEN` | `8GQ5fh4eog6v2FV4E1INwwsSPKlgoLQLmm8F8HE5VT6OS1HtGQolPIWmPbxO83J9PbQ1M/yDH+gCyWmSwUR/B8eMa3blE34oNwKz7HlHIPBTYLAbbcKVmJ6oU/X/eUQH02DtaOGOAKMScwE/7iMa7AdB04t89/1O/w1cDnyilFU=` |
| `FIREBASE_URL` | `https://joruyagame-default-rtdb.asia-southeast1.firebasedatabase.app` |
| `ANTHROPIC_API_KEY` | `你的 Anthropic API Key` |

設定完後，點 **Redeploy** 讓變數生效。

---

## Step 4：設定 LINE Bot Webhook

1. 前往 LINE Developers Console：https://developers.line.biz/

2. 找到你的 Messaging API Channel

3. 在 **Messaging API** 頁面找到 **Webhook URL**，填入：
   ```
   https://joruya-game.vercel.app/api/webhook
   ```

4. 開啟 **Use webhook**（打勾）

5. 點 **Verify** 確認連線成功（應回傳 200 OK）

6. 關閉 **Auto-reply messages**（避免預設回覆干擾）

---

## Step 5：設定 Firebase 規則（重要）

前往 Firebase Console → Realtime Database → **Rules**，設定為：

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

> ⚠️ 以上為測試用開放規則。正式上線後建議加入驗證規則。

---

## Step 6：更新 LINE 官方帳號連結

在 `index.html` 找到以下這行，替換成你的 LINE Official Account ID：

```html
<a href="https://line.me/R/ti/p/@YOUR_LINE_ID" ...>
```

改為（例如）：
```html
<a href="https://line.me/R/ti/p/@abc123xyz" ...>
```

---

## Step 7：測試流程

### 主持人端
1. 開啟 `https://joruya-game.vercel.app`
2. 選「主持人」→ 填名稱 → 建立房間
3. 複製房間碼分享給玩家
4. 等玩家加入後點「開始遊戲」

### 玩家端
1. 開啟分享連結（會自動填入房間碼）
2. 填入別名 → 填初始資料（3步驟）
3. 進入遊戲等待主持人給牌

### LINE Bot
1. 玩家掃碼加入官方帳號
2. 輸入「房間碼 別名」（例：`ABC123 小宇宙`）
3. 綁定後選擇解讀類型

---

## 常見問題

**Q：Webhook 驗證失敗**
→ 確認 `LINE_CHANNEL_SECRET` 環境變數設定正確，且已 Redeploy

**Q：Firebase 讀寫失敗**
→ 確認 Firebase Rules 為開放，且 `FIREBASE_URL` 正確

**Q：Claude 解讀沒有生成**
→ 確認 `ANTHROPIC_API_KEY` 有效，且帳戶有額度

**Q：玩家連結打開是空白**
→ 確認 `vercel.json` 的路由設定正確（所有路徑都導向 `index.html`）

---

## 版本記錄

| 版本 | 日期 | 說明 |
|---|---|---|
| v8 | 2026/05 | 完整重構：玩家初始資料、主持人分頁儀表板、感想推送、LINE Bot 整合 |

---

*身心靈桌遊 — 人類圖 × 答案桌遊 × 塔羅 整合解讀系統*
