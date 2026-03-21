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
    return ['Ziadne', 'Minimalne', 'Mierne', 'Stredne', 'Silne', 'Velmi silne'][v];
  }

  function severityColor(v: number): string {
    return ['#10b981', '#84cc16', '#eab308', '#f59e0b', '#ef4444', '#7c2d12'][v];
  }

  function severityInterpretation(v: number): string {
    return ['Ziadne priznaky', 'Minimalne priznaky', 'Mierne priznaky', 'Stredne priznaky', 'Silne priznaky', 'Velmi silne priznaky'][v];
  }
</script>

<div class="space-y-6">
  <div class="text-center">
    <h2 class="text-lg font-semibold text-gray-700">Tyzden {week}, {year}</h2>
    <p class="text-sm text-gray-400">Ako sa citis tento tyzden?</p>
  </div>

  <!-- Last week reference -->
  {#if prevWeekSeverity !== null}
    <div class="flex justify-center">
      <span
        class="text-xs font-medium px-3 py-1 rounded-full"
        style="color: {severityColor(prevWeekSeverity)}; background: {severityColor(prevWeekSeverity)}20"
      >
        Minuly tyzden: intenzita {prevWeekSeverity}/5
      </span>
    </div>
  {/if}

  <!-- Draft loaded banner -->
  {#if draftLoaded}
    <div class="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm text-blue-700">
      <span>Nacitany koncept -- neulozene zmeny z predchadzajucej navstevy</span>
      <button
        on:click={dismissDraft}
        class="shrink-0 ml-2 text-blue-400 hover:text-blue-600"
        aria-label="Zavriet oznamenie o koncepte"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  {/if}

  <!-- Pelova situacia -->
  {#if loading}
    <div class="bg-white rounded-2xl shadow-sm p-6 text-center text-gray-400">
      Nacitavam pelove data...
    </div>
  {:else if pollenData.length > 0}
    <div class="bg-emerald-50 rounded-2xl shadow-sm p-5 border-l-4 border-emerald-400">
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide">
          Pelova situacia
        </h3>
        {#if pollenData[0]?.week_number !== week}
          <span class="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
            tyzden {pollenData[0]?.week_number} (predchadzajuci)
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
      <span>Pelove data pre tento tyzden este nie su k dispozicii.</span>
      <button
        on:click={handleRefresh}
        disabled={refreshing}
        class="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg bg-amber-200 hover:bg-amber-300 disabled:opacity-50 transition-colors"
        aria-label="Nacitat pelove data"
      >
        {refreshing ? 'Nacitavam...' : 'Nacitat teraz'}
      </button>
    </div>
  {/if}

  <!-- Quick action: no symptoms this week -->
  {#if !loading && !isExisting}
    <button
      on:click={quickNoSymptoms}
      disabled={saving}
      class="w-full py-3 rounded-xl font-medium text-emerald-700 border-2 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 transition-colors text-sm"
      aria-label="Zaznamenat tyzden bez symptomov"
    >
      <svg class="w-5 h-5 inline-block mr-1 -mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
      </svg>
      Tento tyzden som bez symptomov
    </button>
  {/if}

  <!-- Section label -->
  <p class="text-xs font-semibold text-gray-400 uppercase tracking-wide">Tvoje symptomy tento tyzden</p>

  <!-- Formular symptomov -->
  <div class="bg-white rounded-2xl shadow-sm p-5 space-y-5">

    <!-- Edit vs. New indicator -->
    <div class="flex justify-end">
      {#if isExisting}
        <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-200">
          Upravujes zaznam z tohto tyzdna
        </span>
      {:else}
        <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-50 text-gray-500 border border-gray-200">
          + Novy zaznam
        </span>
      {/if}
    </div>

    <!-- Celkova intenzita -->
    <div>
      <div class="flex justify-between items-center mb-2">
        <span class="font-medium">Celkova intenzita</span>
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
        aria-label="Celkova intenzita: {form.overall_severity}/5"
      >
        {#each [0, 1, 2, 3, 4, 5] as val}
          <button
            on:click={() => { form.overall_severity = val; }}
            class="flex-1 h-10 rounded-lg text-sm font-medium transition-colors
              {form.overall_severity === val
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-gray-500 border border-gray-200 hover:border-gray-300'}"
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

    <!-- Jednotlive symptomy -->
    {#each SYMPTOM_FIELDS as field}
      <div>
        <div class="flex justify-between items-center mb-1.5">
          <span class="text-sm">{field.icon} {field.label}</span>
          <span class="text-xs text-gray-400">{form[field.key]}/5</span>
        </div>
        <div
          class="flex gap-1.5"
          role="group"
          aria-label="{field.label}: {form[field.key]}/5"
        >
          {#each [0, 1, 2, 3, 4, 5] as val}
            <button
              on:click={() => { form[field.key] = val; }}
              class="flex-1 h-9 rounded-lg text-sm font-medium transition-colors
                {form[field.key] === val
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-gray-500 border border-gray-200 hover:border-gray-300'}"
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
      <label for="medication" class="text-sm font-medium block mb-1">Lieky</label>
      <input
        id="medication"
        type="text"
        bind:value={form.medication_taken}
        placeholder="Napr. Cetirizin, Flonase..."
        class="w-full border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </div>

    <!-- Poznamky -->
    <div>
      <label for="notes" class="text-sm font-medium block mb-1">Poznamky</label>
      <textarea
        id="notes"
        bind:value={form.notes}
        placeholder="Cokolvek relevantne k tomuto tyzdnu..."
        rows="3"
        class="w-full border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
      ></textarea>
    </div>

    {#if error}
      <div class="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
        <span class="shrink-0 text-base">&#9888;&#65039;</span>
        <span>{error}</span>
      </div>
    {/if}

    <button
      on:click={handleSave}
      disabled={saving}
      class="w-full py-3 rounded-xl font-medium text-white transition-colors
        {saved ? 'bg-green-500' : 'bg-emerald-600 hover:bg-emerald-700'} disabled:opacity-50"
      aria-label={saving ? 'Ukladam zaznam' : saved ? 'Zaznam ulozeny' : 'Ulozit zaznam'}
    >
      {#if saving}
        Ukladam...
      {:else if saved}
        Ulozene!
      {:else}
        Ulozit zaznam
      {/if}
    </button>
  </div>
</div>
