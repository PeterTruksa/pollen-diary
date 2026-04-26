# Empty States Design — Peľový Denník

**Date:** 2026-04-26  
**Status:** Approved  
**Scope:** History (`/history`) and Summary (`/summary`) pages only

---

## Overview

Replace the plain-text empty state cards on the History and Summary pages with illustrated empty states using a shared `EmptyState.svelte` component. Each page gets a botanical SVG illustration, contextual Slovak copy, and a CTA appropriate to its context.

---

## Component: `frontend/src/lib/EmptyState.svelte`

### Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `illustration` | `'history' \| 'summary'` | yes | Selects which inline SVG to render |
| `heading` | `string` | yes | Bold title text |
| `subtext` | `string` | yes | Secondary paragraph |
| `cta` | `{ label: string; href?: string }` | no | Button config. If `href` present → `<a>` tag navigating to that route. If no `href` → `<button>` with soft muted style, no navigation. |

### Structure

```
bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8
  └─ flex col, items-center, gap-4
       ├─ SVG illustration  (110×95 viewBox, inline)
       ├─ heading           (font-display, text-xl, text-gray-700)
       ├─ subtext           (text-sm, text-gray-400, text-center)
       └─ CTA button/link   (conditional)
```

### Animation

Wrap the card root in `transition:fly={{ y: 12, duration: 220 }}` (Svelte built-in). Consistent with the existing page transition style in `+layout.svelte`.

### Dark mode

SVG strokes and fills use the app's sage palette values (#5a7a5a, #97b897, #c1d5c1, #e0ebe0) which remain readable in both light and dark mode. No additional dark-mode overrides needed for the SVGs.

---

## History Page (`/history`)

**File:** `frontend/src/routes/history/+page.svelte`

**Trigger condition:** `entries.length === 0` after load (existing `{:else if}` block — replace its contents)

**Illustration:** Botanical seedling — full stem, two side branches with leaves, two top leaves, small bud at apex, terracotta/amber accent dots near the soil.

**Copy:**
- Heading: `"Zatiaľ žiadne záznamy"`
- Subtext: `"Pre rok {year} ešte nemáš žiadny týždenný záznam."`

**CTA:** Sage green filled button — `"Pridať prvý záznam →"` — `href="/"` (navigates to the entry form)

---

## Summary Page (`/summary`)

**File:** `frontend/src/routes/summary/+page.svelte`

**Trigger condition:** `!data || data.totalWeeksLogged === 0` (existing `{:else if}` block — replace its contents)

**Illustration:** Magnifying glass with a small botanical leaf+stem inside the lens, soft circle background, handle, and faint dots outside the glass suggesting "nothing found yet."

**Copy:**
- Heading: `"Zatiaľ nič na zobrazenie"`
- Subtext: `"Zaznamenávaj pravidelne a my spravíme analýzu za teba."`

**CTA:** Muted sage button (light sage bg, dark sage text) — `"Pokračuj v zapisovaní"` — no `href`, no navigation

---

## Out of Scope

- Entry page (`/`) — no empty state needed
- Setup page (`/setup`) — no empty state needed
- Loading and error states — unchanged (existing plain-text treatments are sufficient)

---

## Files to Create / Modify

| Action | File |
|--------|------|
| Create | `frontend/src/lib/EmptyState.svelte` |
| Modify | `frontend/src/routes/history/+page.svelte` — import + use `EmptyState` in `{:else if entries.length === 0}` block |
| Modify | `frontend/src/routes/summary/+page.svelte` — import + use `EmptyState` in `{:else if !data \|\| data.totalWeeksLogged === 0}` block |
