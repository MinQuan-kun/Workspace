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
| `NEXT_PUBLIC_ENABLE_CUSTOMIZE` | Set to `true` in `.env.local` to unlock personal Rig Studio & image/repo customization locally | `false` |

---

## Deployment Guide (Vercel + GitHub Actions)

### Option 1: Deploy directly with Vercel (Recommended)
1. Push your code to GitHub (`MinQuan-kun/Workspace`).
2. Go to [vercel.com/new](https://vercel.com/new) and import the `Workspace` repository.
3. Keep the default **Next.js** framework preset (`npm run build`).
4. Add Environment Variable:
   - `NEXT_PUBLIC_SITE_URL` = `https://your-domain.vercel.app` (or your custom domain).
5. Click **Deploy**. After deployment, submit `https://your-domain.vercel.app/sitemap.xml` to Google Search Console.

### Option 2: Automated CD via GitHub Actions (`.github/workflows/deploy-vercel.yml`)
1. Run `npx vercel link` locally inside the project to get your `orgId` and `projectId` (in `.vercel/project.json`).
2. Create a Vercel API token at **Vercel Dashboard → Account Settings → Tokens**.
3. In your GitHub repository, go to **Settings → Secrets and variables → Actions** and add:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`
4. Every push to `main` will automatically run CI checks and deploy to Vercel production.

---

## References & 3D Model Credits

### Inspiration
- **Henry Heffernan — 3D Portfolio OS**: [henryheffernan.com](https://henryheffernan.com/) · [github.com/henryjeff/portfolio-website](https://github.com/henryjeff/portfolio-website)

### 3D Models & Assets (`public/models/*.glb`)
All models were converted and compressed to `.glb` (Draco + WebP) using `@gltf-transform/cli` and decoded at runtime with Three.js `DRACOLoader`:
- **Acer Nitro V15 Gaming Laptop** (`nitro-v15.glb`) — Sketchfab community 3D model
- **Razer Huntsman Mini Keyboard** (`razer-huntsman.glb`) — Sketchfab community 3D model
- **A4Tech Bloody V7 Gaming Mouse** (`a4tech-mouse.glb`) — Sketchfab community 3D model
- **Cyberpunk Desk / PC Tower Case** (`cyberpunk-desk.glb`) — Sketchfab community 3D model
- **Digital Alarm Clock** (`alarm-clock.glb`) — Sketchfab community 3D model
- **Christmas Tree & Stylized Decorations** (`christmas-tree.glb`, `christmas-decor.glb`) — Sketchfab community 3D models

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
