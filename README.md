# BIHAR KOMBAT

A 1v1 Bihar-themed arcade fighting game featuring **Ganesh Sir** vs **Chotapandit**, complete with:

- **VS Computer** (1-player vs AI)
- **Online 1v1** (room codes & shareable links for 2 players on different laptops/phones via WebSockets)
- **Local 2P** (2 players on 1 keyboard)
- **Auto Mobile Touch Controls** (D-pad + LP/HP/LK/HK/Block/Dodge/Special shown automatically on phones/tablets)
- **Custom Character Sprites & Victory Audios** (unique uploaded images & MP3 victory tracks)
- **Animated Bihar Village Arena** (mustard fields, Mithila/Madhubani art, chai stall, cycle rickshaw, marigold garlands)

## Run Locally

```bash
npm start
```

Open `http://localhost:8765` in your browser.

## Deploy Live (Render — Free 24/7 with WebSockets)

This repo includes `package.json` and `render.yaml` ready for Render:

1. Create a new **Web Service** on [Render](https://render.com) connected to this GitHub repo.
2. Runtime: **Node** | Start Command: `node server.js`
3. Deploy — Render gives you a permanent HTTPS URL with full `wss://` online multiplayer & mobile support!

## Controls

- **VS Computer / Online 1v1 (Single Keyboard):** `A`/`D` or `←`/`→` Move · `W`/`↑` Jump · `S`/`↓` Crouch · `F`/`G` (or `J`/`K`) Punch · `R`/`T` (or `U`/`I`) Kick · `H`/`L` Block · `Y`/`O` Special · `Shift` or Double-Tap Dodge
- **Local 2P (Shared Keyboard):**
  - **P1:** `A`/`D` Move · `W` Jump · `S` Crouch · `F`/`G` Punch · `R`/`T` Kick · `H` Block · `Y` Special
  - **P2:** `←`/`→` Move · `↑` Jump · `↓` Crouch · `J`/`K` Punch · `U`/`I` Kick · `L` Block · `O` Special
- **Mobile:** Touch controls appear automatically on touchscreens.
