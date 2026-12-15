---
title: Discord AI Bot
emoji: 🤖
colorFrom: purple
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Discord AI Chatbot (Dengan Personalisasi Penuh)

Bot Discord AI yang bisa membalas pesan seperti teman ngobrol dengan kepribadian, gaya bicara, dan ingatan percakapan yang bisa kamu atur sesuka hati.

## Fitur Utama
- **Personalisasi Mudah (`persona.json`)**: Ubah nama, gaya bahasa, sifat, dan aturan bot dalam satu file, atau buat beberapa preset sekaligus.
- **Ganti Persona Langsung dari Discord**: Pakai `!persona <nama>` atau `!persona custom <instruksi>` langsung di chat.
- **Ingatan Konteks Percakapan**: Bot mengingat riwayat obrolan per channel/DM (bisa di-reset dengan `!reset`).
- **Trigger Fleksibel**: Balas otomatis saat di-**mention** (`@Bot`), di-**reply**, di **DM**, atau di channel khusus (`AUTO_REPLY_CHANNEL_IDS`) tanpa perlu mention.
- **Multi-Provider AI**: Mendukung **Google Gemini** (default, ada tier gratis) maupun **OpenAI-compatible API** (OpenAI, Groq, OpenRouter, Ollama lokal, dll.).

---

## Cara Setup dari Nol

### 1. Buat Bot di Discord Developer Portal
1. Buka [Discord Developer Portal](https://discord.com/developers/applications) lalu klik **New Application**.
2. Masuk ke menu **Bot** di sebelah kiri:
   - Klik **Reset Token** untuk mendapatkan `DISCORD_TOKEN` (simpan baik-baik).
   - **PENTING:** Scroll ke bagian **Privileged Gateway Intents**, lalu aktifkan **Message Content Intent** (dan klik **Save Changes**). Tanpa ini, bot tidak bisa membaca isi pesan!
3. Masuk ke menu **OAuth2 -> URL Generator**:
   - Centang **bot**.
   - Di bagian **Bot Permissions**, centang: `View Channels`, `Send Messages`, `Read Message History`.
   - Salin URL yang muncul di bawah, buka di browser, lalu undang bot ke server Discord kamu.

### 2. Dapatkan API Key AI
- **Opsi A (Disarankan - Gratis):** Buka [Google AI Studio](https://aistudio.google.com/apikey), buat API key, lalu isi ke `GEMINI_API_KEY`.
- **Opsi B (OpenAI / Groq / OpenRouter / Ollama):** Ubah `AI_PROVIDER=openai_compatible` di `.env`, lalu isi `OPENAI_BASE_URL`, `OPENAI_API_KEY`, dan `OPENAI_MODEL`.

### 3. Konfigurasi & Jalankan
1. Salin `.env.example` menjadi `.env`:
   ```powershell
   copy .env.example .env
   ```
2. Buka `.env` dan isi `DISCORD_TOKEN` serta `GEMINI_API_KEY`.
3. Jalankan bot:
   ```powershell
   npm start
   ```

---

## Cara Mengubah Personalisasi
Buka file `persona.json` dan edit bagian `systemPrompt` pada preset yang aktif (`activePreset`), atau tambahkan preset baru sesuai karakter yang kamu inginkan. Setelah edit, kamu bisa ketik `!persona reload` di Discord tanpa perlu restart bot!

### Daftar Perintah di Discord
- `!help` — Menampilkan panduan perintah
- `!reset` — Menghapus ingatan percakapan di channel ini
- `!persona` — Melihat persona aktif & daftar preset
- `!persona <id>` — Mengganti preset persona di channel ini
- `!persona custom <instruksi>` — Mengatur kepribadian custom secara instan
- `!persona reload` — Memuat ulang `persona.json`

---

## Deploy ke Koyeb (Gratis)
1. Upload folder proyek ini ke repository **GitHub** kamu (file `.env` otomatis tidak ikut ter-upload karena ada di `.gitignore`).
2. Buka [Koyeb](https://app.koyeb.com/) -> **Create Service** -> pilih **GitHub** -> pilih repo bot kamu.
3. Pada bagian **Builder**, pilih **Dockerfile** (sudah tersedia di repo) atau **Buildpack**.
4. Pilih instance **Free**.
5. Di bagian **Environment Variables**, tambahkan variabel dari `.env` kamu:
   - `DISCORD_TOKEN`
   - `AI_PROVIDER=gemini`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `MAX_OUTPUT_TOKENS=220`
   - `MAX_HISTORY_MESSAGES=10`
   - `TEMPERATURE=0.8`
   - `PORT=8000`
6. Klik **Deploy** dan tunggu hingga status menjadi **Healthy**.
7. *(Penting)* Jika bot sudah online di Koyeb, matikan bot yang berjalan di PC lokal agar tidak membalas pesan dua kali.

---

## Deploy ke Hugging Face Spaces (Gratis)
1. Buat akun di [Hugging Face](https://huggingface.co/) lalu klik **New Space**.
2. Isi nama Space, pilih **SDK: Docker** -> **Blank**, pilih **CPU basic (free)**, lalu pilih **Private** (disarankan) dan klik **Create Space**.
3. Upload file proyek dari folder `D:\discord-ai-bot\bot raiden` ke Space (bisa lewat menu **Files -> Add file -> Upload files** atau `git push`).
   - **PENTING:** **Jangan** upload folder `node_modules` dan **jangan** upload file `.env`!
   - Yang di-upload cukup: `Dockerfile`, `.dockerignore`, `package.json`, `package-lock.json`, `persona.json`, `README.md`, dan folder `src/`.
4. Masuk ke tab **Settings** di Space -> bagian **Variables and secrets** -> klik **New secret** untuk setiap kunci rahasia:
   - `DISCORD_TOKEN` = token bot Discord kamu
   - `GEMINI_API_KEY` = API key Gemini kamu
   (Lalu di **Variables**, tambahkan: `AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `MAX_OUTPUT_TOKENS=220`, `MAX_HISTORY_MESSAGES=10`, `TEMPERATURE=0.8`)
5. Space akan otomatis build dan statusnya berubah menjadi **Running** (bot langsung online!).
6. *(Penting)* Jika bot sudah online di Hugging Face Spaces, matikan bot lokal di PC agar tidak membalas pesan dua kali.

## Cara Ping Gratis Agar Tidak Sleep (UptimeRobot)
1. Buka URL langsung Space kamu (formatnya: `https://<username>-<nama-space>.hf.space` — bisa dilihat di menu **Embed this Space** -> **Direct URL** pada titik tiga di kanan atas Space).
   - *Catatan:* Untuk fitur ping dari luar, Space perlu disetel ke **Public** (aman selama token/API key disimpan di **Settings -> Secrets**, bukan di file!).
2. Daftar akun gratis di [UptimeRobot](https://uptimerobot.com/) atau [cron-job.org](https://cron-job.org/).
3. Klik **Add New Monitor** -> pilih **HTTP(s)** -> masukkan Direct URL `https://<username>-<nama-space>.hf.space` -> set interval ke **5 minutes** -> Save.
