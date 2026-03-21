<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { getSummary } from '$lib/api';
  import { Chart, registerables } from 'chart.js';

  Chart.register(...registerables);

  const currentYear = new Date().getFullYear();
  let year = currentYear;
  let data: any = null;
  let loading = true;
  let error = '';
  let timelineCanvas: HTMLCanvasElement;
  let symptomsCanvas: HTMLCanvasElement;
  let timelineChart: Chart | null = null;
  let symptomsChart: Chart | null = null;

  async function loadData() {
    loading = true;
    error = '';
    try {
      data = await getSummary(year);
    } catch (e: any) {
      error = e.message;
      data = null;
    } finally {
      loading = false;
      await tick();
      renderCharts();
    }
  }

  function renderCharts() {
    if (!data || data.totalWeeksLogged === 0) return;
    renderTimelineChart();
    renderSymptomsChart();
  }

  function renderTimelineChart() {
    if (!timelineCanvas || !data?.weeks) return;
    timelineChart?.destroy();

    const weeks = data.weeks.filter((w: any) => w.symptoms || w.pollen.length > 0);
    const labels = weeks.map((w: any) => `T${w.week}`);
    const severityData = weeks.map((w: any) => w.symptoms?.overall_severity ?? null);
    const pollenData = weeks.map((w: any) => {
      if (!w.pollen || w.pollen.length === 0) return null;
      return Math.max(...w.pollen.map((a: any) => a.index));
    });

    timelineChart = new Chart(timelineCanvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Intenzita symptómov',
            data: severityData,
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            fill: true,
            tension: 0.3,
            spanGaps: true,
          },
          {
            label: 'Max. peľový index',
            data: pollenData,
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.1)',
            fill: true,
            tension: 0.3,
            borderDash: [5, 5],
            spanGaps: true,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        },
        scales: {
          y: { min: 0, max: 5, ticks: { stepSize: 1 } },
          x: { ticks: { maxTicksLimit: 12, font: { size: 10 } } },
        },
      },
    });
  }

  function renderSymptomsChart() {
    if (!symptomsCanvas || !data?.symptomTotals) return;
    symptomsChart?.destroy();

    const top = data.symptomTotals.slice(0, 6);
    const colors = [
      'rgba(16, 185, 129, 0.7)', 'rgba(59, 130, 246, 0.7)',
      'rgba(245, 158, 11, 0.7)', 'rgba(239, 68, 68, 0.7)',
      'rgba(139, 92, 246, 0.7)', 'rgba(236, 72, 153, 0.7)',
    ];

    symptomsChart = new Chart(symptomsCanvas, {
      type: 'bar',
      data: {
        labels: top.map((s: any) => s.label),
        datasets: [{
          label: 'Priemerná intenzita',
          data: top.map((s: any) => s.avg),
          backgroundColor: colors.slice(0, top.length),
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: { x: { min: 0, max: 5, ticks: { stepSize: 1 } } },
      },
    });
  }

  onMount(loadData);
  $: if (year) loadData();

  function verdictLabel(v: string): string {
    return { likely: 'Pravdepodobne ÁNO', possible: 'Možno', unlikely: 'Pravdepodobne NIE' }[v] || v;
  }

  function verdictColor(v: string): string {
    return {
      likely: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/20',
      possible: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/20',
      unlikely: 'text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-900/20',
    }[v] || 'text-gray-600 bg-gray-50 dark:text-gray-400 dark:bg-gray-700';
  }

  function severityColor(v: number): string {
    return ['#10b981', '#84cc16', '#eab308', '#f59e0b', '#ef4444', '#7c2d12'][Math.round(v)] || '#10b981';
  }

  function severityInterpretation(v: number): string {
    const labels = ['Žiadne príznaky', 'Minimálne príznaky', 'Mierne príznaky', 'Stredné príznaky', 'Silné príznaky', 'Veľmi silné príznaky'];
    return labels[Math.round(v)] || '';
  }

  function exportCSV() {
    if (!data?.weeks) return;
    const header = 'Týždeň,Celková intenzita,Kýchanie,Upchatý nos,Tečúci nos,Svrbenie očí,Slzenie,Kašeľ,Únava,Kožné prejavy,Lieky,Poznámky,Peľové alergény\n';
    const rows = data.weeks
      .map((w: any) => {
        const s = w.symptoms;
        const p = w.pollen.map((a: any) => `${a.name_sk}(${a.index})`).join('; ');
        if (!s) return `${w.week},,,,,,,,,,,${p}`;
        return `${w.week},${s.overall_severity},${s.sneezing},${s.nasal_congestion},${s.runny_nose},${s.itchy_eyes},${s.watery_eyes},${s.cough},${s.fatigue},${s.skin_reaction},"${s.medication_taken || ''}","${s.notes || ''}","${p}"`;
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `pelovy-dennik-${year}.csv`;
    link.click();
  }
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <h2 class="text-lg font-semibold text-gray-700 dark:text-gray-300">Ročný súmar</h2>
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
  {:else if error}
    <div class="flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl p-3 text-sm text-red-700 dark:text-red-400">
      <span class="shrink-0 text-base">&#9888;&#65039;</span>
      <span>{error}</span>
    </div>
  {:else if !data || data.totalWeeksLogged === 0}
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 text-center text-gray-400 dark:text-gray-500">
      Pre rok {year} nemáš dosť dát na súmar.
    </div>
  {:else}
    <!-- Hero Metric: Average Severity -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-6 text-center">
      <p class="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Priemerná intenzita</p>
      <div class="text-5xl font-bold" style="color: {severityColor(data.avgSeverity)}">
        {data.avgSeverity}
      </div>
      <p class="text-sm mt-1" style="color: {severityColor(data.avgSeverity)}">
        {severityInterpretation(data.avgSeverity)}
      </p>
    </div>

    <!-- Štatistiky -->
    <div class="grid grid-cols-3 gap-3">
      <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 text-center">
        <div class="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{data.totalWeeksLogged}</div>
        <div class="text-xs text-gray-400 dark:text-gray-500">Zaznamenaných týždňov</div>
      </div>
      <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 text-center">
        <div class="text-2xl font-bold text-amber-600 dark:text-amber-400">{data.weeksWithSymptoms}</div>
        <div class="text-xs text-gray-400 dark:text-gray-500">So symptómami</div>
      </div>
      {#if data.worstWeek}
        <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 text-center">
          <div class="text-2xl font-bold text-red-600 dark:text-red-400">T{data.worstWeek.week}</div>
          <div class="text-xs text-gray-400 dark:text-gray-500">Najhoršia ({data.worstWeek.severity}/5)</div>
        </div>
      {/if}
    </div>

    <!-- Časová os: symptómy vs. peľ -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Symptómy vs. peľ v čase</h3>
      <!-- svelte-ignore a11y-missing-attribute -->
      <div role="img" aria-label="Čiarový graf zobrazujúci intenzitu symptómov a peľový index počas týždňov v roku {year}">
        <canvas bind:this={timelineCanvas}></canvas>
      </div>
    </div>

    <!-- Top symptómy -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Najčastejšie symptómy</h3>
      <!-- svelte-ignore a11y-missing-attribute -->
      <div role="img" aria-label="Stĺpcový graf zobrazujúci najčastejšie symptómy zoradené podľa priemernej intenzity v roku {year}">
        <canvas bind:this={symptomsCanvas} style="max-height: 200px;"></canvas>
      </div>
    </div>

    <!-- Korelačná analýza -->
    {#if data.correlations && data.correlations.length > 0}
      <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
        <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
          Korelačná analýza: Reaguješ na...?
        </h3>
        <div class="space-y-3">
          {#each data.correlations as corr}
            <div class="border dark:border-gray-700 rounded-xl p-3">
              <div class="flex items-center justify-between mb-1">
                <span class="font-medium text-sm dark:text-gray-200">{corr.allergen_sk}</span>
                <span class="text-xs px-2 py-0.5 rounded-full {verdictColor(corr.verdict)}">
                  {verdictLabel(corr.verdict)}
                </span>
              </div>
              <div class="text-xs text-gray-400 dark:text-gray-500">
                Korelácia: {corr.correlation} | Intenzita pri vysokom peli: {corr.avg_severity_when_high}/5 | Pri nízkom: {corr.avg_severity_when_low}/5
              </div>
            </div>
          {/each}
        </div>
        <p class="text-xs text-gray-400 dark:text-gray-500 mt-3">
          Korelácia &gt; 0.6 = pravdepodobná alergia. Odporúčame konzultáciu s alergológom.
        </p>
      </div>
    {/if}

    <!-- Export -->
    <button
      on:click={exportCSV}
      class="w-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 py-3 rounded-xl font-medium hover:bg-gray-200 dark:hover:bg-gray-600"
      aria-label="Exportovať dáta do CSV súboru pre lekára"
    >
      Exportovať CSV pre lekára
    </button>
  {/if}
</div>
