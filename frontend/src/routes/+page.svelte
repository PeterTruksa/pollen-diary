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
  let isExisting = false;
  let draftLoaded = false;
  let prevWeekSeverity: number | null = null;

  // Aktualny ISO tyzden
  function getISOWeek(d: Date) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return { week, year: date.getUTCFullYear() };
  }

  const { week, year } = getISOWeek(new Date());
  const draftKey = `pollen-diary-draft-${year}-${week}`;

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

  // Calculate previous week/year
  function getPrevWeek(w: number, y: number): { week: number; year: number } {
    if (w > 1) return { week: w - 1, year: y };
    return { week: 52, year: y - 1 };
  }

  const prev = getPrevWeek(week, year);

  onMount(async () => {
    try {
      const [pollen, existingEntry, prevEntry] = await Promise.all([
        getCurrentPollen().catch(() => []),
        getEntry(year, week).catch(() => null),
        getEntry(prev.year, prev.week).catch(() => null),
      ]);
      pollenData = pollen;

      if (prevEntry && prevEntry.overall_severity !== undefined) {
        prevWeekSeverity = prevEntry.overall_severity;
      }

      if (existingEntry) {
        form = { ...form, ...existingEntry };
        isExisting = true;
      } else {
        // Try loading draft from localStorage
        try {
          const draft = localStorage.getItem(draftKey);
          if (draft) {
            form = { ...form, ...JSON.parse(draft) };
            draftLoaded = true;
          }
        } catch (_) {
          // ignore parse errors
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      loading = false;
    }
  });

  // Auto-save draft to localStorage on form change (only when not existing)
  $: if (!loading && !isExisting) {
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        sneezing: form.sneezing,
        nasal_congestion: form.nasal_congestion,
        runny_nose: form.runny_nose,
        itchy_eyes: form.itchy_eyes,
        watery_eyes: form.watery_eyes,
        cough: form.cough,
        fatigue: form.fatigue,
        skin_reaction: form.skin_reaction,
        overall_severity: form.overall_severity,
        medication_taken: form.medication_taken,
        notes: form.notes,
      }));
    } catch (_) {
      // localStorage full or unavailable
    }
  }

  function dismissDraft() {
    draftLoaded = false;
  }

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
      isExisting = true;
      draftLoaded = false;
      // Clear draft after successful save
      try { localStorage.removeItem(draftKey); } catch (_) {}
      setTimeout(() => (saved = false), 3000);
    } catch (e: any) {
      error = e.message;
    } finally {
      saving = false;
    }
  }

  async function quickNoSymptoms() {
    form.sneezing = 0;
    form.nasal_congestion = 0;
    form.runny_nose = 0;
    form.itchy_eyes = 0;
    form.watery_eyes = 0;
    form.cough = 0;
    form.fatigue = 0;
    form.skin_reaction = 0;
    form.overall_severity = 0;
    form.medication_taken = '';
    form.notes = '';
    await handleSave();
  }

  function severityLabel(v: number): string {
    return ['Žiadne', 'Minimálne', 'Mierne', 'Stredné', 'Silné', 'Veľmi silné'][v];
  }

  function severityColor(v: number): string {
    return ['#5a7a5a', '#84cc16', '#eab308', '#f59e0b', '#d4603a', '#8b3a2a'][v];
  }

  function severityInterpretation(v: number): string {
    return ['Žiadne príznaky', 'Minimálne príznaky', 'Mierne príznaky', 'Stredné príznaky', 'Silné príznaky', 'Veľmi silné príznaky'][v];
  }
</script>

<div class="space-y-6">
  <div class="text-center">
    <h2 class="text-lg font-semibold text-gray-700 dark:text-gray-300">Týždeň {week}, {year}</h2>
    <p class="text-sm text-gray-400 dark:text-gray-500">Ako sa cítiš tento týždeň?</p>
  </div>

  <!-- Last week reference -->
  {#if prevWeekSeverity !== null}
    <div class="flex justify-center">
      <span
        class="text-xs font-medium px-3 py-1 rounded-full"
        style="color: {severityColor(prevWeekSeverity)}; background: {severityColor(prevWeekSeverity)}20"
      >
        Minulý týždeň: intenzita {prevWeekSeverity}/5
      </span>
    </div>
  {/if}

  <!-- Draft loaded banner -->
  {#if draftLoaded}
    <div class="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl p-3 text-sm text-blue-700 dark:text-blue-400">
      <span>Načítaný koncept — neuložené zmeny z predchádzajúcej návštevy</span>
      <button
        on:click={dismissDraft}
        class="shrink-0 ml-2 text-blue-400 hover:text-blue-600 dark:hover:text-blue-300"
        aria-label="Zavrieť oznámenie o koncepte"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  {/if}

  <!-- Peľová situácia -->
  {#if loading}
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-6 text-center text-gray-400 dark:text-gray-500">
      Načítavam peľové dáta...
    </div>
  {:else if pollenData.length > 0}
    <div class="bg-sage-50 dark:bg-sage-900/20 rounded-2xl shadow-sm p-5 border-l-4 border-sage-400 dark:border-sage-600">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
          Peľová situácia
        </h3>
        {#if pollenData[0]?.week_number !== week}
          <span class="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-2 py-0.5 rounded-full">
            týždeň {pollenData[0]?.week_number} (predchádzajúci)
          </span>
        {/if}
      </div>
      <div class="space-y-2">
        {#each pollenData.flatMap(d => d.allergens || []) as allergen}
          <div class="flex items-center justify-between">
            <span class="text-sm dark:text-gray-300">{allergen.name_sk}</span>
            <span class="flex items-center gap-2">
              <span class="inline-block w-3 h-3 rounded-full {LEVEL_COLORS[allergen.level] || 'bg-gray-300'}"></span>
              <span class="text-xs text-gray-500 dark:text-gray-400">{LEVEL_LABELS[allergen.level] || allergen.level}</span>
            </span>
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <div class="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-4 text-sm text-amber-700 dark:text-amber-400 flex items-center justify-between gap-3">
      <span>Peľové dáta pre tento týždeň ešte nie sú k dispozícii.</span>
      <button
        on:click={handleRefresh}
        disabled={refreshing}
        class="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg bg-amber-200 dark:bg-amber-800 hover:bg-amber-300 dark:hover:bg-amber-700 disabled:opacity-50 transition-colors"
        aria-label="Načítať peľové dáta"
      >
        {refreshing ? 'Načítavam...' : 'Načítať teraz'}
      </button>
    </div>
  {/if}

  <!-- Quick action: no symptoms this week -->
  {#if !loading && !isExisting}
    <button
      on:click={quickNoSymptoms}
      disabled={saving}
      class="w-full py-3 rounded-xl font-medium text-sage-700 dark:text-sage-400 border-2 border-sage-300 dark:border-sage-700 bg-sage-50 dark:bg-sage-900/20 hover:bg-sage-100 dark:hover:bg-sage-900/30 disabled:opacity-50 transition-colors text-sm"
      aria-label="Zaznamenať týždeň bez symptómov"
    >
      <svg class="w-5 h-5 inline-block mr-1 -mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
      </svg>
      Tento týždeň som bez symptómov
    </button>
  {/if}

  <!-- Section label -->
  <p class="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Tvoje symptómy tento týždeň</p>

  <!-- Formulár symptómov -->
  <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-5">

    <!-- Edit vs. New indicator -->
    <div class="flex justify-end">
      {#if isExisting}
        <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-700">
          Upravuješ záznam z tohto týždňa
        </span>
      {:else}
        <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-50 dark:bg-gray-700 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-600">
          + Nový záznam
        </span>
      {/if}
    </div>

    <!-- Celková intenzita -->
    <div>
      <div class="flex justify-between items-center mb-2">
        <span class="font-medium dark:text-gray-200">Celková intenzita</span>
        <span
          class="text-sm font-semibold px-2 py-0.5 rounded-full"
          style="color: {severityColor(form.overall_severity)}; background: {severityColor(form.overall_severity)}20"
        >
          {severityLabel(form.overall_severity)}
        </span>
      </div>
      <div
        class="flex gap-1.5"
        role="group"
        aria-label="Celková intenzita: {form.overall_severity}/5"
      >
        {#each [0, 1, 2, 3, 4, 5] as val}
          <button
            on:click={() => { form.overall_severity = val; }}
            class="flex-1 h-10 rounded-lg text-sm font-semibold transition-all duration-150
              {form.overall_severity === val
                ? 'text-white shadow-md scale-105'
                : 'bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:scale-105'}"
            style={form.overall_severity === val ? `background-color: ${severityColor(val)}` : ''}
            aria-label="Intenzita {val}"
            aria-pressed={form.overall_severity === val}
          >
            {val}
          </button>
        {/each}
      </div>
      <p class="text-xs text-center mt-1.5" style="color: {severityColor(form.overall_severity)}">
        {severityInterpretation(form.overall_severity)}
      </p>
    </div>

    <!-- Jednotlivé symptómy -->
    {#each SYMPTOM_FIELDS as field}
      <div>
        <div class="flex justify-between items-center mb-1.5">
          <span class="text-sm dark:text-gray-300">{field.icon} {field.label}</span>
          <span class="text-xs text-gray-400 dark:text-gray-500">{form[field.key]}/5</span>
        </div>
        <div
          class="flex gap-1.5"
          role="group"
          aria-label="{field.label}: {form[field.key]}/5"
        >
          {#each [0, 1, 2, 3, 4, 5] as val}
            <button
              on:click={() => { form[field.key] = val; }}
              class="flex-1 h-9 rounded-lg text-sm font-semibold transition-all duration-150
                {form[field.key] === val
                  ? 'text-white shadow-md scale-105'
                  : 'bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:scale-105'}"
              style={form[field.key] === val ? `background-color: ${severityColor(val)}` : ''}
              aria-label="{field.label} {val}"
              aria-pressed={form[field.key] === val}
            >
              {val}
            </button>
          {/each}
        </div>
      </div>
    {/each}

    <!-- Lieky -->
    <div>
      <label for="medication" class="text-sm font-medium block mb-1 dark:text-gray-200">Lieky</label>
      <input
        id="medication"
        type="text"
        bind:value={form.medication_taken}
        placeholder="Napr. Cetirizín, Flonase..."
        class="w-full border dark:border-gray-600 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
      />
    </div>

    <!-- Poznámky -->
    <div>
      <label for="notes" class="text-sm font-medium block mb-1 dark:text-gray-200">Poznámky</label>
      <textarea
        id="notes"
        bind:value={form.notes}
        placeholder="Čokoľvek relevantné k tomuto týždňu..."
        rows="3"
        class="w-full border dark:border-gray-600 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 resize-none bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
      ></textarea>
    </div>

    {#if error}
      <div class="flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl p-3 text-sm text-red-700 dark:text-red-400">
        <span class="shrink-0 text-base">&#9888;&#65039;</span>
        <span>{error}</span>
      </div>
    {/if}

    <button
      on:click={handleSave}
      disabled={saving}
      class="w-full py-3 rounded-xl font-medium text-white transition-all duration-200
        {saved ? 'bg-green-500 scale-[1.02]' : 'bg-sage-600 hover:bg-sage-700 active:scale-95'} disabled:opacity-50"
      aria-label={saving ? 'Ukladám záznam' : saved ? 'Záznam uložený' : 'Uložiť záznam'}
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
