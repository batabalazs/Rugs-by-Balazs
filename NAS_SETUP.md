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

## Követelmények a PC-ken
- **Node.js 22+** telepítve (`https://nodejs.org`)
- A Synology NAS-on semmilyen Docker vagy alkalmazás telepítése nem szükséges — csak egy közös mappa (vagy WebDAV).
