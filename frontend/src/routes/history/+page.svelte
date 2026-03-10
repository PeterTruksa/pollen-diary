<script lang="ts">
  import { onMount } from 'svelte';
  import { getEntries, getPollenYear } from '$lib/api';
  import { LEVEL_COLORS, LEVEL_LABELS } from '$lib/constants';

  const currentYear = new Date().getFullYear();
  let year = currentYear;
  let entries: any[] = [];
  let pollenData: any[] = [];
  let loading = true;

  async function loadData() {
    loading = true;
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
    if (v === 0) return 'bg-gray-100';
    if (v <= 1) return 'bg-lime-200';
    if (v <= 2) return 'bg-yellow-200';
    if (v <= 3) return 'bg-amber-300';
    if (v <= 4) return 'bg-red-300';
    return 'bg-red-600 text-white';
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
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <h2 class="text-lg font-semibold text-gray-700">História záznamov</h2>
    <div class="flex items-center gap-2">
      <button
        on:click={() => year--}
        class="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm"
      >&lt;</button>
      <span class="font-medium">{year}</span>
      <button
        on:click={() => { if (year < currentYear) year++; }}
        disabled={year >= currentYear}
        class="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm disabled:opacity-30"
      >&gt;</button>
    </div>
  </div>

  {#if loading}
    <div class="text-center text-gray-400 py-12">Načítavam...</div>
  {:else if entries.length === 0}
    <div class="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-400">
      Pre rok {year} nemáš žiadne záznamy.
    </div>
  {:else}
    <div class="space-y-2">
      {#each entries as entry}
        <div class="bg-white rounded-xl shadow-sm p-4">
          <div class="flex items-center justify-between mb-2">
            <span class="font-medium text-sm">Týždeň {entry.week_number}</span>
            <span class="text-xs px-2 py-1 rounded-full {severityColor(entry.overall_severity)}">
              Intenzita: {entry.overall_severity}/5
            </span>
          </div>

          {#if getTopAllergens(entry.week_number)}
            <div class="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-1.5 mb-2">
              Zvýšené: {getTopAllergens(entry.week_number)}
            </div>
          {/if}

          {#if entry.medication_taken}
            <div class="text-xs text-gray-500">
              Lieky: {entry.medication_taken}
            </div>
          {/if}

          {#if entry.notes}
            <div class="text-xs text-gray-400 mt-1 italic">
              {entry.notes}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
