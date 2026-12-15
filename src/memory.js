/**
 * Menyimpan riwayat percakapan sementara (in-memory) per konteks (channel / DM)
 * agar chatbot bisa mengingat obrolan sebelumnya.
 */
export class ConversationMemory {
  /**
   * @param {number} maxMessages Maksimal pesan yang disimpan per channel
   * @param {number} ttlMinutes Waktu kedaluwarsa dalam menit (0 = tidak pernah)
   */
  constructor(maxMessages = 16, ttlMinutes = 60) {
    this.maxMessages = maxMessages;
    this.ttlMs = ttlMinutes > 0 ? ttlMinutes * 60 * 1000 : 0;
    /** @type {Map<string, { messages: Array<{role: 'user'|'assistant', author?: string, content: string}>, updatedAt: number }>} */
    this.store = new Map();
  }

  /**
   * Mengambil riwayat pesan untuk key tertentu (misal channelId).
   * Otomatis menghapus riwayat jika sudah melewati TTL.
   * @param {string} key
   */
  getHistory(key) {
    const entry = this.store.get(key);
    if (!entry) return [];

    if (this.ttlMs > 0 && Date.now() - entry.updatedAt > this.ttlMs) {
      this.store.delete(key);
      return [];
    }

    return entry.messages;
  }

  /**
   * Menambahkan pesan baru ke riwayat dan memangkas jika melebihi batas.
   * @param {string} key
   * @param {'user'|'assistant'} role
   * @param {string} content
   * @param {string} [author]
   */
  addMessage(key, role, content, author) {
    const messages = this.getHistory(key);
    messages.push({ role, author, content });

    while (messages.length > this.maxMessages) {
      messages.shift();
    }

    this.store.set(key, {
      messages,
      updatedAt: Date.now(),
    });
  }

  /**
   * Menghapus riwayat percakapan untuk key tertentu.
   * @param {string} key
   */
  clear(key) {
    this.store.delete(key);
  }
}
