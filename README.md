# Ikkun - workspace (`IKKUN.OS`)

An interactive 3D developer desk setup and Windows-style virtual OS built with **Next.js 16**, **Three.js**, **CSS3DRenderer**, and **Tailwind CSS v4**, styled with **MiSide-inspired anime toon/cel shading**.

- **Live Demo**: [https://ikkun-workspace.vercel.app/](https://ikkun-workspace.vercel.app/)
- **Repository**: [`MinQuan-kun/Workspace`](https://github.com/MinQuan-kun/Workspace)
- **Author**: Nguyen Huu Minh Quan (**Ikkun**) — Full-Stack & Game Developer

---

## Features

- **3D Interactive Workspace (`/[locale]/3d`)**
  - **Anime Toon / Cel Shading**: Soft 4-step `MeshToonMaterial` shading across the room, furniture, and 3D models.
  - **Custom Desk Setup**: **VSP G2718Q1** main monitor, **Acer Nitro V15** laptop, **Razer Huntsman** mechanical keyboard, **A4Tech Bloody V7** mouse, dual stereo speakers, live real-time digital alarm clock, **Tecware Nexus M White** PC case (2/3 monitor height, smoked left glass), ergonomic **Office Chair** (`135°`), framed wall posters, and toggleable **Event: Noel** decorations.
  - **Interactive Window & Atmosphere**: Transparent 4-pane window with **horizontal drag/click pleated curtains**, toggleable **Wall Light**, and **UTC+7 Auto Time-of-Day** (`Day` / `Afternoon` / `Night`) with gradual color transitions, volumetric window sunbeams, and matching outer sky gradients.
  - **Hover Auto-Zoom & Room Controls**: Move the cursor onto the main monitor or laptop screen to zoom in smoothly; move off (or press `ESC`) to return to room view. Navigate with `WASD` / Arrow keys or mouse drag (`OrbitControls`).
- **Dual Windows-Style Virtual OS (`IKKUN.OS`)**
  - **Main Monitor**: `About Me` (2D Portfolio window), `Platformer 2D`, custom apps (e.g. `Goblin-revenge`), Windows 11-style Taskbar, Start Menu (`Restart` / `Shutdown`), and live `EN` / `VI` language switcher.
  - **Laptop (`NITRO V15`)**: Dedicated `Music Player` app supporting YouTube, Spotify, and direct audio links.
- **Dev Studio (`npm run dev` only)**
  - Live customization drawer for `Event: Noel`, **Screen Wallpapers** (`Main` / `Laptop`), **Wall Posters** (`Left` / `Right`), desktop app visibility & icons, and custom apps persisted to `src/data/workspace-config.json`.
- **Performance & SEO**
  - Draco + WebP compressed `.glb` models, `shadowMap.autoUpdate = false` on-demand shadow updates, capped `devicePixelRatio`, bilingual (`en` / `vi`) OpenGraph/Twitter preview metadata (`/images/preview/cozy-2027-{locale}.jpg`), `sitemap.xml`, `robots.txt`, and `manifest.webmanifest`.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **3D Engine**: Three.js (`WebGLRenderer`, `CSS3DRenderer`, `MeshToonMaterial`, `DRACOLoader`, `OrbitControls`)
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
| `NEXT_PUBLIC_SITE_URL` | Canonical base URL for `sitemap.xml`, `robots.txt`, and OpenGraph | `https://ikkun-workspace.vercel.app` |

---

## Deployment Guide (Vercel + GitHub Actions)

### Option 1: Deploy directly with Vercel (Recommended)
1. Push your code to GitHub (`MinQuan-kun/Workspace`).
2. Go to [vercel.com/new](https://vercel.com/new) and import the `Workspace` repository.
3. Keep the default **Next.js** framework preset (`npm run build`).
4. Add Environment Variable:
   - `NEXT_PUBLIC_SITE_URL` = `https://ikkun-workspace.vercel.app` (or your custom domain).
5. Click **Deploy**. After deployment, submit `https://ikkun-workspace.vercel.app/sitemap.xml` to Google Search Console.

### Option 2: Automated CD via GitHub Actions (`.github/workflows/deploy-vercel.yml`)
1. Run `npx vercel link` locally inside the project to get your `orgId` and `projectId` (in `.vercel/project.json`).
2. Create a Vercel API token at **Vercel Dashboard → Account Settings → Tokens**.
3. In your GitHub repository, go to **Settings → Secrets and variables → Actions** and add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

---

## References & 3D Model Credits

### Inspiration
- **Henry Heffernan — 3D Portfolio OS**: [henryheffernan.com](https://henryheffernan.com/) · [github.com/henryjeff/portfolio-website](https://github.com/henryjeff/portfolio-website)

### 3D Models & Assets (`public/models/*.glb`)
All models were converted and compressed to `.glb` (Draco + WebP) using `@gltf-transform/cli` and decoded at runtime with Three.js `DRACOLoader`:
- **Acer Nitro V15 Gaming Laptop** (`nitro-v15.glb`)
- **Razer Huntsman Mini Keyboard** (`razer-huntsman.glb`)
- **A4Tech Bloody V7 Gaming Mouse** (`a4tech-mouse.glb`)
- **Dual Stereo Speakers** (`speaker.glb`)
- **Ergonomic Office Chair** (`office-chair.glb`)
- **Digital Alarm Clock** (`alarm-clock.glb`)
- **Christmas Tree & Stylized Decorations** (`christmas-tree.glb`, `christmas-decor.glb`)

---

## Project Structure

```text
├── .github/workflows/       # CI (typecheck/lint/build) & Vercel CD workflows
├── messages/                # en.json & vi.json translations
├── public/
│   ├── draco/               # Three.js Draco WASM decoder
│   ├── images/              # Wallpapers, wall posters, preview, icons & decals
│   └── models/              # Draco + WebP compressed .glb 3D models
└── src/
    ├── app/
    │   ├── [locale]/3d/     # 3D workspace route
    │   ├── api/dev-config/  # Local Dev Studio config & image upload API
    │   ├── manifest.ts      # PWA manifest
    │   ├── robots.ts        # robots.txt generator
    │   └── sitemap.ts       # Multilingual sitemap.xml generator
    ├── components/three/    # WorkspaceScene, IkkunOS, DevStudioDrawer, Loading3DScreen, Audio
    ├── data/                # workspace-config.json, portfolio & game metadata
    ├── i18n/                # next-intl routing & request config
    └── lib/                 # Site URL helpers
```
