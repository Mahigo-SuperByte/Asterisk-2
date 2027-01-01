# Asterisk 2 — Codename: Citrus

A Nintendo Wii and Nintendo Switch inspired web operating system featuring **Liquid Glass** surfaces, tactile **3D buttons**, custom cursor animations, ambient music, account sync (Express server + IndexedDB), the **Asty** avatar creator, the **Asterisk-eShop**, **500 runnable app templates**, and a strictly isolated **`.ast` / `.amd` sandbox runner**.

---

## Highlights

- **Home Menu & Channel Management**
  - Paginated 4×2 channel grid with Liquid Glass top bar and bottom dock.
  - **Drag & drop** any app tile to reorder it, drop onto an open slot, or drag onto a page button (`1`, `2`, ...) to move it between pages.
  - **Delete any app**—built-in Asterisk apps and installed `.ast` apps—from **Arrange** mode, the app preview modal, or **Channel Manager**.
  - Newly created accounts start clean with zero pre-installed apps so you can personalize your menu from scratch, pick from **Aster Studio** templates, browse **Asterisk-eShop**, or install the **Citrus Starter Pack** in one click.
  - Brand logo set in **Atkinson Hyperlegible Bold** with the rounded square white **2** badge.

- **Asty Studio (Avatar & Branding)**
  - Design your rounded-square **Asty** avatar with vertical-line eyes, expressive **Smile / Smirk** mouth controls (**Horizontal Adjust** and **Mouth Rotation** with automatic eye-collision clamping), and accessories including the **Asterisk symbol, Hat, Turban, Topi, Crown, Beanie, Headphones, Shades, and Sprout**.
  - Full **All Colors** editor (swatches, native color picker, and hex input) for body, backdrop, face, outline, and primary/secondary accessories.
  - Export and import avatars using the custom checksummed **`.aty`** format (`ASTERISK-ATY/1.0`, with legacy JSON import fallback).
  - Use your Asty directly inside **Citrus Run** and send it into any sandboxed **`.ast`** app.

- **Aster Studio & Sandboxed `.ast` / `.amd` Runtime**
  - **500 unique runnable templates** across 5 families (`Asty Apps`, `Games`, `Utilities`, `Creative & Audio`, `Brand & Cards`).
  - Built-in **Aster Modules SDK** injected cleanly into the sandbox:
    - `Import Asty to Render` (`asty-render`)
    - `Citrus Audio Synth` (`audio-synth`)
    - `Safe App Memory` (`local-memory`)
    - `Canvas 2D Starter` (`canvas-2d`)
    - `Motion FX & Springs` (`motion-fx`)
    - `OS Theme Sync` (`theme-sync`)
  - Strictly isolated iframe execution (`sandbox="allow-scripts"`, `referrerPolicy="no-referrer"`, strict CSP meta tag blocking outbound network calls).
  - Staged boot loader, viewport switcher (`Full` / `Desktop 1024px` / `Handheld 420px`), fullscreen toggle, **Send Asty** bridge, and **`.amd` Metadata & Security Inspector**.
  - Seamless **Custom Cursor** tracking inside opened `.ast` apps via a strictly source-validated `postMessage` pointer bridge (native cursor hidden inside the frame when custom cursor is active, without weakening sandbox isolation).

- **Asterisk-eShop & Built-in Apps**
  - **Asterisk-eShop**: Browse and buy games, apps, and utilities with Citrus Coins earned from **Citrus Run**.
  - **Citrus Run**: Fast platformer game starring your custom Asty avatar.
  - **Music Lounge**, **Citrus Sketch**, **Notes**, **Calculator**, **Clock & Timer**, **Themes & Sound**, **Profile Branding Card**, and **Channel Manager**.

- **Themes, Sound & Custom Cursor**
  - Citrus-inspired palettes built around **Orange, Black, Lemon, and Mosambi** (plus dark mode support).
  - Synthesized Web Audio sound effects and ambient background music tracks with independent toggles and volume sliders.
  - Animated custom cursor styles (`Wii Pointer`, `Citrus Reticle`, `Asterisk Orbit`) with adjustable scale that hide the system cursor on pointer devices.

---

## Custom File Formats

| Format | Header | Purpose |
| --- | --- | --- |
| `.ast` | `ASTER-AST/1.0` | Installable, importable, downloadable app archive containing `.amd` metadata, `.html` payload, and integrity checksum. |
| `.amd` | AsterMetadata | Structured metadata (ID, title, author, version, category, accent color, and requested Aster modules). |
| `.aty` | `ASTERISK-ATY/1.0` | Exportable/importable Asty avatar file storing geometry, mouth offset/rotation, colors, accessories, and checksum. |

---

## Project Structure

```text
├── index.html                  # App entry & fonts (Atkinson Hyperlegible Bold, DM Sans, Outfit, JetBrains Mono)
├── server.ts                   # Express backend serving API routes, account persistence & Vite middleware
├── src/
│   ├── App.tsx                 # Main OS shell, Home Menu, drag-and-drop, delete flow, and app routing
│   ├── index.css               # Tailwind CSS v4, Liquid Glass, 3D button styles, animations
│   ├── audio/soundEngine.ts    # Synthesized SFX and background music player
│   ├── components/
│   │   ├── AsteriskLogo.tsx    # Reusable Asterisk [2] logo (Atkinson Hyperlegible Bold)
│   │   ├── AsterStudio.tsx     # 500-template browser, Module Builder, .ast importer, installed manager
│   │   ├── AstyAvatar.tsx      # Rounded-square Asty SVG & canvas renderer with eye-collision clamping
│   │   ├── AstyStudio.tsx      # Full Asty customization studio + .aty import/export
│   │   ├── AuthScreen.tsx      # Sign-in, registration, and local guest portal
│   │   ├── BuiltInApps.tsx     # Notes, Sketch, Music, Calc, Clock, Profile, Channel Manager
│   │   ├── CitrusRunGame.tsx   # Playable game starring the user's Asty
│   │   ├── CustomCursor.tsx    # Animated cursor with sandboxed iframe pointer bridge listener
│   │   ├── EshopView.tsx       # Asterisk-eShop storefront
│   │   ├── SandboxedAsterApp.tsx # Isolated .ast runner, viewport controls, .amd inspector
│   │   └── ThemesSoundView.tsx # Theme, audio, and cursor preferences
│   ├── data/
│   │   ├── asterTemplates.ts   # 500 generated runnable Aster templates
│   │   └── defaults.ts         # Themes, starter channels, default Asty & preferences
│   ├── game/
│   │   └── citrusRunRules.ts   # Pure game physics & collision rules
│   ├── types/os.ts             # Shared TypeScript interfaces
│   └── utils/
│       ├── api.ts              # Server API client
│       ├── asterFormat.ts      # .ast / .amd serialization, parsing, CSP builder, security inspector
│       ├── asterModules.ts     # Aster Modules SDK & sandboxed runtime/cursor bridge
│       ├── astyFormat.ts       # .aty serialization, checksum validation & mouth collision math
│       └── indexedDb.ts        # Offline persistence for accounts & installed .ast archives
```

---

## Development & Testing

```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite on port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Run unit tests for .ast/.amd, .aty, and Citrus Run physics
npx --yes tsx --test src/utils/asterFormat.test.ts src/utils/astyFormat.test.ts src/game/citrusRunRules.test.ts

# Build for production
npm run build

# Start production server
npm start
```
