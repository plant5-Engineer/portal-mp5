# Portal Maintenance Plant 5

Portal informasi dan *launcher* untuk Seksi Pemeliharaan Plant 5, PT Bio Farma. Portal ini menghubungkan pengguna ke aplikasi monitoring dan pemeliharaan (WTP, CMMS, Chiller), menampilkan KPI tim, lingkup layanan, profil tim, dan kontak.

- Situs **statis**: HTML, CSS, dan JavaScript tanpa *build step* dan tanpa *backend*.
- Portal **tanpa login**. Setiap aplikasi tujuan memakai login masing-masing.
- Konten yang sering berubah ada di `config/*.json`, jadi bisa diubah tanpa menyentuh HTML.
- Font (Plus Jakarta Sans, Inter) di-*host* sendiri, sehingga portal tetap tampil benar di jaringan lokal tanpa internet.

## Struktur

```
index.html              Halaman utama
assets/css/             styles.css (tema), fonts.css
assets/js/main.js       Navbar, dropdown, orbit, KPI, tim, jam, suhu
assets/img/             Foto, logo, favicon
assets/fonts/           File font woff2 (SIL OFL 1.1)
config/apps.json        Daftar aplikasi: menu Layanan + 6 kartu orbit
config/kpi.json         Nilai KPI (diisi manual)
config/content.json     Kontak, data tim, sumber data suhu
```

## Menjalankan

Data dibaca dengan `fetch()`, jadi halaman **harus** dibuka lewat web server. Membuka `index.html` langsung (`file://`) akan membuat menu, kartu, KPI, dan tim kosong.

Uji cepat di komputer sendiri:

```bash
cd portal-mp5
python -m http.server 8080
# buka http://localhost:8080
```

Untuk server produksi, salin seluruh folder ke web server statis apa pun (Nginx, Apache, IIS). Contoh Nginx:

```nginx
server {
    listen 80;
    server_name portal.mp5.internal;   # atau IP server
    root /var/www/portal-mp5;
    index index.html;
    location /config/ { add_header Cache-Control "no-cache"; }
}
```

## Mengubah konten

| Yang diubah | File | Keterangan |
|---|---|---|
| Alamat aplikasi | `config/apps.json` | `menu` = dropdown Layanan, `orbit` = 6 kartu berputar. Ganti alamat dummy `*.mp5.internal` dengan alamat asli. |
| Angka KPI | `config/kpi.json` | `value` angka atau `null` (tampil `[xx]`). `status`: `ok`, `warn`, `stale`. |
| Tim | `config/content.json` → `team` | Isi nama, jabatan, area, bio. Foto disimpan di `assets/img/team/` lalu tulis path-nya di `photo`. |
| Kontak | `config/content.json` → `contacts` | |
| Suhu | `config/content.json` → `temperature` | `endpoint`: URL JSON yang mengembalikan suhu (mis. endpoint Node-RED), `field`: nama properti angkanya (boleh bertingkat, mis. `data.temp`). `null` = tampil `--°C`. |
| Warna tema | `assets/css/styles.css` → `:root` | Ubah `--glow-a`, `--glow-b`, dan `--accent` (beserta versi `-rgb`-nya). |

**Suhu default** memakai [MET Norway Locationforecast](https://api.met.no/) (gratis, tanpa API key, lisensi CC BY 4.0). Atribusi tampil otomatis di footer dan wajib dipertahankan. Komputer pengguna perlu bisa mengakses `api.met.no`; jika tidak, kapsul suhu tampil `--°C`. Data ini adalah suhu udara model cuaca untuk titik koordinat Bandung, bukan suhu terukur di pabrik.

Alternatif tanpa internet, endpoint suhu di Node-RED: buat node `http in` (GET `/api/suhu`), lalu `function` yang mengisi `msg.payload = { temperature: <nilai sensor> }`, lalu `http response`. Jika portal dan Node-RED berbeda host/port, tambahkan header `Access-Control-Allow-Origin` pada respons.

## Catatan terbuka

- **Warna & brand (OPEN-07):** palet cyan/ungu masih belum memakai warna resmi Bio Farma.
- **Definisi KPI (OPEN-10)** dan **isi Our Services (OPEN-11)** masih placeholder.
- **Alamat CMMS dan Chiller, nilai KPI, data tim, dan kontak** masih dummy (on hold).
- **Logo BUMN** belum ada filenya.
- **Gambar:** foto layanan (PM, CM, Utility) berasal dari Unsplash (lisensi Unsplash). Sebagian gambar kartu orbit disediakan pemilik proyek; pastikan lisensinya sebelum dipakai di luar lingkungan internal.
- **Aksesibilitas:** carousel orbit, carousel tim, dan strip logo bergerak otomatis tanpa tombol jeda (berhenti saat di-hover dan saat pengaturan "kurangi gerakan" aktif). Ini belum memenuhi WCAG 2.2.2.
