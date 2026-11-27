# NoVaY — Full-Stack Performance Engineering Report

## 1. Project Context

- **Application**: NoVaY — Interactive French anime streaming showcase landing page & simulated mobile app interface with a WebGL interactive Kitsune mascot (`Noa`).
- **Architecture**: Static/SPA client built with Vite 8 + vanilla TypeScript + custom CSS, served by an Express HTTP server (`server.ts`, Vite middleware in dev, static `dist/` in production).
- **Database / Auth**: None (client-side local state and `localStorage` persistence for theme & mascot bond stats).
- **Target Bottlenecks Addressed**:
  1. Uncompressed production Express responses and `max-age=0` caching on content-hashed static bundles (`server.ts`).
  2. Unused React & Tailwind CSS Vite plugins + legacy `__dirname` warning (`vite.config.ts`).
  3. Monolithic 196.81 kB initial JS bundle eagerly parsing below-the-fold icon-morphing paths and WebGL/dialogue subsystems (`src/main.ts`).
  4. Synchronous `getBoundingClientRect()` / `scrollHeight` layout thrashing inside `scroll` and `pointermove` handlers (`src/main.ts`).
  5. Unconditional continuous `requestAnimationFrame` SVG path reconstruction during static hold phases and off-screen rendering (`src/lib/iconMorph.ts`).
  6. Per-frame hex-to-RGB color parsing, redundant DOM attribute/class writes, and idle WebGL RAF polling under hidden/pre-reveal/`prefers-reduced-motion` states (`src/lib/novayMascot.ts`).
  7. Missing explicit `width`/`height` dimensions and `decoding="async"` on dynamic poster `<img>` tags (`src/main.ts`).

---

## 2. Baseline vs. After Comparison

All server and bundle measurements were recorded under `NODE_ENV=production` (`vite build` + Express serving `dist/` over loopback HTTP with `curl`).

| Metric / Endpoint | Baseline | After | Delta | Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| **`/` (`index.html`) HTTP transfer (`Accept-Encoding: br, gzip`)** | 80,120 B (uncompressed) | **12,973 B** (`br`) / 14,780 B (`gzip`) | **-83.8%** (`br`) | `PASS` (measured `curl`) |
| **Main initial JS bundle (`dist/assets/index-*.js` raw)** | 196,815 B (196.81 kB) | **68,637 B** (68.63 kB) | **-65.1%** (-128,178 B) | `PASS` (measured `vite build`) |
| **Main initial JS HTTP transfer (`br` / `gzip`)** | 196,815 B (uncompressed) | **19,791 B** (`br`) / 20,868 B (`gzip`) | **-89.9%** (`br`) | `PASS` (measured `curl`) |
| **Deferred async chunks (`novayMascot`, `iconMorph`)** | 0 B (bundled in main JS) | `novayMascot`: 115,683 B (`38,714 B br`)<br>`iconMorph`: 17,572 B (`6,348 B br`) | Loaded post-paint / near viewport | `PASS` (measured `vite build` & `curl`) |
| **Main CSS (`dist/assets/index-*.css` HTTP transfer)** | 120,513 B (uncompressed) | **22,945 B** (`br`) / 25,404 B (`gzip`) | **-81.0%** (`br`) | `PASS` (measured `curl`) |
| **Total critical-path initial HTML + CSS + initial JS wire transfer** | **397,448 B** | **55,709 B** (`br`) / 61,052 B (`gzip`) | **-86.0%** (-341,739 B) | `PASS` (measured `curl`) |
| **`Cache-Control` on `/assets/*` (hashed)** | `public, max-age=0` | `public, max-age=31536000, immutable` | Long-term immutable browser cache | `PASS` (measured HTTP headers) |
| **`Cache-Control` on `/` & SPA fallback** | `public, max-age=0` | `no-cache, must-revalidate` + `ETag` (`304`) | Safe revalidation with `0 B` 304 body | `PASS` (measured HTTP headers & `304`) |
| **Vite build warnings** | `__dirname` deprecation warning | **0 warnings** (`186ms` build) | Clean Vite 8 native ESM config | `PASS` (`npx vite build`) |
| **Unit tests & TypeScript lint** | 21/21 pass, `tsc --noEmit` clean | **21/21 pass**, `tsc --noEmit` clean | Zero regressions | `PASS` (`tsx --test`, `lint_applet`) |
| **Browser Core Web Vitals (LCP / INP / CLS / Frame Timing)** | Not measured (no headless browser runtime in container) | Not measured | N/A | `NOT TESTED` (no synthetic fabrication) |

---

## 3. Confirmed Root Causes & Implemented Optimizations

1. **`OPT-01` — Production Express Compression, Cache Policy, & Security Headers (`/server.ts`)**
   - **Root cause**: `server.ts` served `express.static` without compression middleware (`Content-Encoding` absent) and defaulted every hashed JS/CSS bundle to `Cache-Control: public, max-age=0`.
   - **Fix**: Added a zero-dependency Node `node:zlib` static asset handler with bounded in-memory LRU caching (`MAX_COMPRESS_CACHE_BYTES = 512 KB`, `MAX_CACHE_ENTRIES = 48`) precomputing `br` (quality 5) and `gzip` (level 6) for `.html`, `.js`, `.mjs`, `.css`, `.svg`, `.json`, `.txt`, and `.ico`. Configured `Vary: Accept-Encoding`, `ETag` + `304 Not Modified`, `no-cache, must-revalidate` for `/` and SPA fallback routes, `public, max-age=31536000, immutable` for Vite-hashed `/assets/*`, `X-Content-Type-Options: nosniff`, `app.disable('x-powered-by')`, and `404` for missing files with extensions.

2. **`OPT-02` — Build Configuration Cleanup (`/vite.config.ts`)**
   - **Root cause**: `vite.config.ts` registered `@vitejs/plugin-react` and `@tailwindcss/vite` despite the app using vanilla TypeScript and pure CSS (`src/styles.css`), and referenced `__dirname` in an ESM config file.
   - **Fix**: Removed the unused Vite plugins and switched to `import.meta.dirname`, eliminating Vite's config warning and keeping builds at `186ms`.

3. **`OPT-03` — Dynamic Code Splitting for Mascot & Feature Icon Morphing (`/src/main.ts`)**
   - **Root cause**: `novayMascot.ts` (plus WebGL shaders, physics engine, and 100+ French section dialogues) and `iconMorph.ts` (75 SVG brand path definitions) were statically imported at top-level startup, inflating initial JS to 196.81 kB.
   - **Fix**: Converted `novayMascot` to a post-first-paint dynamic `import('./lib/novayMascot')` scheduled on `requestAnimationFrame` (preserving `loaderCompleted` visibility synchronization) and lazy-loaded `iconMorph.ts` via `IntersectionObserver` (`rootMargin: '360px 0px'`) targeting `#fonctionnalites`.

4. **`OPT-04` — Eliminating Layout Thrashing in Scroll & Pointer Handlers (`/src/main.ts`)**
   - **Root cause**: `updateScroll` ran synchronously on every scroll event, interleaving header/progress DOM writes with `scrollHeight` and `getBoundingClientRect()` reads across all `.reveal` and `section[id]` elements. `initPhoneTilt` and magnetic CTA/banner/nav glow listeners called `getBoundingClientRect()` on every `pointermove`.
   - **Fix**: Coalesced scroll updates into `requestAnimationFrame`, cached `maxScroll` (invalidated on `resize` and FAQ toggle), replaced linear scans of revealed elements with a shrinking `Set` synced with `IntersectionObserver`, separated all DOM geometry reads into Phase 1 before Phase 2 writes, dirty-checked header/nav classes, and cached element `DOMRect`s on `pointerenter` (invalidated on scroll/resize) with `requestAnimationFrame` style updates.

5. **`OPT-05` — Viewport Gating & Static Hold Skipping in Feature Icon Morphing (`/src/lib/iconMorph.ts`)**
   - **Root cause**: The `requestAnimationFrame` loop ran continuously at 60fps even when `#fonctionnalites` was off-screen or the browser tab was hidden, and re-serialized all 5 SVG `d` strings during static hold phases (`44%` of every 2.6s step).
   - **Fix**: Added `IntersectionObserver` visibility gating across the 3 `.illustration-disc` elements, `visibilitychange` pausing, and `lastHoldBrandIdx` caching so static hold phases skip DOM string formatting and attribute writes.

6. **`OPT-06` — Mascot Render Loop & Palette Caching (`/src/lib/novayMascot.ts`)**
   - **Root cause**: `renderFrame` parsed 8 palette hex colors (`hexToRgb`) every frame, toggled 6 host classes and 3 `dataset` attributes unconditionally every frame, re-read `scrollHeight` on scroll, and kept looping RAF even during the initial 2.18s pre-reveal countdown, hidden tabs, or `prefers-reduced-motion: reduce`.
   - **Fix**: Cached parsed RGB tuples inside `syncPaletteCss()`, dirty-checked `syncDomAttributes`, `positionBubble`, and zero-alpha trail dots, cached `fbEyes` and `maxScroll`, and switched the RAF scheduler to pause when hidden/pre-reveal or render event-driven single static frames under `prefers-reduced-motion: reduce`.

7. **`OPT-07` — Explicit Image Dimensions & Async Decoding (`/src/main.ts`)**
   - **Root cause**: Dynamically rendered anime poster `<img>` tags lacked explicit `width`/`height` attributes and `decoding="async"`, and marked visible hero resume posters as `loading="lazy"`.
   - **Fix**: Added `width="120" height="170" decoding="async"` to `renderPosterImg` and set `loading="eager"` for the above-the-fold hero resume card.

---

## 4. Security & Reliability Review

- **Path Traversal Guard**: `server.ts` normalizes `decodeURIComponent(req.path)` and enforces `candidate.startsWith(distPrefix)` before reading any static file, returning `403` on traversal attempts (verified with `--path-as-is /../package.json` → HTTP `403`) and `400` on malformed URI encoding.
- **Bounded Memory Cache**: In-memory compressed asset cache is strictly bounded to files `<= 512 KB` and `<= 48` entries, preventing memory exhaustion and excluding large binaries or user media.
- **Public-Only Caching Isolation**: Only build artifacts from `dist/` are cached; there is no user authentication, cookies, or PII in HTTP responses, preventing cross-user cache leakage.
- **Hardened Headers**: `X-Powered-By` is disabled and `X-Content-Type-Options: nosniff` is applied to all served assets and SPA fallbacks.

---

## 5. Remaining Recommendations (Not Applied Automatically)

1. **Remove Unreferenced Assets in `public/assets/aistudio/` (~6.85 MB of `7.6 MB` `dist/`)**:
   - Currently, only `novay-monogram-64px-crimson_96093ed0.png` (18 KB) and `novay-monogram-64px-crimson_efcc5ecd.svg` (499 B) are referenced by `index.html`.
   - The following unreferenced files are still copied into `dist/assets/aistudio/` on every build (left intact to avoid deleting user-uploaded workspace artifacts without confirmation):
     - `evan12345678999999999-minecraft-noises-577528_a78df5f6.mp3` (**6.0 MB** — leftover from removed music feature)
     - `screencapture-novay-ik1wmy3-preview-4200-runable-site-2026-11-22-01_10_45_3c015c5b.png` (**336 KB**)
     - `screencapture-novay-ik1wmy3-preview-4200-runable-site-2026-11-22-01_09_50_016e0ed6.png` (**330 KB**)
     - `NoVaY___Tes_anim_s____ton_rythme__11_22_2026_1_09_37_AM__f6055ca0.html` (**100 KB**)
     - `NoVaY___Tes_anim_s____ton_rythme__11_22_2026_1_10_42_AM__6b4cc476.html` (**87 KB**)
     - `Paste_November_26__2026_-_3_30PM_0d04f32c` (**25 KB**)
     - `novay-seal-64px-mono_dark_eb2cd6c2.svg` (**1.0 KB**)
   - **Action**: If no longer needed, deleting those 7 unused files shrinks `dist/` from **7.6 MB to ~0.75 MB** (~90% smaller deployment artifact).
2. **Optional Unused Dependency Pruning**:
   - `package.json` still lists `react`, `react-dom`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, and `@google/genai` (not imported in `src/` or `server.ts`). Pruning unused packages will speed up CI `npm install` and reduce `node_modules` size.
3. **Browser Runtime Verification**:
   - Run Lighthouse / Chrome DevTools Performance trace in a real browser environment to verify Core Web Vitals (`LCP`, `INP`, `CLS`) and WebGL frame pacing under load (`NOT TESTED` in this headless container).
