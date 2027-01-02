
<img width="390" height="130" alt="svgviewer-png-output (10)" src="https://github.com/user-attachments/assets/268a2d72-0596-4fde-bbd8-17717ac70a5f" />


# Asterisk 2 — Codename: Kinnow

A Nintendo Wii and Nintendo Switch inspired web operating system featuring **Liquid Glass** surfaces, tactile **3D buttons**, custom cursor animations, ambient music, account sync (Express server + IndexedDB), the **Asty** avatar creator, the **Asterisk-eShop**, **500 runnable app templates**, and a strictly isolated **`.ast` / `.amd` sandbox runner**.

---

## Highlights

- **Home Menu & Channel Management**
  - Paginated 4×2 channel grid with Liquid Glass top bar and bottom dock.
  - **Drag & drop** any app tile to reorder it, drop onto an open slot, or drag onto a page button (`1`, `2`, ...) to move it between pages.
  - **Global OS File Drag & Drop**: Drag and drop **`.aty`** avatar files and **`.ast`**, **`.amd + .html`**, or **`.html`** app files directly onto **Star OS** (Home Menu, **Asty Studio**, **Citrus Run**, or anywhere inside **Aster Studio**) to apply avatars or install apps onto your Home Menu immediately.
  - **Delete any app**—built-in Asterisk apps and installed `.ast` apps—from **Arrange** mode, the app preview modal, or **Channel Manager**.
  - Newly created accounts start clean with zero pre-installed apps so you can personalize your menu from scratch, pick from **Aster Studio** templates, browse **Asterisk-eShop**, or install the **Citrus Starter Pack** in one click.
  - Brand logo set in **Atkinson Hyperlegible Bold** with the rounded square white **2** badge.

- **Asty Studio (Avatar & Branding)**
  - Design your rounded-square **Asty** avatar with vertical-line eyes, expressive **Smile / Smirk** mouth controls (**Horizontal Adjust** and **Mouth Rotation** with automatic eye-collision clamping), and accessories including the **Asterisk symbol, Hat, Turban, Topi, Crown, Beanie, Headphones, Shades, and Sprout**.
  - Full **All Colors** editor (swatches, native color picker, and hex input) for body, backdrop, face, outline, and primary/secondary accessories.
  - Export and import avatars using the custom checksummed **`.aty`** format (`ASTERISK-ATY/1.0`, with legacy JSON import fallback) or drag & drop `.aty` files straight onto **Asty Studio**, **Citrus Run**, or the Home Menu.
  - Use your Asty directly inside **Citrus Run** and send it into any sandboxed **`.ast`** app.

- **Aster Studio, Aster App SDK (`AsterSDK v1.0.0`) & Sandboxed Runtime**
  - **500 unique runnable templates** across 5 families (`Asty Apps`, `Games`, `Utilities`, `Creative & Audio`, `Brand & Cards`).
  - Dedicated **Aster App SDK** tab in **Aster Studio** with interactive API reference cards, downloadable **`aster-sdk.d.ts`** TypeScript declarations, and a 1-click **Test SDK Starter** sandbox app.
  - Official **`window.AsterSDK` (`v1.0.0` · Codename: Star)** (with `window.AsteriskModules` alias for full compatibility) auto-injected into every sandboxed `.ast` app:
    - **`AsterSDK.app`**: App metadata (`getMetadata`, `onReady`) and OS toast notifications (`notify(message)`).
    - **`AsterSDK.asty`**: `Import Asty to Render` (`asty-render`) live avatar state & SVG/DOM mounter.
    - **`AsterSDK.memory`**: Host-persisted per-app key-value memory (`local-memory` — `get`, `set`, `remove`, `clear`, `onSync`) synced safely across sandboxed `allow-scripts` frames.
    - **`AsterSDK.audio`**: `Citrus Audio Synth` (`audio-synth` — `playPop`, `playChime`, `playWin`, `playTone`).
    - **`AsterSDK.canvas` & `AsterSDK.motion`**: `Canvas 2D Starter` (`canvas-2d`) and `Motion FX & Springs` (`motion-fx`).
    - **`AsterSDK.theme`**: `OS Theme Sync` (`theme-sync` + live `--aster-*` CSS variables).
  - Strictly isolated iframe execution (`sandbox="allow-scripts"`, `referrerPolicy="no-referrer"`, strict CSP meta tag blocking outbound network calls).
  - Staged boot loader, viewport switcher (`Full` / `Desktop 1024px` / `Handheld 420px`), fullscreen toggle, **Send Asty** bridge, and **`.amd` Metadata & Security Inspector**.
  - Seamless **Custom Cursor** tracking inside opened `.ast` apps via a strictly source-validated `postMessage` pointer bridge (native cursor hidden inside the frame when custom cursor is active, without weakening sandbox isolation).

- **File Manager & OS Photo Storage**
  - **Bottom Dock Quick Launch**: New **File Manager** button (`FolderOpen`) right in the bottom Liquid Glass quick dock.
  - **App Photo Storage**: Automatically persists photos snapped in **Asty Photo Booth** (single shots & downloadable Photo Roll contact sheets), artwork exported from **Citrus Sketch**, 512px avatars from **Asty Studio**, and sandboxed **Aster App** exports (`AsterSDK.app.savePhoto`).
  - **Local Persistence & Privacy**: Files stored locally per user account in **IndexedDB** (`asterisk2-citrus-db` v2 `files` store) with automatic quota computation.
  - **Filter, Search & Sort**: Filter by source app (**All Files**, **Asty Photo Booth**, **Citrus Sketch**, **Asty Studio**, **Aster Apps**, **Uploads**), real-time name/app search, and sort options (**Newest**, **Oldest**, **Name A–Z**).
  - **Lightbox Preview & Actions**: Fullscreen preview dialog with inline filename renaming, one-click **PNG Download**, and deletion.

- **Asterisk-eShop & Built-in Apps**
  - **Asterisk-eShop**: Browse and buy games, apps, and utilities with Citrus Coins earned from **Citrus Run**.
  - **Game Packager** (System Utility): Complete visual game creator and `.ast` archive builder with Blockly Scratch-style blocks, Rete.js node workflow editor, Quick Blocks builder, 9 offline game templates, and 1-click **Install to Star OS** and **Test in Sandbox**.
  - **File Manager**, **Asty Photo Booth**, **Music Lounge**, **Citrus Sketch**, **Notes**, **Calculator**, **Clock & Timer**, **Themes & Sound**, **Profile Branding Card**, and **Channel Manager**.

- **Themes, Sound & Custom Cursor**
  - Citrus-inspired palettes built around **Orange, Black, Lemon, and Mosambi** (plus dark mode support).
  - Synthesized Web Audio sound effects and ambient background music tracks with independent toggles and volume sliders.
  - Built-in **Web Audio MIDI Player** (`midiPlayer.ts`) with electric piano, fingered bass, lead synth, music box, marimba, and drum synthesis playing 4 *Mahigo MyLife* MIDI soundtracks in seamless loops:
    - **Artisan Chic** (`122 BPM` · Artisan Runway)
    - **Market** (`106 BPM` · Market)
    - **Inside of Community Bakery** (`108 BPM` · Bakery Waltz)
    - **Mahigo MyLife Plaza** (`112 BPM` · Plaza)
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
│   ├── audio/
│   │   ├── midiPlayer.ts       # Pure TypeScript SMF MIDI parser & lookahead Web Audio synth
│   │   ├── midiPlayer.test.ts  # Unit tests verifying all uploaded MIDI tracks
│   │   └── soundEngine.ts      # Synthesized SFX and background music player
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
│       ├── asterModules.ts     # Aster App SDK (window.AsterSDK v1.0.0), docs, .d.ts & cursor bridge
│       ├── astyFormat.ts       # .aty serialization, checksum validation & mouth collision math
│       ├── fileDrop.ts         # Unified external file drop parser (.aty, .ast, .amd + .html, .json)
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

# Run unit tests for MIDI tracks, .ast/.amd, .aty, file drop, and Citrus Run physics
npx --yes tsx --test src/audio/midiPlayer.test.ts src/utils/asterFormat.test.ts src/utils/astyFormat.test.ts src/utils/fileDrop.test.ts src/game/citrusRunRules.test.ts

# Build for production
npm run build

# Start production server
npm start
```
<img width="100" height="100" alt="mahir-512 (1)" src="https://github.com/user-attachments/assets/5c2945c2-e33b-4f83-b240-062a8b585491" />

<img width="100" height="100" alt="citrus-sketch (2)" src="https://github.com/user-attachments/assets/b407bd95-3b73-46cd-aad6-6583e4ca1a19" />

<img width="100" height="100" alt="asty-photo-roll (1)" src="https://github.com/user-attachments/assets/13fde496-00c8-457c-ac9e-7883501267f8" />




