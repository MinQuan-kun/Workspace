# IKKUN.OS — Interactive 3D Developer Workspace

An interactive 3D developer desk setup and Windows-style virtual OS built with **Next.js 16**, **Three.js**, **CSS3DRenderer**, and **Tailwind CSS v4**.

- **Repository**: [`MinQuan-kun/Workspace`](https://github.com/MinQuan-kun/Workspace)
- **Author**: Nguyen Huu Minh Quan (**Ikkun**) — Full-Stack & Game Developer

---

## Features

- **3D Interactive Workspace (`/[locale]/3d`)**
  - Custom 3D desk setup with a **VSP G2718Q1** main monitor, **Acer Nitro V15** laptop, **Razer Huntsman** mechanical keyboard, **A4Tech Bloody V7** mouse, live real-time digital alarm clock, PC case, bookshelf, wall posters, and toggleable **Event: Noel** decorations.
  - **Hover Auto-Zoom**: Move the cursor onto the main monitor or laptop screen to zoom in smoothly; move off the screen (or press `ESC`) to return to room view.
  - **Room Controls**: `WASD` / Arrow keys or mouse drag (`OrbitControls`), `Lamp` lighting toggle, `Event: Noel` toggle, and UI sound SFX toggle.
- **Dual Windows-Style Virtual OS (`IKKUN.OS`)**
  - **Main Monitor**:
    - `About Me` — embeds the 2D Portfolio inside a Windows-style resizable window.
    - Playable & featured games as individual desktop apps: `UsagiMon Dash`, `Platformer 2D`, `UsagiMon RPG`, and `MikuPix Studio`.
    - Windows 11-style Taskbar (shows tabs only when opened or minimized), Start Menu with `Restart` / `Shutdown`, and live `EN` / `VI` language switcher.
  - **Laptop (`NITRO V15`)**:
    - Dedicated `Music Player` app supporting YouTube, Spotify, and direct audio links (`.mp3`, `.wav`, `.ogg`).
- **Performance & Asset Optimization**
  - All 7 3D models are compressed to `.glb` with **Draco** geometry compression and **WebP** textures (`1024px` max), reducing total model payload from ~39.4 MB to **~3.4 MB**.
  - Immutable `Cache-Control` headers for `/models/*` and `/draco/*`, capped `devicePixelRatio` (`<= 1.5`), and automatic render pause when the browser tab is hidden.
- **SEO & CI/CD**
  - Bilingual (`en` / `vi`) metadata, `sitemap.xml`, `robots.txt`, `manifest.webmanifest`, OpenGraph/Twitter cards, and `Person` + `WebSite` JSON-LD structured data.
  - GitHub Actions CI (`typecheck`, `eslint`, `next build`) and optional Vercel CD workflow.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **3D Engine**: Three.js (`WebGLRenderer`, `CSS3DRenderer`, `DRACOLoader`, `OrbitControls`, `RoomEnvironment`)
- **Styling & Icons**: Tailwind CSS v4, Lucide React
- **i18n**: `next-intl` (`en`, `vi`)

---

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Typecheck, lint, and build for production
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) (redirects automatically to `/en/3d`).

### Environment Variables (Optional)

| Variable | Description | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical base URL for `sitemap.xml`, `robots.txt`, and OpenGraph | `https://ikkun-portfolio.vercel.app` |

---

## Project Structure

```text
├── .github/workflows/       # CI (typecheck/lint/build) & Vercel CD workflows
├── messages/                # en.json & vi.json translations
├── public/
│   ├── draco/               # Three.js Draco WASM decoder
│   ├── images/              # Wallpapers, posters, avatars & decals
│   └── models/              # Draco + WebP compressed .glb 3D models
└── src/
    ├── app/
    │   ├── [locale]/3d/     # 3D workspace route
    │   ├── manifest.ts      # PWA manifest
    │   ├── robots.ts        # robots.txt generator
    │   └── sitemap.ts       # Multilingual sitemap.xml generator
    ├── components/three/    # WorkspaceScene, IkkunOS, Loading3DScreen, Arcade, Audio
    ├── data/                # Portfolio & game metadata
    ├── i18n/                # next-intl routing & request config
    └── lib/                 # Site URL helpers
```
