# Video Reverse-Engineering Specification — Merry Christmas 3D ASCII Experience

## 1. Phase 0 — Workspace & Source Video Validation Record

| Asset File | Exact Path | Resolution | Aspect | Duration | File Size | Codec | Integrity |
|---|---|---:|---:|---:|---:|---|---|
| `santa claus.mp4` | `d:\IT for you\merry christmas\santa claus.mp4` | `720×1280` | 9:16 | `20.13s` | `4,124,190 B` (`3.93 MB`) | `avc1` / `mp4a` | Immutable reference |
| `christmas tree.mp4` | `d:\IT for you\merry christmas\christmas tree.mp4` | `720×1280` | 9:16 | `12.33s` | `2,032,075 B` (`1.94 MB`) | `avc1` / `mp4a` | Immutable reference |
| `christmas tree 2.mp4` | `d:\IT for you\merry christmas\christmas tree 2.mp4` | `720×1280` | 9:16 | `14.37s` | `3,436,515 B` (`3.28 MB`) | `avc1` / `mp4a` | Immutable reference |
| `cầu tuyết.mp4` | `d:\IT for you\merry christmas\cầu tuyết.mp4` | `720×1280` | 9:16 | `12.12s` | `2,905,098 B` (`2.77 MB`) | `avc1` / `mp4a` | Immutable reference |

- **Initial workspace state:** Clean workspace containing only `.agents/` and the 4 `.mp4` reference clips.
- **Runtime environment:** Node.js `v24.13.0`, npm `11.6.2`, Python `3.13`, Windows 11.
- **Preservation rule:** All 4 `.mp4` files remain untouched in the workspace root and are strictly excluded from Vite `public/` and `dist/`.

---

## 2. Forensic Deconstruction of Each Reference Clip

### 2.1 `santa claus.mp4` (Opening Sky Flight, Gift Drop, Fireworks & Greeting)
- **Visual identity:** Deep midnight sky (`#040711`) with twinkling star dots; large full Moon with warm ivory glow and shaded craters; layered scrolling indigo/slate snowy hills (`hill_top(x)`) along the bottom horizon; bright crimson-red sleigh with curled gold scroll runners; waving Santa (`wave(t)`) in red suit with white fur & beard; 2 galloping brown/white reindeer with antlers, red collars, glowing red nose (Rudolph), and curving catenary gold reins (`p - sag * u * (1 - u)`).
- **Observable timeline:**
  - `00:00–00:01`: Moon ring draws & lights up with craters; starry sky & layered hills appear.
  - `00:01–00:03`: Sleigh and Santa progressively draw in mid-air.
  - `00:03–00:04`: Reindeer team and curving gold reins materialize ahead of the sleigh.
  - `00:05–00:10`: Sinusoidal traveling-wave flight (`PH = TAU * t / BOB_PERIOD - (2 + i) * 0.6`), golden stardust trail emitted at historical sleigh coordinates (`pose_when_born(k)`), Santa waves and drops tumbling wrapped gifts falling to hill height.
  - `00:11–00:14`: Multi-color ASCII fireworks shells rise from behind hills with slight sinusoidal wobble and burst into radial sparks (emerald, crimson, gold, cyan, magenta).
  - `00:14–00:19`: Spaced holiday typography `M E R R Y   C H R I S T M A S   2 0 2 6` reveals character-by-character while sleigh pitches up and exits (`away = [2.6*u^2, 2.4*u^2, 0]`) leaving a sparkling golden dust arc.
- **Extracted renderer insight:** Hybrid ASCII glyph atlas (`32..127`) + circular luminous dot atlas (`DOT_MAX = 0.56`) at ~3,300–6,000 projected points per frame.

### 2.2 `christmas tree.mp4` (Enchanted Magic-Circle Tree, Spiral Build & Holographic Reindeer)
- **Visual identity:** Pitch-black starry night (`#05060b`); intricate multi-ring champagne-gold runic/clockwork mandala floor; tiered emerald/lime 3D ASCII pine tree; radiating golden star apex; vibrant rainbow/prismatic fairy lights (magenta, cyan, gold, rose, violet); 3D ASCII gift boxes around the base; translucent glowing white/cyan holographic 3D reindeer orbiting the tree.
- **Observable timeline:**
  - `00:00`: Glowing central ASCII disc on dark starfield.
  - `00:01`: Golden concentric runic mandala expands radially; brown ASCII trunk rises; luminous spiral ribbon coils upward.
  - `00:02–00:04`: Bright glowing spiral halo ring climbs upward, extruding lush tiered pine branches layer by layer.
  - `00:05–00:06`: Golden star ignites at tree apex with radiating sparkle rays (synced to celesta ding).
  - `00:07–00:08`: Prismatic shimmering ribbon lights sweep around foliage tiers.
  - `00:09–00:10`: Gift boxes appear around the golden base circle.
  - `00:11`: Luminous holographic 3D ASCII reindeer orbits gracefully around the tree.

### 2.3 `christmas tree 2.mp4` (Classic Rotating 3D Pine, Snowy Base, Red Garland, 3D Baubles & 4 Gifts)
- **Visual identity:** Classic rich Christmas palette on pitch-black snowy night sky — full dense emerald conical tree rotating continuously 360°, frosty white-ice circular snow base disc, bright 5-point gold star, bold crimson spiral garland wrapping from apex to base, glossy shaded 3D spherical baubles (crimson, gold, sky-blue, coral-pink, amber, turquoise), and 4 distinct colored 3D gift boxes (Red, Blue, Purple, Green) with golden cross ribbons and spherical bows (`box_faces` + `sphere` from `merry.py`).
- **Observable timeline:**
  - `00:01–00:02`: Pine core expands outward into a full rotating 3D cone.
  - `00:03`: Frosty white-blue circular snow disc unfurls under the tree.
  - `00:04`: Gold apex star illuminates; first gift box (Sapphire Blue) pops in.
  - `00:05`: Red spiral garland wraps around tree; Red gift box pops in.
  - `00:06–00:07`: Purple & Emerald gift boxes complete the ring around the base.
  - `00:08–00:13`: Glossy 3D spherical baubles progressively populate the branches with twinkling white/gold lights during smooth 360° rotation.

### 2.4 `cầu tuyết.mp4` (3D ASCII Snow Globe — Christmas in Ho Chi Minh City / Landmark 81)
- **Visual identity:** Deep midnight-navy gradient (`#060b1a → #0d1630`); elegant ivory serif display title `"Christmas in Ho Chi Minh City"`; translucent spherical ASCII glass dome with luminous Fresnel rim; warm gold/wooden tiered pedestal with crisp glowing nameplate **`LANDMARK 81`**; inside the dome stands the bundled-tube **Landmark 81** skyscraper (icy blue/cyan/white glowing windows & spire) beside a **5-tier pine tree** with warm gold/red/white lights, surrounded by swirling 3D spherical snowfall.
- **Exact mathematical formulas extracted directly from `ascii_christmas_hcmc.py`:**
  - `tree_radius(height)`:
    `tiers = (5 * height) % 1`, `profile = 0.62 + 0.38 * (1 - tiers)^2`, `return 1.04 * (1 - height)^0.76 * profile`
  - `snowfall(seeds, t)`:
    `radius = 3.26 * sqrt(a)`, `angle = TAU * b + 0.43 * t + 0.36 * sin(t)`, `ceiling = 1.61 + sqrt(3.34^2 - radius^2)`, `fall = (c + t * (0.14 + 0.20 * d)) % 1`, `y = ceiling - fall * (ceiling + 0.22)`
  - `scene(t)` staggered timeline & camera orbit:
    `glass = span(t, 0.13, 0.86)`, `tower = span(t, 0.33, 2.57)`, `tree = span(t, 1.18, 3.29)`, `lights = span(t, 2.31, 4.12)`, `turn = -0.44 + 0.96 * span(t, 0.73, 11.92)`, `eye = [13*sin(turn), 4.3, -13*cos(turn)]`.

---

## 3. Unified Cinematic Storyboard (User-Approved Direction)

Pure full-screen cinematic gift experience dedicated to the user's crush (no developer telemetry HUD, no code panel), combining all 4 clips into a seamless 4-act interactive journey:

| Act / Stage | Visual Reference Source | Choreography & Duration | User Interaction |
|---|---|---|---|
| **Act 1 — Midnight Arrival** (`sky`) | `santa claus.mp4` | `0–8.5s` auto-choreographed arrival: full moon with craters, starry sky, scrolling indigo snowy hills, Santa & 2 galloping reindeer fly in with golden stardust trail, sweep gracefully downward toward the glowing horizon & transition seamlessly into the Tree Plaza. | Pure cinematic watch + optional subtle skip/next chapter pill or click anywhere to enable audio chimes. |
| **Act 2 — The Enchanted Tree & Gift Drop** (`tree`) | `christmas tree.mp4` + `christmas tree 2.mp4` + `santa claus.mp4` gift drop | `0–6.5s` build sequence: Golden runic magic circle + inner snowy disc expand → luminous spiral halo extrudes the lush 3D tiered ASCII pine → golden star ignites → red spiral garland + glossy 3D baubles + prismatic fairy lights illuminate → holographic luminous reindeer orbits the tree → **Santa sweeps across the upper sky dropping the 4 tumbling 3D gift boxes** onto the magic circle around the base! | Drag/pointer parallax to orbit the tree; hover/focus any of the **4 distinct 3D gift boxes** (Crimson Love, Sapphire Peace, Amethyst Joy, Emerald Wish) for golden highlight + celesta chime + soft label; **click/Enter a gift box** to trigger sparkle burst & dive into the Snow Globe! |
| **Act 3 — Snow Globe: Christmas in Ho Chi Minh City** (`globe`) | `cầu tuyết.mp4` | `0–4.2s` staggered assembly (`glass → Landmark 81 → 5-tier tree → lights & snowfall`) + gentle camera orbit; crisp ivory serif headline `"Christmas in Ho Chi Minh City"`, nameplate **`LANDMARK 81`**, airy short greeting `MERRY CHRISTMAS 2026` accented by the chosen gift's color palette. | Drag to orbit 360° around the globe; click/tap globe or press *"Lắc cầu tuyết"* to trigger a swirling snowstorm gust; click the glowing golden envelope button below the `LANDMARK 81` pedestal (*"Mở lá thư gửi em"*) to open Act 4. |
| **Act 4 — The Romantic Letter Over Live Snow Globe & Fireworks** (`letter`) | `cầu tuyết.mp4` (live background) + `santa claus.mp4` (ASCII fireworks finale) | **Hybrid Two-Beat Reveal:** The live 3D ASCII Snow Globe continues softly rotating & snowing in the background while multi-color ASCII fireworks burst across the night sky in the chosen gift's theme palette; in the foreground, a dark celestial frosted-glass & champagne-gold letter unfolds with staggered heartfelt Vietnamese prose tailored to the chosen gift (*Thương gửi / Bình an / Hạnh phúc / Điều ước 2026*) and recipient name (`?to=...&from=...`, clean romantic default). | Read letter, replay letter reveal, close letter to admire the snow globe again, or return to the Tree to pick another of the 4 gifts (seeing a different romantic message & fireworks palette!). |

---

## 4. Design System Specification

### 4.1 Color Palette (Directly Derived from the 4 Clips)
- **Void / Deep Night Sky:** `#040711` (radial zenith `#0b132b` → `#040711`)
- **Snow Globe Midnight Navy:** `#060b1a` → `#0e1a36`
- **Champagne Gold (Magic Circle, Star, Trim, Letter Border):** `#f5d380` / `#e8b84b` / `#ffd97d`
- **Emerald Pine Foliage:** `#134e2a`, `#1f8a4c`, `#38c172`, `#7ef2a6`
- **Crimson Sleigh / Garland / Love Gift:** `#e63946`, `#ff5c6c`
- **Sapphire Landmark 81 / Peace Gift:** `#3b82f6`, `#60a5fa`, `#93e2ff`
- **Amethyst Joy Gift / Prismatic Accent:** `#a855f7`, `#e879f9`
- **Ivory Headline / Moon / Snow:** `#f8f4e8`, `#e6f1ff`
- **Celestial Glass Letter Surface:** `rgba(8, 13, 28, 0.78)` with `backdrop-filter: blur(18px)`, `1px solid rgba(245, 211, 128, 0.34)`, soft gold inner glow.

### 4.2 Typography (Self-Hosted via `@fontsource`)
- **Display Serif (Snow Globe Headline & Letter Title):** `Cormorant Garamond` (600/700 + italic — matches the refined editorial serif in `cầu tuyết.mp4` `"Christmas in Ho Chi Minh City"` and supports full Vietnamese diacritics!).
- **Romantic Script Accent (Signature & subtle flourishes):** `Great Vibes` (for subtle English/flourish accents where appropriate) + `Cormorant Garamond` italic for Vietnamese signature so every Vietnamese diacritic renders crisply with zero fallback artifacts!
- **UI / Letter Body:** `Be Vietnam Pro` (300/400/500 — ultra-crisp Vietnamese readability on dark glass).
- **ASCII Canvas / Spaced Greeting (`M E R R Y   C H R I S T M A S   2 0 2 6`):** `JetBrains Mono` (monospace glyph atlas + letter-spaced holiday greeting).

### 4.3 Full-Screen Cinematic UI Restraint
- Zero developer HUD, zero floating sidebars, zero clutter.
- Minimal floating corner controls (`opacity: 0.72` → `1` on hover/focus, `≥ 44×44px` touch target):
  - Top-right: Audio toggle button (Web Audio synthesized celesta / music-box melody & interactive chimes, muted-safe with clean opt-in on first click).
  - Bottom-center (subtle whisper pill): Minimal 4-chapter dots (`Đêm trăng` · `Cây thông` · `Cầu tuyết` · `Lá thư`) allowing smooth revisit at any moment without breaking immersion.

---

## 5. Animation & Interaction Inventory

| # | Animation | Reference Origin | Technique & Parameters |
|---|---|---|---|
| 1 | Twinkling starfield & drifting ambient snow | All 4 clips | Continuous sinusoidal alpha modulation per star + parallax drift |
| 2 | Full moon draw-in & crater illumination | `santa claus.mp4` | Radial ring reveal (`0–1.0s`) + crater luminance shading |
| 3 | Santa & reindeer sinusoidal flight wave + leg gallop + arm wave | `santa claus.mp4` | `PH = TAU*t/BOB_PERIOD - (2+i)*0.6`, catenary reins `u*(1-u)`, `wave(t)` |
| 4 | Historical stardust trail | `santa claus.mp4` | Ring-buffer spawned at sleigh runner world coords with age fade + gravity drift |
| 5 | Tumbling gift drop to tree base | `santa claus.mp4` + `christmas tree 2.mp4` | Parabolic arc + 3D `rot_x`/`rot_z` tumble + landing bounce & sparkle burst |
| 6 | Golden runic magic circle radial expansion | `christmas tree.mp4` | Concentric polar rings + radial rune ticks expanding via easeOutCubic (`0–1.4s`) |
| 7 | Spiral halo extrusion of 3D ASCII pine tree | `christmas tree.mp4` | Ascending glowing ring (`y: 0 → H`) revealing foliage points below the ring |
| 8 | Apex golden star ignition + ray pulse | `christmas tree.mp4` & `2` | Scale burst + radiating cross/star rays + celesta ding |
| 9 | Red spiral garland, 3D baubles & prismatic twinkle | `christmas tree.mp4` & `2` | Staggered `span()` reveal + shaded sphere normals + chromatic wave |
| 10 | Orbiting holographic 3D ASCII reindeer | `christmas tree.mp4` | Translucent cyan-white deer point cloud circling radius `R` around tree |
| 11 | Interactive 4 gift boxes pulse, hover bloom & open burst | `christmas tree 2.mp4` + User Choice | Hit-tested 2D projected bounding circles + hover scale/glow + sparkle explosion |
| 12 | Snow globe staggered assembly (`glass → Landmark 81 → tree → lights`) | `cầu tuyết.mp4` | Exact `span()` intervals + Fresnel rim brightening + exact `snowfall(seeds, t)` |
| 13 | Snow globe drag orbit & shake gust | User enhancement | Damped angular inertia (`turn`) + temporary swirl/turbulence multiplier on shake |
| 14 | ASCII Fireworks shells + radial spark bursts | `santa claus.mp4` | Wobbling rising shell trails + gravity-damped radial multi-color sparks |
| 15 | Spaced `M E R R Y   C H R I S T M A S   2 0 2 6` reveal & Letter unfold | `santa claus.mp4` + Phương án C | Character-by-character holiday color reveal + smooth glass/gold card unfold over live snow globe |

---

## 6. Confidence & Technical Assumptions
- **Directly observed (High confidence):** All color palettes, ASCII/dot-matrix rendering style, Landmark 81 + 5-tier tree + spherical snowfall formulas (`ascii_christmas_hcmc.py`), gift box & bow point-cloud structure (`merry.py`), Santa/sleigh/reindeer/reins/wave/stardust/fireworks mechanics (`santa.py`), and magic-circle spiral build + orbiting reindeer (`christmas tree.mp4`).
- **Creative synthesis (Explicitly agreed with user):** Fusing `christmas tree.mp4` and `christmas tree 2.mp4` into one unified hero tree; connecting Act 1 Santa directly into dropping the 4 gifts onto the tree; 4 themed crush wishes (Cách 1); Hybrid two-beat Snow Globe + Dark Celestial Glass Letter over live snow globe & fireworks (Phương án C); full-screen cinematic UI without code/telemetry HUD.
- **Audio decision:** Synthesized original Web Audio API celesta / music-box holiday chimes and interactive sound effects (zero copyrighted audio files bundled, instant playback, clean mute/unmute toggle).
