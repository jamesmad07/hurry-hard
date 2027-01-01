# STATUS — HURRY HARD! v3 season tour + visual overhaul (best-curling-game-20261228-2125)

Rebuild v3 dikerjakan 2027-01-01 sore WIB di copy terpisah `entries/curling-v3/`
(copy dari `entries/curling-v2/` tanpa `.git`). `entries/curling/` dan
`entries/curling-v2/` TIDAK diedit. TIDAK ada push GitHub, submit/resubmit,
fee, atau sentuhan kredensial/secret.

Konteks rank resmi: submission v2 (`01a2c7bb-59f2-7650-986c-c79841458fb3`)
blind round 2 = **488/6374, score 611876** (naik dari 682/5241 round 1).
Deadline final 5 Jan 2027 04:25 WIB, blind round 3 cutoff 3 Jan 2027
10:25 WIB, $100/50 tempat berbayar, gratis.

**Inventaris bundle: sesi builder v3 ini WAJIB masuk bundle transkrip
resubmit berikutnya** (semua kode baru di bawah ditulis di sesi ini),
bersama sesi builder P0/P1/P2 v2 dan sesi koordinator/builder/peneliti/
submit lama sesuai INSTRUKSI.md. Jangan resubmit sebelum bundle lengkap.

Judul baru (jujur sesuai fitur nyata): **HURRY HARD! — Season Tour, Rival
Ladder, Drills & Ghost Replay (8-End Curling vs AI)**
(README, `game/index.html`, `main.ts`).

## Sistem kedalaman baru (nyata, terlihat di screenshot)

### 1. Season tour — 6 venue, es berbeda sungguhan (`game/src/season.js`, baru)

- Enam stop, tiap rival menjaga rink kandangnya: Willow Creek Club
  (Pippa), Harborview Arena (Dex), Aurora Dome (Ingrid), Foundry Hall
  (Rafael), Glacier Point (Yuki), Summit Championship Rink (Astrid).
- `ice.friction/curl/sweepFriction/sweepCurl` per venue masuk ke
  `physics.setIceProfile()` (baru di `physics.js`, `BASELINE_ICE` untuk
  drills/QA). Bukti QA: release sama berhenti x=2,38 di Glacier Point vs
  x=−1,87 di Foundry Hall (selisih 4,25 m); bend 0,91 m di Summit vs
  0,46 m di Willow Creek. Draw weight pemain (`speedForStopDistance`)
  dan AI (`ai.js` kini memakai friction venue, bukan 1,0 hardcoded)
  mengikuti es; prediksi aim mensimulasikan es venue.
- Season map (panel, tombol SEASON MAP / key **T**): 6 stop dengan mini
  sheet berpalet venue, skip kandang, bar SPEED/CURL turunan angka
  fisika, status BEATEN ✓ / HERE ▸ / LOCKED; klik stop terbuka =
  travel + match baru di es itu, stop terkunci ditolak dengan status.
  Match yang berjalan dijeda di belakang board (seperti ladder).
- Palet per venue mewarnai ulang es, ring house, boards, glow arena dan
  sign venue — tiap stop terlihat beda rink-nya.
- Drills tetap di es netral baseline (preset aim tidak rusak); keluar
  drills mengembalikan es venue.

### 2. Achievements — 12 medal terpicu gameplay (`game/src/achievements.js`, baru)

FIRST COUNTER, BUTTON KISS (≤0,25 m), GUARD WALL (2 guard), TAKEOUT
ARTIST (menghapus shot stone lawan), SWEEP HERO, DOUBLE, THE STEAL,
BLANK KEEPER, EXTRA END, MATCH WINNER, LADDER CLIMBER, DRILL MASTER
(≥12★). Dievaluasi di `main.js` dari posisi settle/end score/drill/
ladder nyata, hanya delivery manusia AMBER. Persisten localStorage
(guarded + sanitasi korup), toast chip emas "MEDAL EARNED" di sheet,
baris medal di season card + season map (MEDALS x/12).

### 3. Shot telemetry (di `season.js` + panel)

Sesudah tiap delivery panel menampilkan release speed, curl drift
terukur dari trail asli (jarak tegak lurus maks dari chord
release→rest), dan detik sweeping: `TELEMETRY · release 6.4 m/s ·
curl 0.58 m · swept 2.3s`.

## Visual overhaul + pecah render (celah P2 v2 ditutup)

`render.js` 1079 baris dipecah menjadi file bernama jelas, deklarasi
pertama tiap file menamai sistemnya:

- `render-stage.js` (115) — `BROADCAST_STAGE`, geometri VIEW/PANEL,
  primitif teks/tombol, `uiRects` (termasuk rect season).
- `render-sheet.js` (659) — arena, es, house, granite, brush lane,
  ghost, prediksi, impact, PiP.
- `render-figures.js` (133) — sweeper + thrower.
- `render-hud.js` (503) — score bug, scoreboard, season card, board
  drills/ladder/season, kontrol, banner + toast medal.
- `render.js` (81) — komposer frame + vignette, re-export untuk
  input/main.

Perubahan visual yang terlihat:

- Strip crowd titik vertikal di belakang house **dihapus** → end stand
  berundak (tier horizontal + kepala penonton) dengan sign venue
  menyala; stands atas/bawah berundak dengan kursi kosong sesekali.
- Es kaya: gradasi palet venue, sheen lane memanjang, pool refleksi
  lampu memanjang, pebble lebih rapat + sparkle, goresan skate/sweep
  samar. House berdepth: shadow, shading gradien per ring, edge
  highlight, tick crosshair button, angka 12/8/4 ber-shadow. Ring
  luar house kini warna venue (Aurora = ungu, menonjol di thumbnail).
- Batu lebih besar (radius visual ×1,14), granite speckled 40 titik,
  bevel + running-band sheen, disc atas gradien tim, handle ber-shadow
  dengan knob + baut tengah, shadow dua lapis.
- Sweeper figur jauh lebih besar/jelas (cap 46→56, badan 0,92 m di
  samping-depan batu dengan udara bersih dari granite; jaket zipper +
  stripe, celana stride + sepatu bersol, kepala+topi+rambut, dua
  lengan ke broom, pad lebih kecil + spray es saat sweeping). Tidak
  lagi blob kuning menimpa batu.
- Boards sponsor berpanel selang-seling warna venue + rail highlight +
  shadow ke es; lighting broadcast dua pool + vignette sudut.
- Panel kanan tidak lagi padat teks kecil: komentar 1 baris besar,
  season card (venue + bar SPEED/CURL + next rival + pip ladder +
  baris medal), telemetry, tombol 4 baris (DRILLS/REPLAY, SEASON MAP/
  LADDER, VS AI/2 PLAYERS, NEW MATCH).

## File berubah lain

`physics.js` (`setIceProfile`/`BASELINE_ICE`, `expectedCurl` default
mengikuti es aktif), `ai.js` (draw weight ikut friction venue),
`state.js` (`match.venueId`), `main.js` (763→909: season screen,
award medal, telemetry, es venue per match, pause board season),
`input.js` (dispatch season), `shots.js` (staging konsisten + shot
season), `README.md`, `game/index.html`, `main.ts`, `shots.json`,
`tools/qa-season.mjs` (baru), 4 screenshot (4-drills diganti
4-season; shot drills tetap ada di kode untuk `?shot=drills`).

## Storyboard screenshot (1280×720 JPG q88, semua < 256 KiB)

Capture Chrome headless shell dari `?shot=…&seed=1`, inspeksi visual
beberapa iterasi (overlap panel season/card diperbaiki, sweeper
dijauhkan dari batu/impact):

1. `1-cover.jpg` 202.938 B — last stone end 8 di Aurora Dome, 5—6,
   HAMMER: AMBER, house ungu besar, dua sweeper jelas, brush lane,
   season card (AURORA DOME, bar SPEED/CURL, NEXT 3/6 INGRID SOL
   W2–L1, MEDALS 7/12), DRILLS ★10, telemetry.
2. `2-aim.jpg` 239.351 B — sheet penuh di antara stands berundak +
   boards sponsor, prediksi melengkung + landing ring di button,
   ghost lane, house cam, END 3/8, 2—2, HAMMER: AMBER.
3. `3-sweep.jpg` 194.326 B — takeout close-up, impact ring + spray,
   batu teal terlempar, sweeper di tepi house, HAMMER: TEAL, 3—3.
4. `4-season.jpg` 218.788 B — sistem baru: season tour map 6 venue
   (mini sheet, bar SPD/CRL, BEATEN/HERE/LOCKED), medal row 7/12,
   delivery live di es Aurora, END 5/8, 4—3, HAMMER: AMBER.

Semua shot: sheet dari atas + house + batu dua tim + brush trail +
END/HAMMER/score terbaca. Staging progres konsisten di keempatnya
(drills ★10/18, ladder W 2–L 1, medal 7/12, venue Aurora Dome).

Uji thumbnail: contact sheet (cover 960×540 + 3 shot 320×180) dan
versi lebar 480 diinspeksi visual. Cover terbaca penuh di 480
(END 8/8, 5—6, HAMMER: AMBER, LAST STONE, house ungu + sweeper +
lane); tiga shot kecil beda momen/skala nyata dan END/score/HAMMER
masing-masing terbaca di 320.

## Verifikasi (angka)

- `node tools/qa.mjs`: **27/27 PASS** (tidak turun).
- `node tools/qa-drills.mjs`: **26/26 PASS**.
- `node tools/qa-ladder.mjs`: **30/30 PASS**.
- `node tools/qa-season.mjs` (baru): **24/24 PASS** — 6 venue unik,
  bar turunan fisika, carry fast-vs-heavy beda 4,25 m, bend
  summit-vs-willow beda 0,45 m, draw weight + AI mengikuti venue
  (AI 6,62 m/s Foundry vs 5,95 Glacier), baseline pulih, trigger
  medal hanya untuk manusia, persistensi + storage korup, telemetry
  drift 0,55 m dari trail uji.
- `node --check` semua `game/src/*.js` hijau. Grep network pola ketat
  di `game/` + `main.ts` bersih (hanya false positive lama
  "expectedCurl" pada pola longgar).
- Dossier: `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` dua run identik
  (sha256 dossier.json sama `52941f12…`, diff -r kosong, tepat 4
  screenshot termasuk `4-season.jpg`, file render/season/achievements
  ikut ter-copy).
- Smoke interaksi browser nyata (Chrome headless shell via CDP, klik
  sintetis): boot vs PIPPA VALE di Willow Creek; SEASON MAP membuka
  map; klik Summit terkunci ditolak ("beat PIPPA VALE first"); klik
  Willow Creek travel + match baru; RELEASE meluncur, settle, AI
  membalas guard; **medal nyata terpicu dari delivery pertama**
  (localStorage: first-counter + button-kiss); key G membuka drills,
  key T membuka season map dari drills.

## Sisa celah

- Ladder tetap 6 rival (bukan 12): gaya AI keenamnya teruji beda;
  menambah 6 lagi tanpa gaya yang benar-benar baru hanya klaim scope.
  Scope baru datang dari 6 venue berparameter es + 12 medal +
  telemetry, bukan angka judul.
- Ghost replay tetap satu slot; progres persisten per-browser.
- Figur sweeper masih sprite tegak di sheet top-down, kini besar dan
  jelas serta tidak menimpa batu, tetapi bukan figur top-down sejati.
- Shot drills tidak lagi di contact sheet (diganti season); drills
  tetap terlihat dari tombol DRILLS ★10 + outline `drills.js`.
- Tidak ada klaim peluang naik tanpa bukti: rank resmi terakhir
  **488/6374 (score 611876)**. v3 menutup celah yang terlihat
  (visual flat, sweeper blob, strip titik, panel padat, render.js
  raksasa) dan menambah dua sistem kedalaman nyata yang terlihat,
  tetapi top-50 tetap berarti kira-kira top 0,8% field.

## Gate resubmit (builder tidak submit sendiri)

QA hijau (27+26+30+24) ✓ · dossier dua run identik ✓ · grep network
bersih ✓ · screenshot terinspeksi + uji thumbnail ✓ · bundle: sesi
v3 ini + sesi P0/P1/P2 + sesi lama WAJIB masuk (koordinator merakit).
Menurut builder v3 layak resubmit gratis sebelum round 3
(3 Jan 10:25 WIB) begitu bundle lengkap: perbaikan nyata terlihat di
screenshot dan outline, tanpa risiko gameplay (QA lama utuh), dan
entry final bisa di-pick kembali ke submission v2 bila hasil round 3
ternyata lebih buruk.

---

# Riwayat v2 di bawah ini (STATUS v2 P0/P1/P2, dipertahankan apa adanya)

# STATUS — HURRY HARD! v2 P0 screenshot/HUD (best-curling-game-20261228-2125)

Rebuild P0 dikerjakan 2026-12-30 malam WIB di copy terpisah `entries/curling-v2/`
(copy dari `entries/curling/` tanpa `.git`, agar tidak ada push tak sengaja).
Submission aman `01a2bebe-9810-779f-8d03-a03285df856d` (commit `42703b9`) TIDAK
disentuh; `entries/curling/` tidak diedit. TIDAK ada resubmit, push GitHub,
fee, perubahan kredensial, atau transfer. Rank blind 1 keluar 2026-12-30
22:25 WIB; P0 dikerjakan apa pun rank-nya sesuai matriks
`entries/curling-rebuild-plan.md`. Keputusan resubmit + P1 menunggu rank.

**Inventaris bundle: sesi builder rebuild P0 ini WAJIB masuk bundle transkrip
resubmit berikutnya** (semua kode baru di bawah ditulis di sesi ini), bersama
sesi koordinator/builder/peneliti/submit lama sesuai INSTRUKSI.md.

## Yang berubah (hanya 3 file kode + README + 4 screenshot)

- `game/src/render.js` (671 → 810 baris):
  - Top bar: pill hammer lebar penuh `HAMMER: AMBER` / `HAMMER: TEAL`
    (23px/900, putih di atas warna tim gelap, border tim 3px, diukur
    `fitText` agar tidak pernah terpotong — bug "HAMMER AMB/TEA" hilang).
    END 31px, skor 40px, dot tim tidak lagi menimpa angka.
  - Banner tengah dihapus → chip kecil pojok kiri-atas viewport
    (judul 21px + sub 14px, lebar mengikuti teks maks 372px); house tidak
    pernah tertutup. Overlay teks "HURRY HARD!" di atas es dihapus; teks
    boards juga tidak lagi menduplikasi judul.
  - Brush trail: dua pita kuning pekat → satu lane poles translusen tipis
    (offset tegak lurus arah gerak, memudar ke ekor) + tepi lane samar +
    streak bristle hairline. Ghost lane batu sebelumnya digambar dengan
    renderer yang sama (teal, lebih tipis) saat aiming.
  - Sweeper figur utuh (jaket terisi, kaki+sepatu, kepala+topi, dua lengan
    ke broom), badan di depan-samping batu dan tidak menimpa granite;
    pad broom gelap bertepi kuning menyentuh es tepat di depan batu dan
    menggosok melintang jalur. Ukuran figur dibatasi (maks 46) agar
    close-up tidak jadi raksasa. Thrower di hack juga figur utuh.
  - Crowd dipangkas: maks 3 baris redup menempel boards + 3 kolom di
    belakang house; sheet menguasai frame. PiP house-cam diperkecil
    (262×170), strip full-sheet diberi label `FULL SHEET`.
  - Prediction: garis titik bercasing gelap, landing ring seukuran batu +
    ring luar berdenyut + titik tengah. Weight meter: label zona tidak
    lagi ditimpa marker, teks WEIGHT lebih kontras. Scoreboard
    "SCOREBOARD — BY END", angka per-end lebih besar. Tombol besar saat
    end/match selesai menampilkan hasil berwarna tim (mis. AMBER SCORES 3).
  - Impact ring baru: ring mengembang + tick radial di titik kontak
    granite (dipicu event tabrakan nyata di main.js).
- `game/src/shots.js` — storyboard 4 shot skala/momen berbeda, semua tetap
  sheet dari atas + house + batu dua tim + brush lane + END/HAMMER/score:
  1. Cover (skala 88): last stone end 8 masuk di antara guard, sweepers
     aktif, chip LAST STONE — END 8, skor 5—6, HAMMER: AMBER.
  2. Aim (skala 38, sheet penuh selebar frame): garis prediksi titik
     melengkung + landing ring di button + ghost lane guard sebelumnya +
     meter weight terbaca + house-cam kecil.
  3. Takeout (skala 112 close-up): sesaat sesudah kontak, impact ring +
     spray es, batu teal terlempar keluar house, HAMMER: TEAL.
  4. Score (skala 72 lebih lebar): end 4 complete, hog line + guard +
     house + scoreboard per-end, AMBER SCORES 3, hammer ke TEAL.
- `game/src/main.js`: kamera aim diperbesar (skala 35 → 38, sheet penuh),
  state impact dari tabrakan, preset shot membawa replayTrail/impact,
  frame screenshot deterministik (waktu dibekukan di shot mode).
  Gameplay/fisika/AI tidak diubah (`physics.js`, `ai.js`, `state.js`,
  `input.js`, `audio.js` identik dengan v1).
- `README.md`: deskripsi screenshot 2–4 disesuaikan storyboard baru.

## Verifikasi

- `node tools/qa.mjs`: **27/27 PASS** (draw 0,03 m dari button, curl
  ±0,60 m, sweeping carry + straighten, takeout, FGZ guard diganti,
  AI-vs-AI 8 end/128 delivery, Champion 6–0 atas Rookie) — sama persis
  dengan baseline v1 sebelum edit.
- Grep network di `game/` bersih (fetch/XHR/WebSocket/http/url()/@import/
  sendBeacon/EventSource: tidak ada; "expectedCurl" adalah false positive
  pola lama). `node --check` semua `game/src/*.js` hijau.
- Dossier: `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` dua run menghasilkan
  `dossier.json` identik (sha256 sama, output di /tmp, bukan di entry).
- Screenshot baru 1280×720 JPG q88 (semua < 256 KiB cap), di-capture via
  Chrome headless dari `?shot=…&seed=1`, diinspeksi visual 3 iterasi:
  - `screenshots/1-cover.jpg` 179.406 B
  - `screenshots/2-aim.jpg` 211.523 B
  - `screenshots/3-sweep.jpg` 171.228 B
  - `screenshots/4-score.jpg` 177.180 B
- Uji thumbnail: contact sheet (cover 960×540 di atas, 3 shot 320×180 di
  bawah) + contact sheet dikecilkan ke lebar 480 diinspeksi visual.
  Pada contact sheet: cover terbaca sekilas END 8/8, 5—6, HAMMER: AMBER,
  LAST STONE, chip LAST STONE — END 8, house + lane + sweepers jelas;
  tiga shot kecil masing-masing terbaca END/score/HAMMER: AMBER|TEAL dan
  momennya berbeda nyata (sheet penuh+prediksi / house close-up takeout /
  frame lebar scoreboard + tombol AMBER SCORES 3). Pada thumbnail 480
  cover tetap terbaca penuh; teks shot kecil memang jadi sangat kecil
  (batas fisik), tetapi momen/skala ketiganya tetap terbedakan.

## Sisa celah untuk P1/P2 (belum dikerjakan, menunggu rank)

- P1 satu sistem kedalaman terlihat (called-shot drills + ghost replay,
  atau ladder rival skip) + subjudul dipertajam — pilih dari rank blind 1
  sesuai matriks plan. Ghost lane yang kini terlihat di shot aim adalah
  fondasi visualnya, tetapi belum sistem drills/ladder utuh.
- P2 pecah `render.js` (kini 810 baris) menjadi render-sheet/hud/figures
  agar outline source menamai sistemnya.
- Panel kanan + kontrol bawah masih berulang antar-shot (sengaja, bukti
  scoreboard/meter); diferensiasi panel sistem baru adalah pekerjaan P1.
- Figur sweeper masih sprite tegak di sheet top-down (gaya broadcast lama);
  cukup terbaca dan tidak menimpa batu, tetapi bukan figur top-down sejati.
- Tidak ada klaim peluang naik dari P0 saja: peluang apa adanya tetap
  top-50 10–20%, juara <1% sampai rank blind 1 memberi bukti baru.

## P1 — Called-shot drills + ghost replay (2026-12-30 malam WIB, pasca-rank 682/5241)

Rank blind 1 resmi: **682/5241, score 634669**. Matriks plan >500 berlaku:
P0 (di atas) + P1 satu sistem kedalaman nyata & terlihat + reposisi visual.
P1 dikerjakan di copy yang sama `entries/curling-v2/`; `entries/curling/`
tidak diedit, TIDAK ada push GitHub, submit/resubmit, fee, atau sentuhan
kredensial. Next cutoff round 2: 1 Jan 2027 16:25 WIB, quota gratis.

**Inventaris bundle: sesi builder P1 ini WAJIB masuk bundle transkrip
resubmit berikutnya** (semua kode baru di bawah ditulis di sesi ini),
bersama sesi builder P0 dan sesi koordinator/builder/peneliti/submit lama
sesuai INSTRUKSI.md.

### Yang berubah per file

- `game/src/drills.js` (baru, 220 baris) — deklarasi pertama
  `CALLED_SHOT_DRILLS`: 6 called shot (button draw, centre guard, corner
  guard, freeze, takeout, hit-and-roll), masing-masing set-up posisi nyata,
  target + zona bintang, preset aim, dan `evaluateDrill` yang menilai
  0–3 bintang dari posisi batu sesudah settle di simulator fisika asli
  (freeze yang menggeser counter >0,45 m dibatasi 1★; takeout 3★ hanya
  bila shooter tetap counting; guard di luar free-guard zone dibatasi 1★).
  Best stars per drill persisten di localStorage (guarded try/catch,
  fallback in-memory).
- `game/src/replay.js` (baru, 114 baris) — deklarasi pertama
  `class GhostReplay`: merekam semua batu tiap delivery (30 fps), playback
  interpolasi antar-frame sebagai ghost translusen di atas sheet live,
  termasuk ghost lane batu yang dilempar. Tidak menyentuh state match.
- `game/src/main.js` (424 → 607 baris): mode drills (match disimpan utuh
  dan dipulihkan saat BACK TO MATCH; konteks END/score/HAMMER tetap di
  top bug), set-up drill per pilihan, grading saat settle + simpan bintang,
  recording tiap delivery (match & drill), playback ghost 1,35×, tombol
  release drill = THROW THE CALLED SHOT (klik lagi sesudah settle = next
  drill), key G drills / P replay / N next / R retry di drill.
- `game/src/render.js` (810 → 966 baris): drill board di panel (6 baris
  drill bisa diklik + bintang best + total ★x/18, call + zona grade +
  hasil terakhir, RETRY/NEXT/GHOST REPLAY/BACK TO MATCH), tombol
  DRILLS ★x + GHOST REPLAY di panel match, target rings berbintang
  (★★★/★★/★) + chip label target di es, ghost stones translusen
  ber-outline dashed + chip GHOST REPLAY, subjudul top bar
  "8 ENDS · FREE GUARDS · DRILLS & GHOST REPLAY", status kanan
  DRILL n/6 + CALLED SHOT · ★x/18 saat drilling, boards iklan drills/ghost.
- `game/src/input.js`: dispatch klik drill board vs panel match
  (isDrill), handler select/retry/next/exit/drills/replay.
- `game/src/shots.js`: shot 4 `score` diganti `drills` — end 4, 3—3,
  HAMMER: TEAL, drill board terbuka di FREEZE (★10/18), set-up freeze
  asli di es, target rings FREEZE SPOT, garis prediksi ke freeze spot,
  ghost replay lemparan terakhir (★★) di tengah lane.
- `tools/qa-drills.mjs` (baru): test headless drills/replay terpisah agar
  `tools/qa.mjs` tetap persis 27 check.
- `README.md`, `game/index.html`, `main.ts`, `shots.json`: judul/subjudul
  dipertajam ke "8 Ends, Free Guards, Called-Shot Drills & Ghost Replay
  vs AI"; screenshot 4 = `4-drills.jpg` (`?shot=drills&seed=1`),
  `4-score.jpg` lama dihapus (tetap tepat 4 screenshot).

### Verifikasi P1

- `node tools/qa.mjs`: **27/27 PASS** (tidak berubah dari baseline).
- `node tools/qa-drills.mjs`: **26/26 PASS** — keenam preset called shot
  terbukti makeable 3★ lewat simulator (draw 0,04 m dari button, centre
  guard 0,07 m, corner guard 0,12 m, freeze gap 0,10 m counter tak
  bergerak, takeout & hit-and-roll removed+stay), grading menghukum
  outcome buruk (through-house 0★, freeze digeser dibatasi, guard hogged
  0★), progres bintang + persistensi storage + fallback storage rusak,
  ghost replay record/interpolasi/clamp/path.
- Smoke interaksi browser nyata (Chrome headless shell, klik sintetis
  lewat halaman uji sementara yang sudah dihapus): DRILLS membuka board
  drill 1, THROW meluncur dengan sweepers, settle ter-grade
  ★★★ BUTTON DRAW 0,04 m dan board jadi ★3/18, GHOST REPLAY memutar
  ghost stone + lane di atas sheet, BACK TO MATCH memulihkan match
  end 1 utuh dengan tombol GHOST REPLAY aktif.
- `node --check` semua `game/src/*.js` hijau. Grep network di `game/` +
  `main.ts` bersih (pola ketat; "expectedCurl" false positive lama).
- Dossier: `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` dua run identik
  (sha256 dossier.json sama `956b0060…`, diff -r kosong, 4 screenshot
  ikut ter-copy termasuk `4-drills.jpg`).
- Screenshot 1280×720 JPG q88, semua < 256 KiB, capture Chrome headless
  dari `?shot=…&seed=1`, diinspeksi visual (shot 4 dua iterasi: skor
  diperbaiki 3—3, judul panel/call text tidak lagi terpotong, chip
  bintang di-ring di-fan agar tidak bertumpuk):
  - `screenshots/1-cover.jpg` 182.369 B (subjudul baru + tombol DRILLS)
  - `screenshots/2-aim.jpg` 214.777 B
  - `screenshots/3-sweep.jpg` 174.237 B
  - `screenshots/4-drills.jpg` 206.964 B — sheet dari atas + house + batu
    dua tim + END 4/8 + 3—3 + HAMMER: TEAL terbaca; drill board 6 drill
    berbintang (FREEZE ter-highlight ★★☆, total ★10/18), target rings
    FREEZE SPOT TARGET di house, ghost stone translusen berlabel
    GHOST REPLAY di lane dashed, banner CALLED SHOT — FREEZE ★★,
    tombol THROW THE CALLED SHOT.
- Uji thumbnail: contact sheet (cover 960×540 + 3 shot 320×180) dan
  versi lebar 480 diinspeksi visual. Cover terbaca penuh; shot 4 pada
  320px terbaca END 4/8, 3—3, HAMMER: TEAL, DRILL 4/6 dan struktur
  drill board berbintang + house + ghost lane terbedakan dari shot lain.

### Sisa celah

- P2 belum dikerjakan: pecah `render.js` (kini 966 baris) menjadi
  render-sheet/hud/figures agar outline source menamai sistemnya.
  `drills.js`/`replay.js` sudah bernama jelas dengan deklarasi pertama
  menamai sistemnya, tetapi render/main makin besar.
- Ghost replay hanya lemparan terakhir (satu slot), belum riwayat
  multi-lemparan; bintang drill persisten per-browser (localStorage),
  bukan akun.
- Figur sweeper masih sprite tegak top-down (catatan P0, belum berubah).
- Tidak ada klaim peluang naik dari P1 tanpa bukti: peluang resmi
  terakhir adalah rank blind 1 **682/5241 (score 634669)**; estimasi
  plan untuk rebuild penuh P0+P1 pada matriks >500 adalah top-50 3–8%,
  juara <1%, dan itu estimasi sebelum bukti round 2.

### Gate resubmit (menurut plan)

QA hijau (27/27 + 26/26) ✓ · dossier dua run identik ✓ · grep network
bersih ✓ · screenshot terinspeksi + uji thumbnail ✓ · bundle: sesi P1
ini + sesi P0 + sesi lama WAJIB masuk (koordinator yang merakit) —
v2 siap resubmit gratis sebelum round 2 (1 Jan 2027 16:25 WIB) begitu
bundle transkrip lengkap; builder tidak submit sendiri.

## P2 — Rival skip ladder + audit fixes (2026-12-30 malam WIB)

Dikerjakan di copy yang sama `entries/curling-v2/`; `entries/curling/`
tidak diedit, TIDAK ada push GitHub, submit/resubmit, fee, atau sentuhan
kredensial. Judul baru: **HURRY HARD! — Rival Skip Ladder, Called-Shot
Drills & Ghost Replay (8-End Curling vs AI)** (README, `game/index.html`,
`main.ts`).

**Inventaris bundle: sesi builder P2 ini WAJIB masuk bundle transkrip
resubmit berikutnya** (semua kode baru di bawah ditulis di sesi ini),
bersama sesi builder P0 + P1 dan sesi koordinator/builder/peneliti/submit
lama sesuai INSTRUKSI.md.

### (1) Ladder 6 rival skip — `game/src/ladder.js` (baru, 153 baris)

- Enam rival bernama dengan gaya beda, urutan naik: PIPPA VALE (THE
  GARDENER, rookie), DEX MORROW (THE BLANKER, club), INGRID SOL (DRAW
  ARTIST, club), RAFAEL ORTIZ (THE HAMMER, club), YUKI TANAKA (FREEZE
  SURGEON, champion), ASTRID LUND (THE WALL, champion).
- Gaya bukan label: profil rival (bias guard/draw/freeze/hit-and-roll/
  takeout/peel, bobot opening guard book, noiseScale, chaos) masuk ke
  `ai.js chooseShot(..., profile)` dan mengubah panggilan shot search
  yang sama. Tombol difficulty lama diganti **LADDER ▸**; VS AI melawan
  rival berikutnya, NEW MATCH = rematch rival yang sama, 2 PLAYERS tetap.
- Board ladder (panel, tombol LADDER / key **L**): 6 baris rival + gaya +
  tier + W-L per rival + BEATEN ✓ / NEXT UP ▸ / LOCKED; klik rival
  terbuka memulai match, rival terkunci ditolak dengan status; BACK TO
  MATCH memulihkan match utuh (timer AI/end dijeda selama board terbuka).
- W-L/next rival selalu terlihat di UI match: kartu ladder di panel
  (`NEXT RIVAL 3/6 · INGRID SOL`, gaya + `W 2–L 1`, 6 pip beaten/next/
  locked), top bar `VS INGRID SOL · DRAW ARTIST`, board `LADDER W x–L y`
  + `NEXT: …`. Hasil match AI tercatat sekali di `closeEnd` (menang =
  rival beaten + unlock berikutnya; kalah = rival tetap next), banner
  akhir menyebut rival + W-L + next rival. Progres persisten
  localStorage (guarded, sanitasi data korup, fallback in-memory).
- Screenshot cover menampilkan kartu ladder itu (NEXT RIVAL 3/6 ·
  INGRID SOL · W 2–L 1 + pip) — lihat staging di bawah.

### (2) Fix audit

- **Kamera ghost replay pull-back**: selama `replayPlayback` kamera
  target selalu AIM_CAM full-sheet (lebih cepat, k 4,4), termasuk replay
  yang dimulai dari endDone/matchDone yang duduk di house close-up —
  ghost tidak lagi meluncur masuk dari luar frame di hack. Garis
  prediksi disembunyikan selama ghost main agar lane replay bersih.
- **Stop audio / cancel recording saat reset & exit**: `audio.stopBeds()`
  baru + `GhostReplay.cancel()` baru; `stopTransient()` di main.js
  dipanggil resetMatch (sekalian membuang recording selesai), setupDrill,
  exitDrills, exitLadder — rumble/swish tidak berdengung ke match
  berikutnya, recording parsial tengah-slide dibuang dan tidak bocor;
  throw drill yang sudah settle tetap bisa di-replay balik di match.
- **Guard aim fase**: satu `canAim()` untuk semua input aim (mouse line,
  drag weight, shot type, turn, key A/D/W/S/Q/E/1–4, release) — hanya
  fase aim + giliran manusia + screen match/drills; tidak lagi bisa
  mengubah aim saat sliding, giliran AI, antar-end, atau di belakang
  board ladder. Sebelumnya onWeight/onTurn tanpa guard sama sekali.
- **fitText skor**: skor bug atas kini `fitText` (maks 128px) dan total
  TOT scoreboard `fitText` (maks 26px) — skor dua digit (10 — 10 di
  extra end) mengecil, tidak menimpa dot tim/pill hammer/sel.
- **Label EXTRA END**: `state.endLabel()` — end >8 tampil `EXTRA END`
  (lalu `EXTRA END 2`), bukan END 8/8 kedua; dipakai bug atas (kuning),
  banner awal end, banner blanked/complete, header scoreboard
  `SCOREBOARD — EXTRA END`, dan summary `finishEnd`.

### (3) Staging cover konsisten dengan progres drills

- `shots.js`: satu staging bersama untuk keempat screenshot — drills
  ★10/18 (best sama persis dengan board shot drills) dan ladder W 2–L 1
  (Pippa + Dex beaten, kalah sekali dari next rival Ingrid Sol, match di
  frame = rematch lawan Ingrid, `rivalId: ingrid-sol` di semua shot).
  Cover tidak lagi menampilkan DRILLS ★0 yang bertentangan dengan board
  ★10/18; kartu ladder cover dan board drills kini satu cerita progres.

### File berubah

`game/src/ladder.js` (baru), `tools/qa-ladder.mjs` (baru), `ai.js`
(profil rival), `state.js` (rivalId + endLabel), `replay.js` (cancel),
`audio.js` (stopBeds), `main.js` (607 → 763: ladder screen/progres,
canAim, stopTransient, kamera replay, banner rival/extra-end),
`render.js` (966 → 1079: kartu ladder, board ladder, panel dipadatkan,
fitText skor, EXTRA END, subjudul RIVAL LADDER · DRILLS · GHOST REPLAY),
`input.js` (dispatch board ladder), `shots.js` (staging konsisten),
`game/index.html`, `main.ts`, `README.md`, 4 screenshot recapture.
Fisika tidak diubah.

### Verifikasi

- `node tools/qa.mjs`: **27/27 PASS** (tidak berubah dari baseline).
- `node tools/qa-drills.mjs`: **26/26 PASS**.
- `node tools/qa-ladder.mjs`: **30/30 PASS** — 6 nama/gaya unik, tier
  tidak turun; gaya mengubah panggilan di es + difficulty yang sama
  (30 call/rival: Gardener draw24/freeze6 tanpa takeout, Blanker
  takeout25, Draw Artist draw30, Hammer takeout30, Surgeon freeze30,
  Wall hit-and-roll23; opening Gardener guard 20/20 vs Hammer 0/20);
  progres W-L (kalah = next sama, menang = unlock, rematch tidak
  melompati antrean, ladder cleared = champion rematch, persistensi +
  storage rusak/korup); audit endLabel EXTRA END/EXTRA END 2/FINAL dan
  replay cancel membuang recording parsial.
- Smoke browser nyata (Chrome headless shell via CDP, klik sintetis):
  boot langsung vs PIPPA VALE; LADDER membuka board 6 rival (NEXT UP +
  5 LOCKED + W 0–L 0, footer tidak terpotong); klik ASTRID terkunci
  ditolak; klik PIPPA memulai match; release lalu klik weight/turn/shot
  tengah-slide tidak mengubah status; NEW MATCH tengah-slide me-reset
  dan GHOST REPLAY sesudahnya tidak jalan (recording ter-cancel);
  delivery penuh + AI guard settle, GHOST REPLAY memutar ghost di
  full-sheet hasil pull-back kamera; DRILLS membuka board dan BACK TO
  MATCH memulihkan match.
- `node --check` semua `game/src/*.js` hijau. Grep network di `game/` +
  `main.ts` bersih (hanya false positive lama "expectedCurl").
- Dossier: `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` dua run identik
  (sha256 dossier.json sama `be35fc8e…`, diff -r kosong, `ladder.js`
  ikut ter-copy, tepat 4 screenshot).
- Screenshot 1280×720 JPG q88, semua < 256 KiB, capture Chrome headless
  dari `?shot=…&seed=1`, diinspeksi visual (cover dua iterasi: kartu
  ladder tidak lagi terpotong/overlap pip, komentar panel tidak
  bertumpuk):
  - `screenshots/1-cover.jpg` 190.595 B — END 8/8, 5—6, HAMMER: AMBER,
    LAST STONE, VS INGRID SOL, kartu NEXT RIVAL 3/6 · INGRID SOL ·
    DRAW ARTIST · W 2–L 1 + pip, DRILLS ★10, tombol LADDER ▸.
  - `screenshots/2-aim.jpg` 224.009 B — sheet penuh + prediksi + kartu
    ladder + DRILLS ★10 yang sama.
  - `screenshots/3-sweep.jpg` 182.114 B — takeout close-up, HAMMER: TEAL.
  - `screenshots/4-drills.jpg` 202.854 B — board FREEZE ★10/18, konsisten
    dengan DRILLS ★10 di cover.
- Uji thumbnail: contact sheet (cover 960×540 + 3 shot 320×180) dan
  versi lebar 480 diinspeksi visual. Pada 960 kartu ladder cover terbaca
  penuh (NEXT RIVAL 3/6 · INGRID SOL, W 2–L 1, DRILLS ★10); pada 480
  cover tetap terbaca END 8/8, 5—6, HAMMER: AMBER, LAST STONE dan kartu
  ladder masih terbedakan; tiga shot kecil tetap beda momen/skala.

### Sisa celah

- Pecah `render.js` (kini 1079 baris) menjadi render-sheet/hud/figures
  belum dikerjakan; `ladder.js`/`drills.js`/`replay.js` sudah bernama
  jelas dengan deklarasi pertama menamai sistemnya.
- Ghost replay tetap satu slot lemparan terakhir; progres ladder/drills
  persisten per-browser (localStorage), bukan akun. Difficulty bebas
  Rookie/Club/Champion kini lewat ladder (tier per rival), bukan tombol
  terpisah — rematch rival beaten adalah jalur main santainya.
- Figur sweeper masih sprite tegak top-down (catatan P0, belum berubah).
- Tidak ada klaim peluang naik dari P2 tanpa bukti: peluang resmi
  terakhir tetap rank blind 1 **682/5241 (score 634669)**; estimasi plan
  rebuild penuh pada matriks >500 adalah top-50 3–8%, juara <1%, sebelum
  bukti round berikutnya.

### Gate resubmit (menurut plan)

QA hijau (27/27 + 26/26 + 30/30) ✓ · dossier dua run identik ✓ · grep
network bersih ✓ · screenshot terinspeksi + uji thumbnail ✓ · bundle:
sesi P2 ini + sesi P1 + sesi P0 + sesi lama WAJIB masuk (koordinator yang
merakit) — v2 siap resubmit gratis begitu bundle transkrip lengkap;
builder tidak push/submit sendiri.
