<script lang="ts">
  import { onMount } from 'svelte';
  import { getCurrentPollen, refreshPollen, getEntry, saveEntry } from '$lib/api';
  import { SYMPTOM_FIELDS, LEVEL_LABELS, LEVEL_COLORS } from '$lib/constants';

  let pollenData: any[] = [];
  let loading = true;
  let refreshing = false;
  let saving = false;
  let saved = false;
  let error = '';

  // Aktuálny ISO týždeň
  function getISOWeek(d: Date) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return { week, year: date.getUTCFullYear() };
  }

  const { week, year } = getISOWeek(new Date());

  let form: Record<string, any> = {
    sneezing: 0,
    nasal_congestion: 0,
    runny_nose: 0,
    itchy_eyes: 0,
    watery_eyes: 0,
    cough: 0,
    fatigue: 0,
    skin_reaction: 0,
    overall_severity: 0,
    medication_taken: '',
    notes: '',
  };

  onMount(async () => {
    try {
      const [pollen, existingEntry] = await Promise.all([
        getCurrentPollen().catch(() => []),
        getEntry(year, week).catch(() => null),
      ]);
      pollenData = pollen;
      if (existingEntry) {
        form = { ...form, ...existingEntry };
      }
    } catch (e) {
      console.error(e);
    } finally {
      loading = false;
    }
  });

  async function handleRefresh() {
    refreshing = true;
    try {
      pollenData = await refreshPollen();
    } catch (e) {
      console.error(e);
    } finally {
      refreshing = false;
    }
  }

  async function handleSave() {
    saving = true;
    saved = false;
    error = '';
    try {
      await saveEntry({ ...form, week_number: week, year });
      saved = true;
      setTimeout(() => (saved = false), 3000);
    } catch (e: any) {
      error = e.message;
    } finally {
      saving = false;
    }
  }

  function severityLabel(v: number): string {
    return ['Žiadne', 'Minimálne', 'Mierne', 'Stredné', 'Silné', 'Veľmi silné'][v];
  }

  function severityColor(v: number): string {
    return ['#10b981', '#84cc16', '#eab308', '#f59e0b', '#ef4444', '#7c2d12'][v];
  }
</script>

<div class="space-y-6">
  <div class="text-center">
    <h2 class="text-lg font-semibold text-gray-700">Týždeň {week}, {year}</h2>
    <p class="text-sm text-gray-400">Ako sa cítiš tento týždeň?</p>
  </div>

  <!-- Peľová situácia -->
  {#if loading}
    <div class="bg-white rounded-2xl shadow-sm p-6 text-center text-gray-400">
      Načítavam peľové dáta...
    </div>
  {:else if pollenData.length > 0}
    <div class="bg-white rounded-2xl shadow-sm p-5">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide">
          Peľová situácia
        </h3>
        {#if pollenData[0]?.week_number !== week}
          <span class="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
            týždeň {pollenData[0]?.week_number} (predchádzajúci)
          </span>
        {/if}
      </div>
      <div class="space-y-2">
        {#each pollenData.flatMap(d => d.allergens || []) as allergen}
          <div class="flex items-center justify-between">
            <span class="text-sm">{allergen.name_sk}</span>
            <span class="flex items-center gap-2">
              <span class="inline-block w-3 h-3 rounded-full {LEVEL_COLORS[allergen.level] || 'bg-gray-300'}"></span>
              <span class="text-xs text-gray-500">{LEVEL_LABELS[allergen.level] || allergen.level}</span>
            </span>
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <div class="bg-amber-50 rounded-2xl p-4 text-sm text-amber-700 flex items-center justify-between gap-3">
      <span>Peľové dáta pre tento týždeň ešte nie sú k dispozícii.</span>
      <button
        on:click={handleRefresh}
        disabled={refreshing}
        class="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg bg-amber-200 hover:bg-amber-300 disabled:opacity-50 transition-colors"
      >
        {refreshing ? 'Načítavam...' : 'Načítať teraz'}
      </button>
    </div>
  {/if}

  <!-- Formulár symptómov -->
  <div class="bg-white rounded-2xl shadow-sm p-5 space-y-5">
    <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide">
      Tvoje symptómy
    </h3>

    <!-- Celková intenzita -->
    <div>
      <div class="flex justify-between items-center mb-2">
        <span class="font-medium">Celková intenzita</span>
        <span
          class="text-sm font-semibold px-2 py-0.5 rounded-full"
          style="color: {severityColor(form.overall_severity)}; background: {severityColor(form.overall_severity)}20"
        >
          {severityLabel(form.overall_severity)}
        </span>
      </div>
      <input
        type="range"
        min="0"
        max="5"
        bind:value={form.overall_severity}
        class="w-full accent-emerald-600"
      />
      <div class="flex justify-between text-xs text-gray-400 mt-1">
        <span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
      </div>
    </div>

    <!-- Jednotlivé symptómy -->
    {#each SYMPTOM_FIELDS as field}
      <div>
        <div class="flex justify-between items-center mb-1">
          <span class="text-sm">{field.icon} {field.label}</span>
          <span class="text-xs text-gray-400">{form[field.key]}/5</span>
        </div>
        <input
          type="range"
          min="0"
          max="5"
          bind:value={form[field.key]}
          class="w-full accent-emerald-600 h-2"
        />
      </div>
    {/each}

    <!-- Lieky -->
    <div>
      <label for="medication" class="text-sm font-medium block mb-1">Lieky</label>
      <input
        id="medication"
        type="text"
        bind:value={form.medication_taken}
        placeholder="Napr. Cetirizín, Flonase..."
        class="w-full border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </div>

    <!-- Poznámky -->
    <div>
      <label for="notes" class="text-sm font-medium block mb-1">Poznámky</label>
      <textarea
        id="notes"
        bind:value={form.notes}
        placeholder="Čokoľvek relevantné k tomuto týždňu..."
        rows="3"
        class="w-full border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
      ></textarea>
    </div>

    {#if error}
      <p class="text-red-500 text-sm">{error}</p>
    {/if}

    <button
      on:click={handleSave}
      disabled={saving}
      class="w-full py-3 rounded-xl font-medium text-white transition-colors
        {saved ? 'bg-green-500' : 'bg-emerald-600 hover:bg-emerald-700'} disabled:opacity-50"
    >
      {#if saving}
        Ukladám...
      {:else if saved}
        Uložené!
      {:else}
        Uložiť záznam
      {/if}
    </button>
  </div>
</div>
