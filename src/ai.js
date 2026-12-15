import { GoogleGenAI } from '@google/genai';

let geminiClient = null;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey });
  }
  return geminiClient;
}

/**
 * Mengirim riwayat percakapan ke AI provider dan mengembalikan teks balasan.
 * @param {object} params
 * @param {string} params.systemPrompt Instruksi kepribadian bot
 * @param {Array<{role: 'user'|'assistant', author?: string, content: string}>} params.history Riwayat chat
 * @returns {Promise<string>}
 */
const CHAT_STYLE_RULE =
  '\n\nAturan Gaya Chat: Balas dengan singkat, padat, dan natural seperti chat Discord sehari-hari (cukup 1-3 kalimat pendek), kecuali jika user meminta penjelasan detail. Hindari paragraf panjang, format artikel, atau basa-basi bertele-tele.';

export async function generateReply({ systemPrompt, history }) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const parsedTemp = Number.parseFloat(process.env.TEMPERATURE ?? '0.8');
  const temperature = Number.isNaN(parsedTemp) ? 0.8 : parsedTemp;
  const fullSystemPrompt = `${systemPrompt}${CHAT_STYLE_RULE}`;

  if (provider === 'gemini') {
    return generateWithGemini({ systemPrompt: fullSystemPrompt, history, temperature });
  }
  if (provider === 'openai_compatible') {
    return generateWithOpenAICompatible({ systemPrompt: fullSystemPrompt, history, temperature });
  }
  throw new Error(`AI_PROVIDER tidak dikenal: "${provider}". Gunakan "gemini" atau "openai_compatible".`);
}

async function generateWithGemini({ systemPrompt, history, temperature }) {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('GEMINI_API_KEY belum diisi di file .env');
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const maxOutputTokens = Number.parseInt(process.env.MAX_OUTPUT_TOKENS ?? '500', 10) || 500;
  const contents = history.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [
      {
        text: msg.role === 'user' && msg.author ? `[${msg.author}]: ${msg.content}` : msg.content,
      },
    ],
  }));

  const config = {
    systemInstruction: systemPrompt,
    temperature,
    maxOutputTokens,
  };

  // Minimalkan thinking agar respons chat jauh lebih cepat
  if (model.includes('gemini-3')) {
    config.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  } else if (model.includes('gemini-2.5')) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }

  const response = await client.models.generateContent({
    model,
    contents,
    config,
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini mengembalikan respons kosong.');
  }
  return text;
}

async function generateWithOpenAICompatible({ systemPrompt, history, temperature }) {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const maxOutputTokens = Number.parseInt(process.env.MAX_OUTPUT_TOKENS ?? '500', 10) || 500;

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY belum diisi di file .env');
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((msg) => ({
      role: msg.role,
      content: msg.role === 'user' && msg.author ? `[${msg.author}]: ${msg.content}` : msg.content,
    })),
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxOutputTokens,
      messages,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenAI-compatible API error (${res.status}): ${errBody}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('API mengembalikan respons kosong.');
  }
  return text;
}
