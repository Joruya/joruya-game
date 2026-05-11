// api/webhook.js — LINE Bot Webhook (Vercel Serverless Function)
const crypto = require('crypto');

const LINE_CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET;
const LINE_CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const FIREBASE_URL = process.env.FIREBASE_URL;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

// ─── LINE API helpers ─────────────────────────────────────────────────────────

async function replyMessage(replyToken, messages) {
  const res = await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`
    },
    body: JSON.stringify({ replyToken, messages })
  });
  return res.json();
}

async function pushMessage(userId, messages) {
  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}`
    },
    body: JSON.stringify({ to: userId, messages })
  });
  return res.json();
}

// ─── Firebase helpers ─────────────────────────────────────────────────────────

async function fbGet(path) {
  const res = await fetch(`${FIREBASE_URL}${path}.json`);
  return res.json();
}

async function fbSet(path, data) {
  const res = await fetch(`${FIREBASE_URL}${path}.json`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
  return res.json();
}

async function fbPatch(path, data) {
  const res = await fetch(`${FIREBASE_URL}${path}.json`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
  return res.json();
}

// ─── Find player by LINE userId ───────────────────────────────────────────────

async function findPlayerByLineId(lineUserId) {
  const rooms = await fbGet('/rooms');
  if (!rooms) return null;
  for (const [roomId, room] of Object.entries(rooms)) {
    if (!room.players) continue;
    for (const [playerId, player] of Object.entries(room.players)) {
      if (player.lineUserId === lineUserId) {
        return { roomId, playerId, player, room };
      }
    }
  }
  return null;
}

// ─── Bind LINE userId to room via code ────────────────────────────────────────

async function bindPlayerToRoom(lineUserId, roomCode, alias) {
  const room = await fbGet(`/rooms/${roomCode}`);
  if (!room) return null;
  // Find player by alias
  if (!room.players) return null;
  for (const [playerId, player] of Object.entries(room.players)) {
    if (player.alias === alias) {
      await fbPatch(`/rooms/${roomCode}/players/${playerId}`, { lineUserId });
      return { roomCode, playerId, player: { ...player, lineUserId } };
    }
  }
  return null;
}

// ─── Claude AI interpretation ─────────────────────────────────────────────────

async function generateInterpretation(player, room, type) {
  const typeMap = {
    body: '身體層面（身）',
    mind: '心理層面（心）',
    spirit: '靈性層面（靈）',
    all: '身心靈綜合解讀'
  };

  const cards = player.cards || {};
  const cardList = Object.values(cards).map(c =>
    `${c.type}：${c.name}（${c.orientation || ''}）感想：${c.impression || '無'}`
  ).join('\n');

  const humanDesign = player.humanDesign || {};
  const prompt = `你是一位整合人類圖、塔羅牌與答案桌遊的靈性解讀師，以溫暖、深刻、有洞見的方式進行解讀。

玩家資料：
- 別名：${player.alias}
- 主題：${player.theme || '未填'}
- 元素：${player.element || '未填'}
- 人類圖類型：${humanDesign.type || '未填'}
- 人類圖策略：${humanDesign.strategy || '未填'}
- 人類圖權威：${humanDesign.authority || '未填'}

本局牌面：
${cardList || '（無牌面資料）'}

請進行【${typeMap[type]}】解讀，約400-600字，需：
1. 整合玩家的人類圖特質
2. 解讀牌面呈現的訊息
3. 給出具體的行動建議或內在洞見
4. 語氣溫暖、支持性強，避免說教

請直接開始解讀，不需前言。`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  const data = await res.json();
  return data.content?.[0]?.text || '解讀生成失敗，請稍後再試。';
}

// ─── Build flex menu message ──────────────────────────────────────────────────

function buildMenuMessage() {
  return {
    type: 'flex',
    altText: '選擇你的解讀類型',
    contents: {
      type: 'bubble',
      size: 'kilo',
      header: {
        type: 'box',
        layout: 'vertical',
        contents: [{
          type: 'text',
          text: '✨ 身心靈桌遊解讀',
          weight: 'bold',
          size: 'lg',
          color: '#ffffff',
          align: 'center'
        }],
        backgroundColor: '#6B4E9B',
        paddingAll: '16px'
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          { type: 'text', text: '請選擇你想要的解讀類型：', size: 'sm', color: '#666666', margin: 'md' },
          buildMenuButton('🌿 身體層面解讀', 'INTERPRET_body', '#E8F5E9', '#2E7D32'),
          buildMenuButton('💙 心理層面解讀', 'INTERPRET_mind', '#E3F2FD', '#1565C0'),
          buildMenuButton('✨ 靈性層面解讀', 'INTERPRET_spirit', '#F3E5F5', '#6A1B9A'),
          buildMenuButton('🌟 身心靈綜合解讀', 'INTERPRET_all', '#FFF8E1', '#F57F17')
        ]
      }
    }
  };
}

function buildMenuButton(label, data, bgColor, textColor) {
  return {
    type: 'button',
    action: { type: 'postback', label, data },
    style: 'primary',
    color: bgColor,
    margin: 'sm',
    height: 'sm'
  };
}

// ─── Build bind prompt ────────────────────────────────────────────────────────

function buildBindPromptMessage() {
  return {
    type: 'text',
    text: '👋 歡迎來到身心靈桌遊！\n\n請輸入你的「房間碼 空格 別名」來綁定你的遊戲資料。\n\n例如：ABC123 小宇宙'
  };
}

// ─── Signature verification ───────────────────────────────────────────────────

function verifySignature(body, signature) {
  const hash = crypto
    .createHmac('SHA256', LINE_CHANNEL_SECRET)
    .update(body)
    .digest('base64');
  return hash === signature;
}

// ─── Main handler ─────────────────────────────────────────────────────────────

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(200).send('LINE Bot Webhook OK');
  }

  const signature = req.headers['x-line-signature'];
  const rawBody = JSON.stringify(req.body);

  if (!verifySignature(rawBody, signature)) {
    return res.status(401).send('Invalid signature');
  }

  const events = req.body.events || [];

  for (const event of events) {
    const userId = event.source?.userId;
    if (!userId) continue;

    // ── Follow event: new user adds LINE Bot ──────────────────────────────
    if (event.type === 'follow') {
      await replyMessage(event.replyToken, [buildBindPromptMessage()]);
      continue;
    }

    // ── Postback: interpretation menu selection ───────────────────────────
    if (event.type === 'postback') {
      const data = event.postback?.data || '';
      if (data.startsWith('INTERPRET_')) {
        const type = data.replace('INTERPRET_', '');
        const found = await findPlayerByLineId(userId);
        if (!found) {
          await replyMessage(event.replyToken, [{
            type: 'text',
            text: '找不到你的遊戲資料，請先輸入「房間碼 別名」進行綁定。'
          }]);
          continue;
        }
        // Check if interpretation already exists
        const existingKey = `interpret_${type}`;
        if (found.player[existingKey]) {
          await replyMessage(event.replyToken, [{
            type: 'text',
            text: `✨ 你的${['body','mind','spirit','all'].includes(type) ? ['身體','心理','靈性','綜合'][['body','mind','spirit','all'].indexOf(type)] : ''}解讀：\n\n${found.player[existingKey]}`
          }]);
          continue;
        }
        // Generate new interpretation
        await replyMessage(event.replyToken, [{
          type: 'text',
          text: '⏳ 正在為你生成解讀，請稍候...'
        }]);
        const interpretation = await generateInterpretation(found.player, found.room, type);
        // Store in Firebase
        await fbPatch(`/rooms/${found.roomId}/players/${found.playerId}`, {
          [existingKey]: interpretation
        });
        // Push result
        await pushMessage(userId, [{
          type: 'text',
          text: `✨ 你的解讀結果：\n\n${interpretation}`
        }]);
      }
      continue;
    }

    // ── Text message: bind room code or show menu ─────────────────────────
    if (event.type === 'message' && event.message?.type === 'text') {
      const text = event.message.text.trim();
      const parts = text.split(/\s+/);

      if (parts.length === 2) {
        // Try bind: "ROOMCODE alias"
        const [roomCode, alias] = parts;
        const bound = await bindPlayerToRoom(userId, roomCode.toUpperCase(), alias);
        if (bound) {
          await replyMessage(event.replyToken, [
            {
              type: 'text',
              text: `✅ 綁定成功！歡迎 ${alias}，已連結房間 ${roomCode.toUpperCase()}。`
            },
            buildMenuMessage()
          ]);
        } else {
          await replyMessage(event.replyToken, [{
            type: 'text',
            text: `❌ 找不到房間 ${roomCode} 中的玩家「${alias}」，請確認房間碼與別名是否正確。`
          }]);
        }
        continue;
      }

      // Already bound → show menu
      const found = await findPlayerByLineId(userId);
      if (found) {
        await replyMessage(event.replyToken, [
          { type: 'text', text: `歡迎回來，${found.player.alias}！請選擇解讀類型：` },
          buildMenuMessage()
        ]);
      } else {
        await replyMessage(event.replyToken, [buildBindPromptMessage()]);
      }
    }
  }

  res.status(200).send('OK');
};
