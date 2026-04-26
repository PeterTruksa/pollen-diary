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
      <circle cx="45" cy="40" r="24" stroke="#c1d5c1" stroke-width="3" fill="transparent"/>
      <!-- Lens fill -->
      <circle cx="45" cy="40" r="20" class="lens-fill" fill="#f2f5f2"/>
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
        type="button"
        class="mt-1 bg-sage-100 dark:bg-sage-900/30 text-sage-800 dark:text-sage-300 px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-sage-200 dark:hover:bg-sage-900/50 transition-colors"
      >
        {cta.label}
      </button>
    {/if}
  {/if}
</div>

<style>
  :global(.dark) .lens-fill {
    fill: #3a3630;
  }
</style>
