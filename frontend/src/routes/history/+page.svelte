<script lang="ts">
  import { onMount } from 'svelte';
  import { getEntries, getPollenYear } from '$lib/api';
  import { LEVEL_COLORS, LEVEL_LABELS, SYMPTOM_FIELDS } from '$lib/constants';
  import EmptyState from '$lib/EmptyState.svelte';

  const currentYear = new Date().getFullYear();
  let year = currentYear;
  let entries: any[] = [];
  let pollenData: any[] = [];
  let loading = true;
  let expandedWeek: number | null = null;

  async function loadData() {
    loading = true;
    expandedWeek = null;
    try {
      const [e, p] = await Promise.all([
        getEntries(year).catch(() => []),
        getPollenYear(year).catch(() => []),
      ]);
      entries = e;
      pollenData = p;
    } finally {
      loading = false;
    }
  }

  onMount(loadData);

  $: if (year) loadData();

  function severityColor(v: number): string {
    if (v === 0) return 'bg-gray-100 dark:bg-gray-700';
    if (v <= 1) return 'bg-lime-200 dark:bg-lime-800';
    if (v <= 2) return 'bg-yellow-200 dark:bg-yellow-800';
    if (v <= 3) return 'bg-amber-300 dark:bg-amber-700';
    if (v <= 4) return 'bg-red-300 dark:bg-red-700';
    return 'bg-red-600 text-white';
  }

  function severityHexColor(v: number): string {
    return ['#e5e7eb', '#d9f99d', '#fef08a', '#fcd34d', '#fca5a5', '#dc2626'][Math.min(v, 5)];
  }

  function getPollenForWeek(week: number) {
    return pollenData
      .filter((p) => p.week_number === week)
      .flatMap((p) => p.allergens || []);
  }

  function getTopAllergens(week: number): string {
    const allergens = getPollenForWeek(week);
    const high = allergens.filter((a: any) => a.index >= 3);
    if (high.length === 0) return '';
    return high.map((a: any) => a.name_sk).join(', ');
  }

  function toggleExpand(weekNumber: number) {
    expandedWeek = expandedWeek === weekNumber ? null : weekNumber;
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <h2 class="text-lg font-semibold text-gray-700 dark:text-gray-300">História záznamov</h2>
    <div class="flex items-center gap-2">
      <button
        on:click={() => year--}
        class="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-sm flex items-center justify-center dark:text-gray-300"
        aria-label="Predchádzajúci rok"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
        </svg>
      </button>
      <span class="font-medium dark:text-gray-200">{year}</span>
      <button
        on:click={() => { if (year < currentYear) year++; }}
        disabled={year >= currentYear}
        class="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-sm disabled:opacity-30 flex items-center justify-center dark:text-gray-300"
        aria-label="Nasledujúci rok"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
      </button>
    </div>
  </div>

  {#if loading}
    <div class="text-center text-gray-400 dark:text-gray-500 py-12">Načítavam...</div>
  {:else if entries.length === 0}
    <EmptyState
      illustration="history"
      heading="Zatiaľ žiadne záznamy"
      subtext="Pre rok {year} ešte nemáš žiadny týždenný záznam."
      cta={{ label: 'Pridať prvý záznam →', href: '/' }}
    />
  {:else}
    <!-- Severity Heatmap Strip -->
    <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4">
      <p class="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Prehľad intenzity</p>
      <div class="flex gap-0.5 flex-wrap" aria-label="Tepelná mapa intenzity za rok {year}">
        {#each entries as entry}
          <div
            class="w-6 h-6 rounded-sm flex items-center justify-center text-[9px] font-medium"
            style="background-color: {severityHexColor(entry.overall_severity)}"
            title="Týždeň {entry.week_number}: intenzita {entry.overall_severity}/5"
            aria-label="Týždeň {entry.week_number}: intenzita {entry.overall_severity}/5"
          >
            {entry.week_number}
          </div>
        {/each}
      </div>
    </div>

    <!-- Entry Cards -->
    <div class="space-y-2">
      {#each entries as entry}
        <button
          class="w-full text-left bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-750"
          on:click={() => toggleExpand(entry.week_number)}
          aria-expanded={expandedWeek === entry.week_number}
          aria-label="Týždeň {entry.week_number}, intenzita {entry.overall_severity} z 5"
        >
          <div class="flex items-center justify-between mb-1">
            <span class="font-medium text-sm dark:text-gray-200">Týždeň {entry.week_number}</span>
            <div class="flex items-center gap-2">
              <span class="text-xs px-2 py-1 rounded-full {severityColor(entry.overall_severity)}">
                Intenzita: {entry.overall_severity}/5
              </span>
              <svg
                class="w-4 h-4 text-gray-400 dark:text-gray-500 transition-transform {expandedWeek === entry.week_number ? 'rotate-180' : ''}"
                fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </div>
          </div>

          {#if getTopAllergens(entry.week_number)}
            <div class="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg px-3 py-1.5 mb-2">
              Zvýšené: {getTopAllergens(entry.week_number)}
            </div>
          {/if}

          {#if entry.medication_taken}
            <div class="text-xs text-gray-500 dark:text-gray-400">
              Lieky: {entry.medication_taken}
            </div>
          {/if}

          {#if entry.notes}
            <div class="text-xs text-gray-400 dark:text-gray-500 mt-1 italic">
              {entry.notes}
            </div>
          {/if}
        </button>

        <!-- Expanded detail -->
        {#if expandedWeek === entry.week_number}
          <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 ml-2 border-l-4 border-sage-400 dark:border-sage-600">
            <p class="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Detail symptómov</p>
            <div class="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {#each SYMPTOM_FIELDS as field}
                <div class="flex items-center justify-between text-sm">
                  <span class="text-gray-600 dark:text-gray-400">{field.icon} {field.label}</span>
                  <span class="font-medium text-gray-800 dark:text-gray-200">{entry[field.key] ?? 0}/5</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      {/each}
    </div>
  {/if}
</div>
