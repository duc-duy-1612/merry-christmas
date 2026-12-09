# Visual Fidelity Report — Merry Christmas 3D ASCII Interactive Experience

## 1. Source Video Validation Record (Immutable)

| File | Resolution | Duration | Size | Status |
|---|---:|---:|---:|---|
| `santa claus.mp4` | `720×1280` | `20.13s` | `4,124,190 B` | Unchanged, excluded from `dist/` |
| `christmas tree.mp4` | `720×1280` | `12.33s` | `2,032,075 B` | Unchanged, excluded from `dist/` |
| `christmas tree 2.mp4` | `720×1280` | `14.37s` | `3,436,515 B` | Unchanged, excluded from `dist/` |
| `cầu tuyết.mp4` | `720×1280` | `12.12s` | `2,905,098 B` | Unchanged, excluded from `dist/` |

---

## 2. Implemented Experience Structure & Choreography

| Act | Source Reference | Key Reconstructed Visual & Motion Elements |
|---|---|---|
| **Act 1 — Đêm trăng (`sky`)** | `santa claus.mp4` | Cratered ASCII full moon draw-in; starry night; layered scrolling indigo snowy hills; Santa waving in crimson sleigh with curled gold runners; 2 galloping reindeer (Rudolph's glowing red nose) with traveling-wave phase offset & catenary gold reins; historical golden stardust trail; welcome fireworks; smooth sweep down to the Tree Plaza. |
| **Act 2 — Cây thông (`tree`)** | `christmas tree.mp4` + `christmas tree 2.mp4` + `santa claus.mp4` gift drop | Expanding golden runic magic circle + frosty inner snow disc; ascending luminous spiral halo extruding 5-tier emerald 3D ASCII pine; radiating 5-point golden apex star; bold red spiral garland; 24 shaded 3D spherical baubles; prismatic fairy lights; orbiting holographic cyan reindeer; Santa overhead sweep dropping **4 tumbling 3D gift boxes** (Crimson, Sapphire, Amethyst, Emerald) with gold bows; hover levitation/tooltip + click sparkle burst. |
| **Act 3 — Cầu tuyết (`globe`)** | `cầu tuyết.mp4` | Deep midnight-navy radial sky; `"Christmas in Ho Chi Minh City"` serif title + `MERRY CHRISTMAS 2026`; staggered reveal (`glass → Landmark 81 → 5-tier tree → lights`) using exact `span()`, `treeRadius()`, and spherical `snowfallPosition()` formulas from `ascii_christmas_hcmc.py`; translucent Fresnel glass dome; tiered warm-gold pedestal + `LANDMARK 81` plaque; 360° drag orbit + snowstorm shake + glowing envelope button *"Mở lá thư gửi em"*. |
| **Act 4 — Lá thư (`letter`)** | `cầu tuyết.mp4` (live bg) + `santa claus.mp4` (ASCII fireworks) | Live 3D ASCII Snow Globe continues rotating & snowing behind while theme-colored ASCII fireworks burst in the night sky; dark celestial frosted-glass & champagne-gold romantic letter unfolds cleanly over the foreground with 4 unique Vietnamese crush letters (1 per gift box) and `?to=...&from=...` personalization. |

---

## 3. Browser Visual QA & Round 1 → Round 2 Corrections

Automated real-Chrome headless CDP QA was executed against the live Vite app across Desktop (`1280×800`), Portrait Mobile (`390×844`), and Narrow Mobile (`320×568`).

### Critical Mismatches Found in Round 1 & Fixed Before Round 2

| # | Defect Observed in Round 1 Screenshots | Root Cause | Fix Applied & Verified in Round 2 |
|:-:|:---|:---|:---|
| 1 | **Additive bloom white-out** washed out emerald pine, crimson sleigh, 4 gift colors, and snow globe tree into near-white. | Glow buffer used `globalCompositeOperation = 'lighter'` on all points (`glow > 0.05`), saturating dense clusters to `RGB(255,255,255)`. | Restricted halo buffer to true light emitters (`glow >= 0.45`), switched offscreen pass to `source-over` + gentle `screen` composite. Round 2 shows crisp crimson sleigh, lush emerald pine, distinct red/blue/purple/green gifts, and royal-blue Landmark 81. |
| 2 | **Left-handed camera mirroring** caused Santa to fly right-to-left (overlapping the Moon) and mirrored Landmark 81 to the right instead of left. | `buildCameraBasis()` computed `right = cross(fwd, worldUp)` instead of right-handed `cross(worldUp, fwd)`. | Corrected `right = (+fwd.z, 0, -fwd.x)` and `up = cross(fwd, right)`. Round 2 confirms Santa flies left-to-right clear of the Moon, and Landmark 81 sits on the left beside the tree on the right — exact match to `santa claus.mp4` & `cầu tuyết.mp4`. |
| 3 | **Off-center caption & gift prompt** shifted half a viewport right (clipped on mobile). | `.sky-caption` and `.tree-prompt` combined `transform: translateX(-50%)` with `@keyframes fadeRise` overwriting `transform`. | Replaced with `left: 0; right: 0; margin-inline: auto;` so `fadeRise` never fights horizontal centering. Round 2 confirms dead-center alignment across desktop & mobile. |
| 4 | **Act 2 & Act 3 camera overlap** with bottom controls / subtitle. | Camera vertical offset placed pedestal/gifts too low on desktop. | Tuned `camDist` and `centerOffsetY` in `treeScene.ts` and `globeScene.ts`. Round 2 shows clear separation between 3D artwork and UI controls. |
| 5 | **Subtitle `2 0 2 6` wrapped awkwardly** onto two lines on 390px mobile. | Hard non-breaking spaces + fixed letter-spacing exceeded 390px width. | Switched to clean text with `white-space: nowrap` and fluid `clamp()` font/tracking. Round 2 renders cleanly on a single line. |
| 6 | **Letter modal vertical scrollbar** clipped bottom action buttons on desktop & mobile. | Vertical padding/margins exceeded `100dvh - 132px` by ~30px. | Refined `.letter-card` typography scale & vertical spacing + subtle custom dark-gold scrollbar fallback for tiny viewports. Round 2 shows the entire letter + both buttons with zero scrollbar at `1280×800` and `390×844`. |
| 7 | **`HTTP 404 /favicon.ico`** in network log. | No favicon declared in `index.html`. | Added inline SVG golden-star data-URI favicon. Round 2 confirmed **0 failed network requests**. |

---

## 4. Final Verification Matrix (Round 2)

| Check | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** — 0 TypeScript errors |
| `npm test` (`vitest run`) | **PASS** — 9/9 unit tests green |
| `npm run build` (`vite build`) | **PASS** — exit 0, 0 chunk warnings, 0 `.mp4` files in `dist/` |
| Desktop `1280×800` (Acts 1, 2, 3, 4) | **PASS** — 0 overflow (`1280/1280`), all 4 acts inspected visually |
| Mobile `390×844` (Acts 2, 3, 4) | **PASS** — 0 overflow (`390/390`), crisp typography & spacing |
| Narrow Mobile `320×568` (Acts 3, 4) | **PASS** — 0 overflow (`320/320`) |
| Console errors & uncaught page errors | **0 console errors, 0 page errors** |
| Failed network requests | **0 failed requests** |
| Gift theme switching (`crimson` → `sapphire`) | **PASS** — dynamically updates accent, fireworks palette, and letter content |

---

## 5. Known Technical Assumptions & Limitations
- **Audio synthesis:** Uses zero-dependency Web Audio API synthesized celesta/music-box chimes instead of bundling copyrighted commercial recordings (*Last Christmas*). Audio starts muted by browser autoplay policy and toggles cleanly via the top-right sound button.
- **Creative synthesis:** Per user specification, `christmas tree.mp4` and `christmas tree 2.mp4` are fused into a single unified hero tree, connected to Santa's gift drop from `santa claus.mp4`, leading into `cầu tuyết.mp4` and the dark celestial glass crush letter over live snow globe & fireworks (full-screen cinematic UI without developer code/telemetry HUD).
