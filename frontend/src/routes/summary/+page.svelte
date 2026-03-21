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
            label: 'Intenzita symptomov',
            data: severityData,
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            fill: true,
            tension: 0.3,
            spanGaps: true,
          },
          {
            label: 'Max. pelovy index',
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
          label: 'Priemerna intenzita',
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
    return { likely: 'Pravdepodobne ANO', possible: 'Mozno', unlikely: 'Pravdepodobne NIE' }[v] || v;
  }

  function verdictColor(v: string): string {
    return {
      likely: 'text-red-600 bg-red-50',
      possible: 'text-amber-600 bg-amber-50',
      unlikely: 'text-green-600 bg-green-50',
    }[v] || 'text-gray-600 bg-gray-50';
  }

  function severityColor(v: number): string {
    return ['#10b981', '#84cc16', '#eab308', '#f59e0b', '#ef4444', '#7c2d12'][Math.round(v)] || '#10b981';
  }

  function severityInterpretation(v: number): string {
    const labels = ['Ziadne priznaky', 'Minimalne priznaky', 'Mierne priznaky', 'Stredne priznaky', 'Silne priznaky', 'Velmi silne priznaky'];
    return labels[Math.round(v)] || '';
  }

  function exportCSV() {
    if (!data?.weeks) return;
    const header = 'Tyzden,Celkova intenzita,Kychanie,Upchaty nos,Tecuci nos,Svrbenie oci,Slzenie,Kasel,Unava,Kozne prejavy,Lieky,Poznamky,Pelove alergeny\n';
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
    <h2 class="text-lg font-semibold text-gray-700">Rocny sumar</h2>
    <div class="flex items-center gap-2">
      <button
        on:click={() => year--}
        class="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm flex items-center justify-center"
        aria-label="Predchadzajuci rok"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
        </svg>
      </button>
      <span class="font-medium">{year}</span>
      <button
        on:click={() => { if (year < currentYear) year++; }}
        disabled={year >= currentYear}
        class="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm disabled:opacity-30 flex items-center justify-center"
        aria-label="Nasledujuci rok"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
      </button>
    </div>
  </div>

  {#if loading}
    <div class="text-center text-gray-400 py-12">Nacitavam...</div>
  {:else if error}
    <div class="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
      <span class="shrink-0 text-base">&#9888;&#65039;</span>
      <span>{error}</span>
    </div>
  {:else if !data || data.totalWeeksLogged === 0}
    <div class="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-400">
      Pre rok {year} nemas dost dat na sumar.
    </div>
  {:else}
    <!-- Hero Metric: Average Severity -->
    <div class="bg-white rounded-2xl shadow-sm p-6 text-center">
      <p class="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Priemerna intenzita</p>
      <div class="text-5xl font-bold" style="color: {severityColor(data.avgSeverity)}">
        {data.avgSeverity}
      </div>
      <p class="text-sm mt-1" style="color: {severityColor(data.avgSeverity)}">
        {severityInterpretation(data.avgSeverity)}
      </p>
    </div>

    <!-- Statistiky -->
    <div class="grid grid-cols-3 gap-3">
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <div class="text-2xl font-bold text-emerald-600">{data.totalWeeksLogged}</div>
        <div class="text-xs text-gray-400">Zaznamanych tyzdnov</div>
      </div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <div class="text-2xl font-bold text-amber-600">{data.weeksWithSymptoms}</div>
        <div class="text-xs text-gray-400">So symptomami</div>
      </div>
      {#if data.worstWeek}
        <div class="bg-white rounded-xl shadow-sm p-4 text-center">
          <div class="text-2xl font-bold text-red-600">T{data.worstWeek.week}</div>
          <div class="text-xs text-gray-400">Najhorsia ({data.worstWeek.severity}/5)</div>
        </div>
      {/if}
    </div>

    <!-- Casova os: symptomy vs. pel -->
    <div class="bg-white rounded-2xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Symptomy vs. pel v case</h3>
      <!-- svelte-ignore a11y-missing-attribute -->
      <div role="img" aria-label="Ciarovy graf zobrazujuci intenzitu symptomov a pelovy index pocas tyzdnov v roku {year}">
        <canvas bind:this={timelineCanvas}></canvas>
      </div>
    </div>

    <!-- Top symptomy -->
    <div class="bg-white rounded-2xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Najcastejsie symptomy</h3>
      <!-- svelte-ignore a11y-missing-attribute -->
      <div role="img" aria-label="Stlpcovy graf zobrazujuci najcastejsie symptomy zoradene podla priemernej intenzity v roku {year}">
        <canvas bind:this={symptomsCanvas} style="max-height: 200px;"></canvas>
      </div>
    </div>

    <!-- Korelacna analyza -->
    {#if data.correlations && data.correlations.length > 0}
      <div class="bg-white rounded-2xl shadow-sm p-5">
        <h3 class="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
          Korelacna analyza: Reagujes na...?
        </h3>
        <div class="space-y-3">
          {#each data.correlations as corr}
            <div class="border rounded-xl p-3">
              <div class="flex items-center justify-between mb-1">
                <span class="font-medium text-sm">{corr.allergen_sk}</span>
                <span class="text-xs px-2 py-0.5 rounded-full {verdictColor(corr.verdict)}">
                  {verdictLabel(corr.verdict)}
                </span>
              </div>
              <div class="text-xs text-gray-400">
                Korelacia: {corr.correlation} | Intenzita pri vysokom peli: {corr.avg_severity_when_high}/5 | Pri nizkom: {corr.avg_severity_when_low}/5
              </div>
            </div>
          {/each}
        </div>
        <p class="text-xs text-gray-400 mt-3">
          Korelacia &gt; 0.6 = pravdepodobna alergia. Odporucame konzultaciu s alergologom.
        </p>
      </div>
    {/if}

    <!-- Export -->
    <button
      on:click={exportCSV}
      class="w-full bg-gray-100 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-200"
      aria-label="Exportovat data do CSV suboru pre lekara"
    >
      Exportovat CSV pre lekara
    </button>
  {/if}
</div>
