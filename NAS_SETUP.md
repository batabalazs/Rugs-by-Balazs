# Rugs by Balázs — Helyi PC futtatás + Synology NAS szinkronizáció

Az alkalmazás **közvetlenül a számítógépeden (PC/Mac)** fut — gyorsan, offline módban is használhatóan. A **Synology NAS** kizárólag központi tárhelyként és szinkronizáló mappaként szolgál több számítógép között.

## Hogyan működik a többgépes szinkron?

- Minden PC-n a `./data/` mappában van egy gyors **helyi adatbázis és kép gyorsítótár**.
- A háttérben a helyi szerver **rekord-szintű egyesítéssel (merge)** szinkronizál a Synology NAS-on található közös mappával:
  - `workshop.sync.json` — központi projektek, rendelések, készlet, mérések, napló és beállítások
  - `images/` — feltöltött minta képek (automatikusan letöltődnek minden csatlakozott PC-re)
  - `backups/` — napi biztonsági mentések (utolsó 14 verzió)
- Ha két gép egyszerre módosít **különböző** rendeléseket vagy projekteket, szinkronizáláskor **egyik módosítás sem veszik el** — mindkettő egyesítésre kerül.

## Beállítás minden számítógépen (egyszeri lépés)

1. Másolj át a projekt mappát a PC-re (pl. `C:\Apps\RugsByBalazs` vagy `~/Apps/RugsByBalazs`).
2. Másold le a `.env.example` fájlt `.env` néven ugyanabba a mappába.
3. Add meg a gép nevét (`DEVICE_NAME="Muhely-PC"` vagy `"Laptop"`) és **válassz egy NAS szinkron módot**:

### A opció (Ajánlott): Megosztott SMB mappa vagy Synology Drive
- **Windows SMB meghajtó:** `NAS_SYNC_DIR="Z:\\RugsByBalazs"`
- **macOS SMB kötet:** `NAS_SYNC_DIR="/Volumes/RugsByBalazs"`
- **Synology Drive Client** *(akkor is működik, ha a laptop nincs otthon!)*: `NAS_SYNC_DIR="C:\\Users\\Balazs\\SynologyDrive\\RugsByBalazs"`

### B opció: Synology WebDAV Server (HTTPS)
Ha távolról, közvetlen fájlmegosztás nélkül szeretnél szinkronizálni:
```env
NAS_WEBDAV_URL="https://nas-neved.local:5006/RugsByBalazs"
NAS_WEBDAV_USER="balazs"
NAS_WEBDAV_PASS="jelszo"
```

4. Indítsd el a gépen:
   - **Windows:** dupla kattintás a `start-pc.bat` fájlra
   - **macOS / Linux:** `./start-pc.sh`
5. Nyisd meg a `http://localhost:3000` címet (és opcionálisan kattints a **Telepítés** gombra, hogy külön asztali ablakban nyíljon meg!).

## Valódi Windows (.exe) / macOS (.dmg) telepítő készítése

Az alkalmazáshoz kész Electron csomagolás és automatikus GitHub Actions build tartozik (`.github/workflows/build-installer.yml`), így **nem kell Node.js-t telepíteni** a műhelygépekre:

1. Töltsd fel a projektet GitHub-ra (az AI Studio **GitHub** gombjával).
2. A GitHub repo-ban nyisd meg az **Actions** fület → **Build Desktop Installers (Windows & macOS)**.
3. A build lefutása után (~2–3 perc) töltsd le az elkészült telepítőt az **Artifacts** részből:
   - **Windows:** `Rugs-by-Balazs-Windows-Installer` (`Setup .exe` — Asztal + Start menü parancsikonnal)
   - **macOS:** `Rugs-by-Balazs-macOS-Installer` (`.dmg`)
4. Első indítás után a Synology NAS szinkron `.env` beállítófájlja automatikusan létrejön itt:
   - **Windows:** `%APPDATA%\Rugs by Balázs\.env`
   - **macOS:** `~/Library/Application Support/Rugs by Balázs/.env`

Add meg benne a `NAS_SYNC_DIR` (pl. `Z:\RugsByBalazs` vagy Synology Drive mappa) vagy `NAS_WEBDAV_URL` értékeket, majd indítsd újra az appot.

## Követelmények
- **Telepítővel (`.exe` / `.dmg`):** semmi extra nem kell — a futtatókörnyezet benne van a telepítőben.
- **Forráskódból (`start-pc.bat` / `start-pc.sh`):** **Node.js 22+** ajánlott (`https://nodejs.org`).
- A Synology NAS-on semmilyen Docker vagy alkalmazás telepítése nem szükséges — csak egy közös mappa (vagy WebDAV).

## Beépített Patch telepítés (frissítés újratelepítés nélkül)

Miután ez a verzió telepítve van a gépen, minden későbbi felületi módosítás, új funkció és hibajavítás `.rbbpatch.json` frissítőfájlként érkezik — **nem kell újratelepíteni vagy újrafordítani az alkalmazást**.

1. Nyisd meg az alkalmazásban a **Beállítások → Patch telepítés** szekciót.
2. Húzd be vagy válaszd ki a `.rbbpatch.json` fájlt.
3. Ellenőrizd az előnézetet (verziószám, fájldarab, kompatibilitás), majd kattints a **Patch telepítése** gombra.
4. Kattints az **Újratöltés most** gombra — az új verzió azonnal aktív lesz.
5. Bármikor egy kattintással visszaléphetsz a **Visszaállítás előzőre** vagy a **Visszaállás alapverzióra** gombbal.

A patch rendszer külön rétegbe (`data/app-patch/`) telepít, SHA-256 ellenőrzéssel, így a **`workshop.db.json`**, a feltöltött képek, a biztonsági mentések és a **`.env`** Synology NAS szinkron beállítások **soha nem íródnak felül és nem törlődnek**.

*Fejlesztői patch csomagolás:* `npm run build && npm run make-patch -- --version 1.1.0 --title "Frissítés neve" --description "Rövid leírás"`

