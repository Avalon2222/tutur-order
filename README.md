# Tutur · Voice note in, clean order out

[![CI](https://github.com/Avalon2222/tutur-order/actions/workflows/ci.yml/badge.svg)](https://github.com/Avalon2222/tutur-order/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![Groq Whisper](https://img.shields.io/badge/Groq-Whisper%20%2B%20LLM-f55036)
![License: all rights reserved](https://img.shields.io/badge/license-all%20rights%20reserved-2ee59d)

**Live demo: https://tutur.adfastones.com** (mode AI aktif: Whisper + LLM di Groq)

Pelanggan toko sayur kirim voice note WhatsApp: *"Bawang merah setengah kilo, terus cabai rawit seperempat. Eh, kebanyakan, satu ons aja deh. Ayam satu ekor, minta dipotong dua belas ya Bu."* Biasanya admin harus dengar ulang dua-tiga kali, menulis di buku, lalu menghitung. **Tutur** melakukannya dalam hitungan detik: transkrip, daftar barang dengan harga, alamat, jam antar, cara bayar, plus balasan konfirmasi yang siap dikirim.

> Proyek konsep. "Segar Bu Wati" adalah toko fiktif, harga dan rekeningnya juga fiktif. Suara di contoh voice note dibuat dengan AI.

![Order jadi](docs/screenshots/03_order.png)

## 🇬🇧 In English

Tutur turns WhatsApp voice notes into structured grocery orders. Whisper (on Groq) writes a word-timed transcript, a language model reads it into strict JSON (items, amounts, mid-sentence corrections, notes, address, delivery time, payment), and the shop's own code prices everything from its price list. It understands Indonesian, casual Javanese and English. With no API key it still works end to end: a rule-based parser reads the same transcript, and visitors can record through the browser's own speech recognition or simply type.

## Yang bisa dicoba

- **4 contoh voice note** dengan karakter berbeda: ibu rumah tangga yang mengoreksi diri di tengah kalimat, pemilik warung yang belanja grosir, bapak-bapak yang pesan pakai bahasa Jawa (*"lombok ijo seprapat, terong telu, karo kacang dowo rong ikat"*), dan ekspat yang pesan dalam bahasa Inggris.
- **Transkrip karaoke**: kata menyala mengikuti audio, lalu bagian penting disorot per warna: barang, jumlah, koreksi, catatan, alamat, waktu, cara bayar.
- **Tiket order** dengan harga per satuan (1 ons cabai dihitung 0,1 kg), ongkir, total, dan tanda untuk hal yang perlu dicek admin (satuan diasumsikan, jumlah tidak disebut, barang di luar katalog, pelanggan tanya stok).
- **Balasan konfirmasi WhatsApp** otomatis, termasuk pertanyaan susulan kalau ada yang belum jelas.
- **Rekam suara sendiri** (maks 45 detik) atau ketik pesanan.
- **Papan order + daftar belanja ke pasar**: semua order dijumlahkan jadi satu daftar kulakan.
- **ENG | ID** di pojok kanan atas (`?lang=en` atau `?lang=id`).

| Dengar | Papan order |
| --- | --- |
| ![Dengar](docs/screenshots/02_listen.png) | ![Papan order](docs/screenshots/06_board.png) |

## Cara kerjanya

```
voice note ──► /api/transcribe ──► Whisper large-v3 turbo (Groq) ──► teks + waktu per kata
                                                                     │
teks ───────► /api/extract ─────► LLM, JSON schema ketat ───────────┤  (atau mode cepat: src/lib/parse.ts)
                                                                     ▼
                         src/lib/order.ts: cocokkan katalog, konversi satuan, harga, ongkir, tanda cek
```

1. **Dengar.** Audio dikirim langsung ke Groq dan tidak disimpan. Prompt Whisper berisi kosakata toko (brambang, lombok ijo, Griya Asri) supaya ejaannya benar.
2. **Pahami.** Model hanya boleh menyebut `product_id` dari katalog, satuan dari daftar tetap, dan status (`corrected`, `cancelled`, `asked_availability`, dan seterusnya). Semua dicek ulang di `toExtraction()`.
3. **Rapikan.** Harga, total, dan ongkir dihitung oleh kode toko sendiri, bukan oleh AI, jadi angka tidak mungkin dikarang.

Kalau tidak ada `GROQ_API_KEY`, atau semua model sedang sibuk, **mode cepat** mengambil alih: parser berbasis aturan yang paham angka dalam kata (*setengah, seprapat, rong, telu, half a kilo*), koreksi (*"eh, satu ons aja"*), pembatalan (*"nggak jadi"*), catatan (*"dipotong 12"*, *"yang seger"*), alamat (*"kirim ke Jalan Kaliurang kilometer tujuh nomor tiga"* → `Jalan Kaliurang Km 7 No. 3`), dan jam (*"sore wae, jam papat"* → `16.00`). Untuk rekaman pengunjung tanpa AI, transkrip diambil dari pengenal suara bawaan browser.

## Menjalankan sendiri

```bash
npm install
cp .env.example .env.local   # opsional: isi GROQ_API_KEY untuk mode AI
npm run dev                  # http://localhost:3000
npm test                     # tes parser, harga, validasi AI
```

| Variabel | Fungsi |
| --- | --- |
| `GROQ_API_KEY` | Opsional. Mengaktifkan Whisper + LLM. Buat di [console.groq.com/keys](https://console.groq.com/keys). |
| `CHAT_MODEL` | Opsional. Model chat yang dicoba pertama (default `openai/gpt-oss-120b`). |
| `NEXT_PUBLIC_SITE_URL` | Opsional. URL kanonis untuk metadata. |

## Struktur

```
src/data/catalog.ts     daftar harga, satuan, dan nama lain tiap barang (ID, Jawa, Inggris)
src/data/samples.ts     4 contoh voice note + transkrip Whisper per kata
src/lib/parse.ts        mode cepat: transkrip → barang, jumlah, alamat, jam, bayar
src/lib/text.ts         tokenizer, angka dalam kata, satuan
src/lib/order.ts        harga, konversi satuan, ongkir, balasan konfirmasi, daftar belanja
src/lib/ai.ts           Groq: Whisper + LLM dengan JSON schema, validasi hasil
src/app/api/*           transcribe, extract, status (cek Origin + rate limit)
src/components/*        WhatsApp, mesin Tutur, tiket order, papan order
```

## Privasi

Rekaman hanya dikirim ke Groq untuk ditranskripsi dan tidak disimpan di server. Order demo tersimpan di `localStorage` browser masing-masing. API hanya menerima permintaan dari situs ini sendiri (header `Origin`) dan dibatasi per IP.

## Lisensi

Hak cipta dilindungi, bukan open source. Lihat [LICENSE](LICENSE). Dibuat sebagai proyek konsep oleh [ADFA STONES](https://adfastones.com/?ref=tutur).
