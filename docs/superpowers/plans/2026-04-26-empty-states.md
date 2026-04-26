# Empty States Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add illustrated botanical empty states to the History and Summary pages via a shared `EmptyState.svelte` component.

**Architecture:** One new shared component in `frontend/src/lib/` holds both SVG illustrations and all card markup. History and Summary pages import it and pass props — no logic lives in the component itself. The `cta.href` prop drives whether the CTA renders as a navigating `<a>` or a no-op `<button>`.

**Tech Stack:** SvelteKit 2, Svelte 4, Tailwind CSS 3, TypeScript (no test framework — verify via `npm run build` + visual check in dev server)

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| **Create** | `frontend/src/lib/EmptyState.svelte` | Card shell, both SVG illustrations, heading/subtext/CTA rendering, entrance animation |
| **Modify** | `frontend/src/routes/history/+page.svelte` | Replace plain-text `{:else if entries.length === 0}` block with `<EmptyState>` |
| **Modify** | `frontend/src/routes/summary/+page.svelte` | Replace plain-text `{:else if !data \|\| data.totalWeeksLogged === 0}` block with `<EmptyState>` |

---

## Task 1: Create `EmptyState.svelte`

**Files:**
- Create: `frontend/src/lib/EmptyState.svelte`

- [ ] **Step 1: Create the component file**

```svelte
<!-- frontend/src/lib/EmptyState.svelte -->
<script lang="ts">
  import { fly } from 'svelte/transition';

  export let illustration: 'history' | 'summary';
  export let heading: string;
  export let subtext: string;
  export let cta: { label: string; href?: string } | undefined = undefined;
</script>

<div
  class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 flex flex-col items-center gap-4 text-center"
  transition:fly={{ y: 12, duration: 220 }}
>
  {#if illustration === 'history'}
    <svg width="110" height="95" viewBox="0 0 110 95" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- Soil -->
      <ellipse cx="55" cy="88" rx="30" ry="5" fill="#e0ebe0" opacity="0.6"/>
      <!-- Main stem -->
      <path d="M55 87 Q55 65 55 42" stroke="#5a7a5a" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Left branch -->
      <path d="M55 72 Q42 64 36 60" stroke="#5a7a5a" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="31" cy="57" rx="9" ry="5.5" fill="#97b897" transform="rotate(-25 31 57)"/>
      <!-- Right branch -->
      <path d="M55 62 Q68 54 74 50" stroke="#5a7a5a" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="79" cy="47" rx="9" ry="5.5" fill="#c1d5c1" transform="rotate(20 79 47)"/>
      <!-- Top leaves -->
      <ellipse cx="50" cy="30" rx="8" ry="14" fill="#5a7a5a" transform="rotate(-12 50 30)" opacity="0.92"/>
      <ellipse cx="61" cy="28" rx="8" ry="14" fill="#6e9a6e" transform="rotate(12 61 28)" opacity="0.88"/>
      <!-- Bud -->
      <circle cx="55" cy="16" r="5" fill="#97b897"/>
      <circle cx="55" cy="14" r="3" fill="#5a7a5a"/>
      <!-- Accent dots -->
      <circle cx="35" cy="78" r="2.5" fill="#d4603a" opacity="0.5"/>
      <circle cx="75" cy="80" r="2" fill="#eab308" opacity="0.5"/>
    </svg>
  {:else}
    <svg width="100" height="88" viewBox="0 0 100 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- Lens outer ring -->
      <circle cx="45" cy="40" r="24" stroke="#c1d5c1" stroke-width="3" fill="white"/>
      <!-- Lens fill -->
      <circle cx="45" cy="40" r="20" fill="#f2f5f2"/>
      <!-- Leaf stem inside lens -->
      <path d="M45 52 Q45 40 45 30" stroke="#5a7a5a" stroke-width="2" stroke-linecap="round"/>
      <!-- Left leaf -->
      <ellipse cx="41" cy="38" rx="6" ry="9" fill="#97b897" transform="rotate(-15 41 38)" opacity="0.85"/>
      <!-- Right leaf -->
      <ellipse cx="49" cy="36" rx="6" ry="9" fill="#5a7a5a" transform="rotate(15 49 36)" opacity="0.85"/>
      <!-- Handle -->
      <path d="M63 57 L74 68" stroke="#c1d5c1" stroke-width="4" stroke-linecap="round"/>
      <!-- Ambient dots (nothing found) -->
      <circle cx="18" cy="28" r="2.5" fill="#e0ebe0"/>
      <circle cx="75" cy="22" r="2" fill="#e0ebe0"/>
      <circle cx="78" cy="52" r="2.5" fill="#e0ebe0"/>
      <circle cx="14" cy="55" r="2" fill="#e0ebe0"/>
    </svg>
  {/if}

  <h3 class="font-display text-xl font-semibold text-gray-700 dark:text-gray-300">{heading}</h3>
  <p class="text-sm text-gray-400 dark:text-gray-500 leading-relaxed">{subtext}</p>

  {#if cta}
    {#if cta.href}
      <a
        href={cta.href}
        class="mt-1 inline-block bg-sage-600 hover:bg-sage-700 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors"
      >
        {cta.label}
      </a>
    {:else}
      <button
        class="mt-1 bg-sage-100 dark:bg-sage-900/30 text-sage-800 dark:text-sage-300 px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-sage-200 dark:hover:bg-sage-900/50 transition-colors"
      >
        {cta.label}
      </button>
    {/if}
  {/if}
</div>
```

- [ ] **Step 2: Verify the component builds cleanly**

Run from `frontend/`:
```bash
npm run build
```
Expected: build completes with no TypeScript or Svelte compiler errors. Warnings about unused CSS are fine.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/EmptyState.svelte
git commit -m "feat: add EmptyState component with botanical SVG illustrations"
```

---

## Task 2: Wire up History page

**Files:**
- Modify: `frontend/src/routes/history/+page.svelte` — add import, replace `{:else if entries.length === 0}` block

- [ ] **Step 1: Add the import**

At the top of the `<script>` block in `frontend/src/routes/history/+page.svelte`, add:

```ts
import EmptyState from '$lib/EmptyState.svelte';
```

The full import list at the top of `<script>` becomes:

```ts
import { onMount } from 'svelte';
import { getEntries, getPollenYear } from '$lib/api';
import { LEVEL_COLORS, LEVEL_LABELS, SYMPTOM_FIELDS } from '$lib/constants';
import EmptyState from '$lib/EmptyState.svelte';
```

- [ ] **Step 2: Replace the empty state block**

Find this block in the template (currently around line 92–95):

```svelte
  {:else if entries.length === 0}
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 text-center text-gray-400 dark:text-gray-500">
      Pre rok {year} nemáš žiadne záznamy.
    </div>
```

Replace it with:

```svelte
  {:else if entries.length === 0}
    <EmptyState
      illustration="history"
      heading="Zatiaľ žiadne záznamy"
      subtext="Pre rok {year} ešte nemáš žiadny týždenný záznam."
      cta={{ label: 'Pridať prvý záznam →', href: '/' }}
    />
```

- [ ] **Step 3: Verify build**

```bash
npm run build
```
Expected: no errors.

- [ ] **Step 4: Visual check in dev server**

```bash
npm run dev
```

1. Open the app, navigate to `/history`
2. If you have entries for the current year, change the year selector to a year with no data (e.g. 2020)
3. Confirm: botanical seedling illustration appears, heading "Zatiaľ žiadne záznamy", correct subtext with the year, sage green "Pridať prvý záznam →" button that navigates to `/`
4. Toggle dark mode — confirm card background becomes warm gray, text lightens, illustration remains visible

- [ ] **Step 5: Commit**

```bash
git add frontend/src/routes/history/+page.svelte
git commit -m "feat: illustrated empty state on history page"
```

---

## Task 3: Wire up Summary page

**Files:**
- Modify: `frontend/src/routes/summary/+page.svelte` — add import, replace `{:else if !data || data.totalWeeksLogged === 0}` block

- [ ] **Step 1: Add the import**

At the top of the `<script>` block in `frontend/src/routes/summary/+page.svelte`, add:

```ts
import EmptyState from '$lib/EmptyState.svelte';
```

The existing imports are `onMount`, `tick`, `getSummary`, `Chart`, `registerables`. Add after them:

```ts
import { onMount, tick } from 'svelte';
import { getSummary } from '$lib/api';
import { Chart, registerables } from 'chart.js';
import EmptyState from '$lib/EmptyState.svelte';
```

- [ ] **Step 2: Replace the empty state block**

Find this block in the template (currently around line 200–203):

```svelte
  {:else if !data || data.totalWeeksLogged === 0}
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 text-center text-gray-400 dark:text-gray-500">
      Pre rok {year} nemáš dosť dát na súmar.
    </div>
```

Replace it with:

```svelte
  {:else if !data || data.totalWeeksLogged === 0}
    <EmptyState
      illustration="summary"
      heading="Zatiaľ nič na zobrazenie"
      subtext="Zaznamenávaj pravidelne a my spravíme analýzu za teba."
      cta={{ label: 'Pokračuj v zapisovaní' }}
    />
```

Note: no `href` on the cta — this renders a soft muted button with no navigation.

- [ ] **Step 3: Verify build**

```bash
npm run build
```
Expected: no errors.

- [ ] **Step 4: Visual check in dev server**

```bash
npm run dev
```

1. Navigate to `/summary`
2. Change the year selector to a year with no data (e.g. 2020)
3. Confirm: magnifying glass illustration appears, heading "Zatiaľ nič na zobrazenie", correct subtext, muted sage "Pokračuj v zapisovaní" button that does NOT navigate anywhere
4. Toggle dark mode — confirm styling holds

- [ ] **Step 5: Commit**

```bash
git add frontend/src/routes/summary/+page.svelte
git commit -m "feat: illustrated empty state on summary page"
```

---

## Self-Review Notes

- Spec requires `transition:fly` ✓ — applied to the card root div in `EmptyState.svelte`
- Spec requires History CTA → `/` ✓ — `href: '/'` passed
- Spec requires Summary CTA → no navigation ✓ — no `href` prop, renders `<button>`
- Spec requires dark mode support ✓ — `dark:bg-gray-800`, `dark:text-gray-300/500`, `dark:bg-sage-900/30` classes applied
- Spec requires `font-display` on heading ✓ — `font-display` Tailwind class maps to Playfair Display (configured in `tailwind.config.js`)
- No placeholders, no TBDs
- Type consistency: `cta` prop defined with `{ label: string; href?: string }` in Task 1 and used identically in Tasks 2 and 3
