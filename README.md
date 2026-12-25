# Taiskar PVT — Festival Simulator Tycoon
**Primeira Noite · V0.9.0** | Public development snapshot, 2026-12-25

A free, original festival management simulator by Taiskar PVT / SCAR CORP. This repository preserves the gameplay code and assets from the released Windows V0.9.0, with only the layout adaptation needed for the public source tree. It is not the Windows distribution itself: native launchers, bundled Node binaries and build intermediates are excluded. No player saves, music or bundled sound effects are included. Import your own authorized MP3 or WAV, wait for audio analysis and press Play to begin the festival.

## Run from source
1. Install Node.js 26.x (the Windows release shipped 26.15.0).
2. From the repository root run `npm start`. No npm dependencies are required for this local server.
3. Open `http://127.0.0.1:8782/adm.html` in a WebGL-capable browser. Use a fresh browser profile if you require a clean game state; no saved player progress is distributed.
4. Stop the server with Ctrl+C.

The server listens only on loopback. The game includes Primeira Noite in Career and Sandbox; Sandbox has unlimited money. Obtain the packaged Windows version at https://scarcorp.com.br/downloads or https://gamejolt.com/games/taiskar-pvt-tycoon/1136517.

Code: MIT, subject to the scope in [LICENSING.md](LICENSING.md). Asset and third-party notices: [LICENSES/](LICENSES/). Source integrity: SHA256SUMS.txt and PROVENANCE.json.
