# YouTube Scroll Mini Player

🌐 [English](README.md) | **Bahasa Indonesia**

Extension Chrome (Manifest V3) yang mengubah video YouTube menjadi **mini player mengambang** saat kamu scroll ke bawah (misalnya membaca komentar), sehingga video tetap terlihat dan terus berjalan.

Berbeda dengan Picture-in-Picture bawaan browser, mini player ini hanya muncul **di dalam tab YouTube itu sendiri**. Tidak ada jendela terpisah, dan tidak terlihat saat kamu pindah ke tab lain.

<!-- Tambahkan screenshot / GIF demo di sini, contoh:
![Demo](docs/demo.gif)
-->

## Fitur

- Mini player otomatis muncul saat video ter-scroll keluar layar, dan kembali ke posisi semula saat di-scroll ke atas
- Hanya aktif di tab YouTube tersebut (bukan PiP bawaan browser)
- Bisa di-resize dengan menarik handle di pojok kiri atas, rasio 16:9 tetap terjaga
- Ukuran terakhir tersimpan dan dipakai lagi di video berikutnya
- Tombol `↑` untuk kembali ke video, dan `×` untuk mem-pause lalu menutup mini player
- Mendukung navigasi antar-video YouTube (SPA) tanpa perlu refresh
- Mode fullscreen tidak terpengaruh
- Tanpa dependensi dan tanpa build step, hanya JavaScript dan CSS biasa

## Instalasi

Extension ini belum ada di Chrome Web Store, jadi dipasang secara manual:

1. Clone atau download repo ini

   ```bash
   https://github.com/aziziabduls/yt-mini-player.git
   ```

2. Buka `chrome://extensions`
3. Aktifkan **Developer mode** (pojok kanan atas)
4. Klik **Load unpacked**, lalu pilih folder `yt-scroll-mini`
5. Buka video YouTube mana saja, lalu scroll ke bawah

Berjalan di browser berbasis Chromium yang mendukung Manifest V3 (Chrome, Edge, Brave, dan sejenisnya).

## Cara pakai

| Aksi | Hasil |
| --- | --- |
| Scroll melewati video | Video menjadi mini player di pojok kanan bawah |
| Scroll kembali ke atas | Video kembali ke posisi semula |
| Tarik handle di pojok kiri atas mini player | Mengubah ukuran (hover dulu agar handle terlihat) |
| Klik `↑` | Scroll halus kembali ke video |
| Klik `×` | Pause video dan tutup mini player |

Setelah mini player ditutup dengan `×`, ia baru aktif lagi kalau video terlihat penuh dan kemudian keluar layar sekali lagi.

## Cara kerja

Tidak ada elemen video baru atau iframe. Extension hanya mengubah tampilan `#movie_player` milik YouTube:

1. `IntersectionObserver` memantau area player (`#player`). Mini player aktif saat kurang dari 25% player terlihat **dan** halaman sudah di-scroll melewatinya.
2. `#movie_player` diberi class `ysmp-mini`, yang membuatnya `position: fixed` di pojok kanan bawah. Tinggi area asli dikunci supaya layout halaman tidak loncat.
3. Ukuran video dan kontrol bawah dipaksa mengikuti ukuran mini player lewat CSS, lalu event `resize` dikirim agar player YouTube menghitung ulang layoutnya.
4. Semua elemen induk player dinaikkan `z-index`-nya (100) selama mode mini, supaya tidak tertimpa sidebar video rekomendasi. Nilainya tetap di bawah header YouTube (2020).
5. Event `yt-navigate-finish` dipakai untuk mereset state saat pindah video, karena YouTube adalah SPA.

Ukuran mini player disimpan lewat `chrome.storage.local` (permission `storage`).

## Kustomisasi

| Yang ingin diubah | Lokasi |
| --- | --- |
| Ambang kapan mini player muncul (default 25%) | konstanta `RATIO` di `content.js` |
| Lebar awal (default 400px) | `miniWidth` di `content.js` dan fallback `--ysmp-w` di `content.css` |
| Lebar minimum / maksimum | `MIN_W` dan `maxWidth()` di `content.js` |
| Posisi (default kanan bawah) | properti `right` dan `bottom` di `content.css` |
| Tampilan (radius, bayangan) | blok `#movie_player.ysmp-mini` di `content.css` |

Kalau posisi diubah ke sisi lain, arah tarikan handle resize di `attachResize()` juga perlu disesuaikan.

## Struktur proyek

```
yt-scroll-mini/
├── manifest.json   # konfigurasi extension (MV3)
├── content.js      # logika: observer, mini mode, resize, tombol kontrol
├── content.css     # styling mini player, handle resize, tombol
├── README.md       # dokumentasi (English)
└── README.id.md    # dokumentasi (Bahasa Indonesia)
```

## Keterbatasan

- Extension bergantung pada struktur DOM dan class CSS YouTube (`#movie_player`, `.ytp-chrome-bottom`, dan lainnya). Kalau YouTube mengubahnya, tampilan mini player mungkin perlu disesuaikan di `content.css`.
- Hanya berjalan di halaman `/watch`. Shorts dan embed tidak didukung.
- Mini player belum bisa dipindah posisinya (drag).

## Troubleshooting

**Mini player tidak muncul**
Reload extension di `chrome://extensions`, lalu refresh tab YouTube. Content script hanya dimuat saat halaman dibuka.

**Mini player tertimpa elemen lain**
Biasanya karena ada stacking context baru dari YouTube. Cek ancestor `#movie_player` di DevTools, lalu tambahkan selector-nya ke aturan `.ysmp-lift` di `content.css`.

**Kontrol video terlihat berantakan**
Kemungkinan class kontrol YouTube berubah. Periksa aturan `.ytp-chrome-bottom` di `content.css`.

## Rencana pengembangan

- [ ] Drag untuk memindahkan posisi mini player
- [ ] Pilihan sudut posisi (4 pojok)
- [ ] Opsi agar mini player hanya aktif saat video sedang playing
- [ ] Halaman opsi untuk mengatur ukuran dan ambang
- [ ] Dukungan Firefox

## Kontribusi

Issue dan pull request dipersilakan. Untuk perubahan besar, buka issue dulu supaya bisa didiskusikan.

## Lisensi

[MIT](LICENSE)