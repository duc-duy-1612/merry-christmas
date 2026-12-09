# Implementation Plan — Merry Christmas 3D ASCII Interactive Experience

## 1. Technology Stack (Lean, High-Fidelity, Zero Bloat)
- **Framework & Build:** React 19 + TypeScript (`strict: true`) + Vite 6
- **3D ASCII & Dot-Matrix Rendering:** Custom High-DPI HTML5 Canvas 2D **3D Point-Cloud → Pre-baked ASCII Glyph & Luminous Dot Atlas Engine** with subtle bloom compositing.
  - *Why Canvas 2D Glyph/Dot Atlas instead of heavy WebGL polygons:* All 4 reference videos render projected 3D point clouds directly onto a crisp ASCII character + luminous dot matrix (`santa.py` `Renderer`, `ascii_christmas_hcmc.py`, `merry.py`). A dedicated TypeScript engine with pre-baked glyph/dot sprites delivers razor-sharp ASCII typography at `DPR <= 2`, effortless 60fps with 5,000–9,000 live 3D points, ~20KB engine footprint (zero heavy 3D vendor bloat), and 100% deterministic math testable with Vitest.
- **Fonts (100% Local via `@fontsource`):**
  - `@fontsource/cormorant-garamond` (display serif matching `cầu tuyết.mp4` with crisp Vietnamese diacritics)
  - `@fontsource/be-vietnam-pro` (clean Vietnamese UI & romantic letter prose)
  - `@fontsource/jetbrains-mono` (crisp ASCII glyph atlas & `M E R R Y   C H R I S T M A S   2 0 2 6`)
- **Audio:** Zero-dependency **Web Audio API** Celesta / Music-Box Holiday Synthesizer (chimes synced to magic circle, star ignition, gift hover/open, snow globe shake, firework bursts, and optional gentle music-box loop).
- **Testing & QA:** Vitest (unit tests for math, choreography, point generators, URL personalization) + TypeScript strict check + Production build + Real Chrome browser visual inspection at desktop & mobile viewports.

---

## 2. Project Architecture

```text
merry christmas/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── docs/
│   ├── VIDEO_REVERSE_ENGINEERING_SPEC.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── VISUAL_FIDELITY_REPORT.md
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── global.css                  # Design tokens, celestial glass letter, responsive & a11y
    ├── types/
    │   └── experience.ts               # Scene IDs, Gift themes, Crush letters, URL personalization
    ├── engine/
    │   ├── math.ts                     # span(), smoothstep(), 3D rotation/projection, catenary, tree_radius(), snowfall()
    │   ├── asciiAtlas.ts               # Pre-baked ASCII glyph & circular glowing dot sprite cache
    │   ├── renderer.ts                 # High-DPI Canvas 2D z-sorted 3D point-cloud ASCII renderer + soft bloom
    │   ├── audio.ts                    # Web Audio celesta/music-box holiday chimes & firework pops
    │   └── scenes/
    │       ├── skyHelpers.ts           # Shared starfield, craters moon, indigo hills, ASCII fireworks
    │       ├── santaScene.ts           # Act 1: Santa sleigh, 2 galloping reindeer, reins, stardust, arrival
    │       ├── treeScene.ts            # Act 2: Unified Magic+Classic Tree, spiral build, baubles, orbiting reindeer, Santa gift drop, 4 interactive gifts
    │       └── globeScene.ts           # Act 3 & 4 bg: HCMC Landmark 81 Snow Globe, 5-tier tree, spherical snowfall, drag orbit, shake & live fireworks
    ├── components/
    │   ├── ExperienceCanvas.tsx        # Full-screen canvas host, DPR resize, pointer/drag/hit-test, document.hidden pause
    │   ├── GiftOverlay.tsx             # Subtle accessible hit buttons & whisper prompt for the 4 gifts in Act 2
    │   ├── GlobeOverlay.tsx            # "Christmas in Ho Chi Minh City", LANDMARK 81 badge, MERRY CHRISTMAS 2026, Shake & "Mở lá thư" cue
    │   ├── LetterModal.tsx             # Act 4: Celestial dark frosted-glass romantic letter over live snow globe + fireworks
    │   └── CinematicControls.tsx       # Whisper-quiet audio toggle, 4-act chapter dots, aria-live region
    └── __tests__/
        └── mathAndScenes.test.ts       # Unit tests for extracted clip formulas, choreography & personalization
```

---

## 3. Verification & Visual Fidelity Plan
1. **Unit tests (`npm test`):** Verify `span`, `treeRadius`, `snowfall` spherical ceiling bounds, gift personalization parser, and scene point-cloud generators produce valid finite coordinates without NaN.
2. **Typecheck & Build (`npm run typecheck && npm run build`):** 0 TS errors, 0 warnings, verify `dist/` excludes all 4 `.mp4` files.
3. **Browser Visual QA (Phase 6):** Launch Vite dev/preview server and inspect in Chrome across:
   - Desktop `1280×800` & Vertical Reference `430×764` / `390×844` (matching the 9:16 clips) + Narrow Mobile `320×568`
   - Capture screenshots of **Act 1 (Santa Sky)**, **Act 2 (Unified Tree + 4 Gifts)**, **Act 3 (Snow Globe Landmark 81)**, and **Act 4 (Romantic Letter over Live Snow Globe + Fireworks)**
   - Compare side-by-side against reference clips, fix any visual/timing/alignment discrepancies, re-verify 0 console errors & 0 horizontal overflow, and write `docs/VISUAL_FIDELITY_REPORT.md` + `README.md`.
