# LANDING_NOTES.md

## Files created / modified

| File | Role |
|---|---|
| `app/page.tsx` | Landing page – replaces old placeholder |
| `app/layout.tsx` | Inter font + metadata/OG |
| `app/globals.css` | DESIGN-framer token layer + base + animations |
| `content/i18n.ts` | All copy, EN + HI translations |
| `src/hooks/useLenis.ts` | Smooth scroll (prefers-reduced-motion aware) |
| `src/hooks/useReturningLearner.ts` | Mocked returning-learner state hook |
| `src/hooks/useReveal.ts` | Fade-and-rise IntersectionObserver hook |
| `app/api/interest/route.ts` | POST /api/interest stub (vote + opt-in email) |

---

## Design authority

`DESIGN-framer.md` was used as the sole design system source (no `DESIGN.md` found in repo root). Key tokens applied:

- **Canvas**: `#090909` — entire page background, no light interludes
- **Display type**: fluid `clamp()` scale preserving -5% letter-spacing at all sizes
- **Buttons**: white pill primary (`--r-pill: 100px`), charcoal pill secondary, ghost outlined
- **Audio bars**: 12 multicolor bars animating `scaleY`, paused off-screen via IntersectionObserver
- **Gradient spotlights**: used as card backgrounds only, never section grounds (violet hero glow, live case card gradient)
- **Hairlines**: 1px `border-hairline` / `border-hairline-soft` divide all sections

---

## Placeholders marked `[PLACEHOLDER]`

| Location | What to fill |
|---|---|
| `content/i18n.ts` → `faq[3].a` | Pricing / free tier policy |
| `content/i18n.ts` → `faq[4].a` | Voice data / privacy policy |
| `content/i18n.ts` → `footer.links` | Privacy and Contact URLs |
| `app/layout.tsx` → OG image comment | `/public/og-image.png` (1200×630) |
| `app/api/interest/route.ts` | Real persistence (Supabase / mailing list) |
| Trainer "Request a demo" button | `href` or modal to wire |

---

## Hooks to wire

### `useReturningLearner` (`src/hooks/useReturningLearner.ts`)
- **Current state**: reads `riyaz_last_session` from `localStorage`.
- **Wire**: after a play session ends, call `saveSession({ lastAct, nextBadge, badgeProgress, streakDays })` from the play page. For cross-device persistence, fetch from Supabase `user_sessions` table if logged in.
- **Notifications opt-in**: add a prompt inside the returning banner; write to `localStorage` or Supabase preferences. Never request `Notification.permission` without user click.

### `useLenis` (`src/hooks/useLenis.ts`)
- Already wired in `page.tsx`. Lenis is installed (`@studio-freight/lenis`). Automatically disabled when `prefers-reduced-motion: reduce`.

### Vote + opt-in (`app/api/interest/route.ts`)
- Stub logs `{ email, vote }`. Connect to Supabase `interest` table or a Resend/Loops audience.
- Schema suggestion: `id uuid, email text, vote text, created_at timestamptz`.

---

## Motion notes

- Reveals: `opacity 0→1` + `translateY 14→0px`, 500 ms, once per element, skipped for `prefers-reduced-motion`.
- Audio bars: CSS `@keyframes bar-idle` with per-bar duration offset. `animationPlayState: paused` when off-screen.
- Chip click: `pulse` state triggers re-render which resets bar animation briefly.
- No 3D on this route (R3F Scene is `/play` only).

---

## Responsive notes

- Mobile-first grid: single column on < 640px, 2-col strips use `grid-cols-2`, hero shifts to stacked.
- Nav: hamburger below `md:` (768px), Play CTA always visible in nav bar.
- Fluid type with `clamp()` — no layout shift at any breakpoint.
- Touch targets: all interactive elements ≥ 44px via `min-h-[44px]`.

---

## A11y notes

- Skip link (`.skip-link`) to `#main-content`.
- All sections have `aria-labelledby` pointing to their headings.
- FAQ accordion uses `aria-expanded`, `aria-controls`, `role="region"`.
- Demo card is `role="region" aria-label="Interactive demo"`.
- Chips use `aria-pressed`.
- Audio bars are `aria-hidden="true"`.
- Lang toggle has `aria-label` switching message.
- `focus-visible` ring: 1px `--accent-blue` outline.

---

## Next steps

1. Add `/public/og-image.png` for OG/Twitter card preview.
2. Wire `app/api/interest/route.ts` → Supabase.
3. Add Supabase auth → pipe real session data into `useReturningLearner`.
4. Add Hindi translations for all sections (currently only hero + CTAs have `hi` keys).
5. Run Lighthouse mobile audit and fix any contrast issues in Devanagari text.
6. Add `robots.txt` and `sitemap.xml`.
