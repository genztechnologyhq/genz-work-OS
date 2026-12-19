![GenZ Brand Banner](public/brand/genz-brand-banner.svg)

# GenZ (`genz.et`) — Brand Identity & UI/UX Engineering Guidelines

**Version:** 1.0  
**Origin:** Ethiopia · Global Ambition  
**Primary Tagline:** *Possibility, Made Real.*  
**Secondary Tagline:** *Building What’s Next.*  
**Business Model:** Product-led Technology & Innovation Company

This handbook is the single source of truth for designers, frontend engineers, and content contributors building products and digital experiences under **GenZ** (`genz.et`).

---

## 1. Brand Core & Positioning

### What GenZ Means
- **Name Meaning:** **Generation** — forward-looking builders creating enduring technology.
- **Central Association:** **Possibility** — challenging inherited constraints and turning ideas into practical digital systems.
- **Origin & Scope:** Rooted in **Ethiopia**, engineered to global software standards across web, SaaS, government/public-sector platforms, NGO/MEAL infrastructure, enterprise systems, and AI automation.

### Mission, Vision & Purpose
| Pillar | Statement |
| :--- | :--- |
| **Positioning** | GenZ is a global technology and innovation company building digital products that transform possibilities into practical solutions for individuals, businesses, and communities. |
| **Purpose** | To challenge limitations and make new possibilities accessible through technology. |
| **Mission** | To transform possibilities into impactful products through technology, creativity, and innovation. |
| **Vision** | To become a globally recognized technology company building products that create meaningful value across industries and communities. |

### Brand Personality (8 Traits)
`Ambitious` · `Curious` · `Bold` · `Innovative` · `Adaptive` · `Creative` · `Collaborative` · `Impact-driven`

### Core Values (`01–06`)
1. **01 · Think Boldly** — Question inherited constraints before narrowing to practical execution.
2. **02 · Build With Purpose** — Technology matters only when it delivers real human or operational utility.
3. **03 · Stay Curious** — Continuous inquiry keeps architecture, UX, and thinking sharp.
4. **04 · Move With Intention** — Pair speed with validation and disciplined execution.
5. **05 · Win Together** — Shared ownership across disciplines and partners.
6. **06 · Create Lasting Value** — Build durable systems engineered beyond short-term trends.

---

## 2. Logo & Monogram System

Implemented in [`src/components/brand/GenZLogo.tsx`](src/components/brand/GenZLogo.tsx) with downloadable vector files ready for design and decks:
- **Banner Header:** [`public/brand/genz-brand-banner.svg`](public/brand/genz-brand-banner.svg)
- **Dark Mode Monogram (Transparent):** [`public/brand/genz-monogram-dark.svg`](public/brand/genz-monogram-dark.svg)
- **Light Mode Monogram (Transparent):** [`public/brand/genz-monogram-light.svg`](public/brand/genz-monogram-light.svg)

![GenZ Logo Dark vs Light Mode Comparison](public/brand/genz-lockup-comparison.svg)

### Anatomy & Proportions
- **Lockup:** Architectural beveled **`GZ`** geometric emblem paired with **`GenZ`** display wordmark (`Plus Jakarta Sans` ExtraBold, `-0.035em` letter spacing).
- **Emblem ViewBox:** `-1 -1 126 80` (`124 × 78`, aspect ratio ≈ `1.59 : 1`).
- **Standard Sizes:**
  - `sm`: `24px` emblem height (`text-lg` wordmark) — compact UI / badges
  - `md`: `28px` emblem height (`text-xl` wordmark) — primary navigation bar (`Header`)
  - `lg`: `34px` emblem height (`text-2xl` wordmark) — footer anchor & showcase lockups

### Color Lockup Rules (Dual-Mode Adaptive)
Always use `variant="auto"` inside adaptive surfaces so Light and Dark modes stay crisp without manual overrides. Never apply CSS-variable `<stop>` hacks inside shared `<linearGradient>` definitions—keep separate Light and Dark gradient definitions (`dark:hidden` / `hidden dark:block`) so gradients repaint cleanly on theme toggle.

| Mode | Emblem Outer Rim | Emblem Inner Facet | Wordmark Gradient | Aura / Elevation |
| :--- | :--- | :--- | :--- | :--- |
| **Dark Mode (Default)** | `#FFFFFF` → `#F3E2FF` → `#D79BFF` | `#C99BE8` → `#A62CE8` → `#7D00B9` | `#FFFFFF` → `#D79BFF` → `#A83EE8` | Subtle `#7D00B9` glow (`0 0 12px rgba(125,0,185,0.65)`) |
| **Light Mode** | `#7D00B9` | `#D7B2F2` → `#B985DE` | `#211629` → `#54007D` → `#7D00B9` | Flat matte (`none`) |

### Clear Space & Misuse Rules
- **Minimum Clear Space:** Maintain at least **`1×` the emblem height** around the lockup (`28px` on `md`, `34px` on `lg`).
- **Minimum Size:** Never render the horizontal lockup smaller than `24px` emblem height.
- **Do Not:**
  - Stretch, rotate, outline, or place the Light-mode (`#211629` wordmark) variant onto dark backgrounds.
  - Place gradients over busy photographic backgrounds without a solid `#120A19` or `#F7F5FA` backing.
  - Omit the `#7D00B9` / `#D79BFF` violet identity in dark mode (the inner bevel and wordmark tail must always carry GenZ purple).

---

## 3. Color System & Dual-Theme Architecture

GenZ uses a **Nocturnal Aubergine Velvet (Dark Mode)** default theme with a **Daylight Lilac Paper (Light Mode)** companion mode, defined in [`src/app/globals.css`](src/app/globals.css).

> **Design Rule:** Never use raw `#000000` black backgrounds or un-tinted Tailwind slate grays. Every dark surface is velvet-aubergine (`#120A19` family); every light surface is warm lilac-tinted paper (`#F7F5FA` family). Always reference semantic `genz-*` tokens (`bg-genz-soft-white`, `bg-genz-surface`, `text-genz-dark-text`, `text-genz-accent`, `border-genz-border-subtle`) instead of hardcoded hex utilities in components and pages.

### Brand Foundation Tokens
- **Core Brand Purple (`--genz-purple`):** `#7D00B9` · `rgb(125, 0, 185)` · `hsl(281, 100%, 36%)`
- **Deep Aubergine:** `#1B1023`
- **Soft Lavender:** `#C99BE8` / Bright Lavender `#D7B2F2`

### Semantic Mode Token Matrix

| Semantic Token | Purpose | Dark Mode (`html.dark`, **Default**) | Light Mode (`:root`) |
| :--- | :--- | :--- | :--- |
| `--genz-soft-white` | Primary page canvas | `#120A19` | `#F7F5FA` |
| `--genz-surface` | Elevated panels, header capsule, inputs | `#1A0F24` | `#FFFFFF` |
| `--genz-stone` | Secondary bands (`Product Governance`, About highlights) | `#21122E` | `#F0ECF5` |
| `--genz-dark-text` | Primary headings & ink | `#F6F1FC` | `#211629` |
| `--genz-body-secondary` | Editorial body paragraphs & descriptions | `#D0C0DF` | `#4E3F5A` |
| `--genz-muted` | Metadata, counters, captions | `#9F89B5` | `#786A84` |
| `--genz-cta` / `--genz-cta-hover` | Solid primary CTA button fill (`text-white`) | `#7D00B9` / `#961AD4` | `#7D00B9` / `#640094` |
| `--genz-accent` / `--genz-accent-hover` | Eyebrows, links, bold `<strong>`, italic spans, outline buttons, icons | `#D79BFF` / `#EBC7FF` | `#7D00B9` / `#640094` |
| `--genz-border-subtle` | 1px architectural hairlines & input borders | `#332045` | `#E5DCEC` |
| `--genz-border-lavender` | Lavender marquee & accent dividers | `#4A2D66` | `#D4C4DF` |
| `--genz-ticker-bg` / `--genz-ticker-text` | Horizontal ticker strip | `#261438` / `#F6F1FC` (`#D79BFF` `✦`) | `#C99BE8` / `#1B1023` (`#7D00B9` `✦`) |
| `--genz-error` | Validation & alert states | `#FF7A70` | `#B42318` |

### Why `--genz-cta` and `--genz-accent` Are Separated
Deep `#7D00B9` works cleanly as a solid button background behind `#FFFFFF` text in both modes, **but** `#7D00B9` inline text fails WCAG contrast on `#120A19`. Splitting solid button fills (`bg-genz-cta`) from text/icon/border accents (`text-genz-accent` → `#D79BFF` in Dark, `#7D00B9` in Light) keeps brand color consistent while preserving `> 8:1` text legibility in both modes.

---

## 4. Typography & Editorial Hierarchy

Fonts are loaded in [`src/app/layout.tsx`](src/app/layout.tsx) via `next/font/google`:

| Role | Family | CSS Variable / Utility | Styling Rules |
| :--- | :--- | :--- | :--- |
| **Display & Headings** | **Plus Jakarta Sans** | `--font-jakarta` · `font-display` | Weight `800`, tight architectural tracking (`-0.048em` hero H1, `-0.035em` H2, `-0.025em` H3), `leading-[0.98]` hero / `leading-[1.1]` section headings, `text-balance`. |
| **Body Copy** | **Inter** | `--font-inter` · `font-sans` | Weights `400 / 500 / 600`, `leading-relaxed` (`1.625`), muted secondary color (`text-genz-body-secondary`), `antialiased` + `optimizeLegibility`. |
| **Editorial Emphasis** | **Newsreader Italic** | `--font-newsreader` · `font-serif italic font-normal` | Used on **1–2 key words per headline** in `text-genz-accent` to create typographic tension between engineered sans and human craft. |
| **Technical Labels & Indices** | **JetBrains Mono** | `--font-mono` · `font-mono` | Standard eyebrow format: `text-[11px] font-semibold uppercase tracking-[0.14em] text-genz-accent`. Always add `tabular-nums` on step numerals (`01–07`) and character counters. |

### Action Link & Highlight Standardization
- **Inline Action Links (`genz-link-wipe`):** `font-mono text-xs font-semibold uppercase tracking-[0.1em] text-genz-accent hover:text-genz-accent-hover transition-colors` with a left-to-right `1.5px` underline wipe gated to fine pointers.
- **Bold Body Emphasis (`<strong>`):** `font-bold text-genz-accent`.
- **Oversized Numerals (`genz-step-num`):** Starts light (`font-weight: 200`, `-0.055em`) in `text-genz-accent/30` and morphs smoothly on fine-pointer group hover to `font-weight: 800` in `text-genz-accent`.

---

## 5. Layout, Surface Cadence & Spatial Rules

### Grid & Container
- **Container (`Container.tsx`):** `max-w-[1336px]` centered (`mx-auto`), horizontal gutter `px-5` (`20px`) on mobile, `sm:px-8` (`32px`) on tablet, `lg:px-12` (`48px`) on desktop.
- **Header Height:** Sticky `82px` (`h-[82px]`) top bar with `backdrop-blur-md` and clean `1px border-genz-border-subtle` bottom divider.
- **Hero Framing:** Desktop hero fills `lg:min-h-[calc(100svh-82px)]` with compact spacing (`py-12 sm:py-16 lg:py-10`) so headline, primary CTAs, 3D globe, and continent selectors sit comfortably above the fold; mobile uses natural vertical flow without forced viewport stretching.

### Alternating Surface Discipline
Pages strictly alternate light/elevated bands separated cleanly by `1px border-genz-border-subtle` hairlines—never boxy card grids floating with drop shadows on white:
- **Heroes:** `bg-genz-soft-white` (`border-b border-genz-border-subtle`)
- **Primary Content Sections:** Alternating `bg-genz-surface` ↔ `bg-genz-soft-white`
- **Highlight / Governance Bands:** `bg-genz-stone`
- **Closing CTA (`CTASection`):** `.bg-pastel-wash`

### Concentric Border Radius Scale
- **Pills, Buttons, Badges, Nav Capsule:** `rounded-full`
- **Outer Hero / CTA Containers:** `rounded-[22px]` (`sm:rounded-[28px]`)
- **Cards, Empty States & Form Shell:** `rounded-[20px]` (`20px`) or `rounded-2xl` (`16px`) with whisper-soft hairlines (`border-black/[0.05] dark:border-white/[0.07]`)
- **Nested Inputs, Deliverable Items, Radio Cards:** `rounded-xl` (`12px`) or `rounded-lg` (`8px`) — keeping outer radius strictly one step larger than inner nested elements.

---

## 6. Signature Visuals & Motion Craft

### 1. Exclusive Home Hero Backdrop (`GridBackdrop` + `HeroGridLens`)
- Rendered **exclusively on the Home Hero (`/`)** so inner pages stay calm and cohesive rather than copying the hero grid everywhere.
- Combines a `56 × 96` **60° isometric diamond facet tessellation** masked smoothly behind the hero copy and 3D globe with a `320px` fine-pointer cursor lens (`requestAnimationFrame` updating `--gx` / `--gy` with zero React re-renders).

### 2. Interactive 3D Ethiopia Globe (`GlobalEthiopiaHero`)
- Custom orthographic `<canvas>` sphere rendering all 7 continents, elevating Ethiopia as a radiant origin beacon with great-circle trajectory arcs radiating globally.
- Dynamically observes `<html class="dark">` to switch between the **Obsidian-Velvet Night Orb** (dark violet sphere, `#D79BFF` glowing Ethiopia, aurora rim) and **Porcelain-Amethyst Day Orb**.
- Supports pointer dragging, `ArrowLeft/Right/Up/Down` + `R` (resume orbit) keyboard controls, and `#7D00B9` continent selector pills.

### 3. Motion & `prefers-reduced-motion` Rules
- **No `transition-all`:** Always specify exact CSS properties (`transition-[background-color,border-color,color,transform]`). Zero `transition-all` is allowed anywhere in `src/`.
- **Fast Control Physics:** UI buttons and switches animate in `150ms ease-out` with tactile press (`active:scale-[0.98] active:duration-75`). Pointer tilt and `genz-link-wipe` / `genz-step-num` hover effects are gated inside `@media (hover: hover) and (pointer: fine)`.
- **Theme Eclipse Transition (`ThemeToggle`):** Uses `document.startViewTransition` to expand a `520ms cubic-bezier(0.22, 1, 0.36, 1)` circular clip-path directly from the clicked toggle button coordinates; disabled cleanly under `prefers-reduced-motion`.
- **Scroll Heading Reveals (`ScrollRevealHeading`):** Use snappy `420ms` `opacity` + `translateY(12px → 0)` reveals while keeping `font-weight` locked (`800`) to avoid mid-scroll font-blur stepping.

---

## 7. Navigation & Interactive Components

### Header & Mobile Navigation Sheet (`Header.tsx`)
- **Desktop (`>=768px`):** Three-part balance — `GenZLogo` left, single floating capsule pill (`Home`, `About`, `What We Do`, `Approach`, `Products`, `Careers`) center, `ThemeToggle` + purple `Let's Talk →` right. Never duplicate navigation triggers beside the pill.
- **Mobile (`<768px`):** Renders `[GenZLogo]` + `[ThemeToggle]` + circular purple `[Menu]` button. Clicking opens `#mobile-nav-sheet`, a full-viewport (`100dvh`) sibling dialog overlay featuring:
  - Pixel-aligned top bar (`h-[82px]`) so the close `X` button stays under the same thumb coordinate.
  - Indexed `01–06` large display navigation rows separated by `border-genz-border-subtle` dividers with `26ms` staggered reveal and `#7D00B9`/`#D79BFF` active state (`Current`).
  - Pinned bottom action dock (`07 · Contact & Inquiries` + full-width `Let's Talk →`).
  - Full `Escape` / focus restoration, `inert` handling when closed, scroll locking, and automatic close on resize to `>=768px`.

### Interactive Tab Switchers
- **`CapabilitiesShowcase` (`02 · What We Build`):** Vertical `role="tablist"` (`ArrowUp/Down`, `Home/End`, roving `tabIndex`) with sliding left `bg-genz-accent` rail and two-column hairline deliverable grid. Zero decorative icon widgets or fake stat cards.
- **`HomeApproachShowcase` (`03 · How We Ship`):** Horizontal 7-stage tablist synced with stage gates (`Discover` → `Validate` → `Design` → `Build` → `Launch` → `Measure` → `Scale or Stop`) and synchronized readout bar.

---

## 8. Content, Governance & Contact Standards

### Truthful Portfolio Standard
- Located in [`src/data/products.ts`](src/data/products.ts).
- **Never invent placeholder products, client logos, user metrics, or fake launch dates.**
- Products render publicly only when details, lifecycle status (`In Development`, `Beta`, or `Live`), and GenZ ownership/operating relationship are confirmed (`approvedForPublicDisplay: true`).

### Public Contact Channels
Configured cleanly via environment variables in [`src/lib/site.ts`](src/lib/site.ts) (`getPublicContactConfig()`), exposing optional public channels across `/contact`, `Footer`, legal pages, and Schema.org `Organization` + `ContactPoint` JSON-LD only when `NEXT_PUBLIC_CONTACT_EMAIL` / `NEXT_PUBLIC_CONTACT_PHONE` are set:
- **Default State:** Unconfigured direct email and phone are hidden rather than displaying placeholder or personal contact details.
- **Form Transport:** Automatically upgrades to silent server submission (`deliveryMode: "api"`) in `/api/contact` when `RESEND_API_KEY` (`CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`) or `CONTACT_WEBHOOK_URL` is configured; otherwise validates inquiries and formats a clean clipboard summary without misleading "sent" states.

---

## 9. Team Do / Don't Checklist Before Shipping UI Changes

- [ ] **Default & Alternate Mode Checked:** Tested in both **Dark Mode (Default)** and **Light Mode**, including `GenZLogo`, `GlobalEthiopiaHero`, `HeroGridLens`, `FooterWatermark`, and form inputs.
- [ ] **Semantic Tokens Only:** Used `genz-*` semantic CSS variables (`text-genz-accent`, `bg-genz-surface`, `border-genz-border-subtle`, `bg-genz-cta`) rather than raw white/black classes.
- [ ] **Zero AI Slop:** No gratuitous SVG corner icons, no fake telemetry bars, no generic bento card shadows.
- [ ] **Zero `transition-all`:** Verified `grep -rn "transition-all" src/` returns `0 occurrences`.
- [ ] **Keyboard & Motion Safe:** Interactive tabs support arrow keys, modals/drawers restore focus, interactive buttons keep `active:scale-[0.98]`, hover flourishes stay behind `(hover: hover) and (pointer: fine)`, and reduced motion disables spatial travel.
- [ ] **Build & Tests Green:** `bun test`, `bun run typecheck`, `bun run lint`, and `bun run build` all pass with zero errors.
