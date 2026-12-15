import 'dotenv/config';
import http from 'node:http';
import { Client, Events, GatewayIntentBits, Partials } from 'discord.js';
import { generateReply } from './ai.js';
import { ConversationMemory } from './memory.js';
import { PersonaManager } from './persona.js';

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
if (!DISCORD_TOKEN || DISCORD_TOKEN === 'your_discord_bot_token_here') {
  console.error('❌ DISCORD_TOKEN belum diatur! Salin .env.example menjadi .env dan isi token bot kamu.');
  process.exit(1);
}

const COMMAND_PREFIX = process.env.COMMAND_PREFIX || '!';
const AUTO_REPLY_CHANNELS = parseIdList(process.env.AUTO_REPLY_CHANNEL_IDS);
const ALLOWED_CHANNELS = parseIdList(process.env.ALLOWED_CHANNEL_IDS);
const MAX_HISTORY = Number.parseInt(process.env.MAX_HISTORY_MESSAGES ?? '16', 10) || 16;
const MEMORY_TTL = Number.parseInt(process.env.MEMORY_TTL_MINUTES ?? '60', 10) || 60;

const memory = new ConversationMemory(MAX_HISTORY, MEMORY_TTL);
const personaManager = new PersonaManager();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

client.once(Events.ClientReady, (readyClient) => {
  const active = personaManager.getPersonaForChannel('default');
  console.log(`✅ Bot online sebagai ${readyClient.user.tag}`);
  console.log(`🤖 Provider AI: ${process.env.AI_PROVIDER || 'gemini'}`);
  console.log(`🎭 Persona default: ${active.name} (${active.id})`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  const isDM = !message.guild;
  if (!isDM && ALLOWED_CHANNELS.size > 0 && !ALLOWED_CHANNELS.has(message.channelId)) {
    return;
  }

  const trimmed = message.content.trim();

  // Tangani perintah teks (misal: !reset, !persona, !help)
  if (trimmed.startsWith(COMMAND_PREFIX)) {
    const handled = await handleCommand(message, trimmed.slice(COMMAND_PREFIX.length).trim());
    if (handled) return;
  }

  // Tentukan apakah bot harus merespons pesan ini
  const shouldReply = await checkShouldReply(message, isDM);
  if (!shouldReply) return;

  // Bersihkan mention bot dari isi pesan
  const cleanContent = trimmed
    .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
    .trim();

  const userText = cleanContent || 'Halo!';
  const authorName = message.member?.displayName || message.author.displayName || message.author.username;

  // Tampilkan indikator "sedang mengetik..." secara paralel tanpa memblokir request AI
  message.channel.sendTyping().catch(() => {});
  const typingInterval = setInterval(() => {
    message.channel.sendTyping().catch(() => {});
  }, 8000);

  try {
    const persona = personaManager.getPersonaForChannel(message.channelId);
    memory.addMessage(message.channelId, 'user', userText, authorName);
    const history = memory.getHistory(message.channelId);

    const replyText = await generateReply({
      systemPrompt: persona.systemPrompt,
      history,
    });

    memory.addMessage(message.channelId, 'assistant', replyText);
    await sendLongReply(message, replyText);
  } catch (err) {
    console.error('❌ Error saat menghasilkan balasan:', err);
    await message.reply('Maaf, lagi ada gangguan di sistem AI-ku. Coba sebentar lagi ya!').catch(() => {});
  } finally {
    clearInterval(typingInterval);
  }
});

async function checkShouldReply(message, isDM) {
  if (isDM) return true;
  if (AUTO_REPLY_CHANNELS.has(message.channelId)) return true;
  if (message.mentions.has(client.user)) return true;

  if (message.reference?.messageId) {
    if (message.mentions.repliedUser?.id === client.user.id) return true;
    try {
      const repliedTo = await message.fetchReference();
      if (repliedTo.author.id === client.user.id) return true;
    } catch {
      // Pesan yang di-reply mungkin sudah dihapus
    }
  }

  return false;
}

async function handleCommand(message, rawCommand) {
  const [cmd, ...args] = rawCommand.split(/\s+/);
  const command = cmd?.toLowerCase();

  if (command === 'reset') {
    memory.clear(message.channelId);
    await message.reply('🧹 Ingatan percakapan di channel ini sudah di-reset!');
    return true;
  }

  if (command === 'help') {
    await message.reply(
      [
        `**Panduan Perintah (${COMMAND_PREFIX})**`,
        `- \`${COMMAND_PREFIX}reset\` — Hapus riwayat obrolan di channel ini`,
        `- \`${COMMAND_PREFIX}persona\` — Lihat persona aktif & daftar preset`,
        `- \`${COMMAND_PREFIX}persona <nama>\` — Ganti preset persona di channel ini`,
        `- \`${COMMAND_PREFIX}persona custom <instruksi>\` — Atur kepribadian custom langsung`,
        `- \`${COMMAND_PREFIX}persona reload\` — Muat ulang file \`persona.json\``,
      ].join('\n')
    );
    return true;
  }

  if (command === 'persona') {
    const sub = args[0]?.toLowerCase();

    if (!sub) {
      const current = personaManager.getPersonaForChannel(message.channelId);
      const list = personaManager
        .listPresets()
        .map((p) => `- \`${p.id}\` (**${p.name}**): ${p.description}${p.isDefault ? ' *(default)*' : ''}`)
        .join('\n');

      await message.reply(
        `🎭 **Persona aktif di channel ini:** ${current.name} (\`${current.id}\`)\n\n**Daftar preset:**\n${list}\n\nGanti dengan \`${COMMAND_PREFIX}persona <id>\` atau \`${COMMAND_PREFIX}persona custom <instruksi>\`.`
      );
      return true;
    }

    if (sub === 'reload') {
      personaManager.reload();
      await message.reply('🔄 File `persona.json` berhasil dimuat ulang!');
      return true;
    }

    if (sub === 'custom') {
      const customPrompt = args.slice(1).join(' ').trim();
      if (!customPrompt) {
        await message.reply(`Contoh penggunaan: \`${COMMAND_PREFIX}persona custom Kamu adalah bajak laut yang ramah dan suka bercanda.\``);
        return true;
      }
      personaManager.setCustomPromptForChannel(message.channelId, customPrompt);
      memory.clear(message.channelId);
      await message.reply('✨ Persona custom berhasil dipasang dan memori percakapan di-reset!');
      return true;
    }

    const ok = personaManager.setPresetForChannel(message.channelId, sub);
    if (!ok) {
      await message.reply(`❌ Preset \`${sub}\` tidak ditemukan. Ketik \`${COMMAND_PREFIX}persona\` untuk melihat daftarnya.`);
      return true;
    }

    memory.clear(message.channelId);
    const updated = personaManager.getPersonaForChannel(message.channelId);
    await message.reply(`🎭 Persona diubah menjadi **${updated.name}** (\`${updated.id}\`) dan memori di-reset!`);
    return true;
  }

  return false;
}

/**
 * Memecah pesan panjang agar tidak melebihi batas 2000 karakter Discord.
 */
async function sendLongReply(message, text) {
  const MAX_LEN = 1950;
  if (text.length <= MAX_LEN) {
    await message.reply(text);
    return;
  }

  const chunks = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= MAX_LEN) {
      chunks.push(remaining);
      break;
    }

    let splitIdx = remaining.lastIndexOf('\n', MAX_LEN);
    if (splitIdx < MAX_LEN * 0.5) {
      splitIdx = remaining.lastIndexOf(' ', MAX_LEN);
    }
    if (splitIdx <= 0) {
      splitIdx = MAX_LEN;
    }

    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  for (let i = 0; i < chunks.length; i++) {
    if (i === 0) {
      await message.reply(chunks[i]);
    } else {
      await message.channel.send(chunks[i]);
    }
  }
}

function parseIdList(value) {
  if (!value) return new Set();
  return new Set(
    value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

// Mini HTTP server untuk healthcheck platform cloud (Hugging Face Spaces / Koyeb / Render)
const PORT = Number.parseInt(process.env.PORT ?? '7860', 10) || 7860;
const healthServer = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('OK');
});
healthServer.on('error', (err) => {
  console.warn(`⚠️ Healthcheck HTTP server dilewati (${err.code || err.message})`);
});
healthServer.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 Healthcheck server aktif di port ${PORT}`);
});

client.login(DISCORD_TOKEN);
