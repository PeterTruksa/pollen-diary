<script lang="ts">
  import '../app.css';
  import { isAuthenticated, pushEnabled, darkMode } from '$lib/stores';
  import { isLoggedIn, clearToken } from '$lib/api';
  import { registerServiceWorker } from '$lib/push';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { browser } from '$app/environment';
  import { fly } from 'svelte/transition';

  onMount(async () => {
    $isAuthenticated = isLoggedIn();
    if (!$isAuthenticated && $page.url.pathname !== '/setup') {
      goto('/setup');
    }
    if ($isAuthenticated) {
      await registerServiceWorker();
    }
    const saved = localStorage.getItem('darkMode');
    if (saved === 'true') {
      $darkMode = true;
    }
  });

  $: if (browser) {
    document.documentElement.classList.toggle('dark', $darkMode);
  }

  $: currentPath = $page.url.pathname;

  const tabs = [
    { href: '/', label: 'Záznam', activePath: '/' },
    { href: '/history', label: 'História', activePath: '/history' },
    { href: '/summary', label: 'Súhrn', activePath: '/summary' },
    { href: '/settings', label: 'Nastavenia', activePath: '/settings' },
  ] as const;

  function isActive(tabPath: string, current: string): boolean {
    return tabPath === current;
  }

  $: activeTabIndex = tabs.findIndex((t) => t.activePath === currentPath);
</script>

{#if $isAuthenticated}
  {#key currentPath}
    <main
      class="max-w-lg mx-auto px-4 py-6 pb-24"
      in:fly={{ y: 10, duration: 180, delay: 40 }}
    >
      <slot />
    </main>
  {/key}

  <!-- Bottom Tab Bar -->
  <nav
    class="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700"
    style="padding-bottom: env(safe-area-inset-bottom)"
    aria-label="Hlavná navigácia"
  >
    <div class="max-w-lg mx-auto flex justify-around relative">
      <!-- Sliding active pill indicator -->
      {#if activeTabIndex >= 0}
        <div
          class="absolute top-0 left-0 h-0.5 bg-sage-500 dark:bg-sage-400 rounded-full transition-all duration-200 ease-out"
          style="width: 25%; transform: translateX({activeTabIndex * 100}%)"
          aria-hidden="true"
        ></div>
      {/if}

      {#each tabs as tab, i}
        <a
          href={tab.href}
          class="flex flex-col items-center justify-center py-2 px-3 min-h-[52px] flex-1 transition-all duration-150
            {isActive(tab.activePath, currentPath)
              ? 'text-sage-600 dark:text-sage-400 scale-105'
              : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}"
          aria-current={isActive(tab.activePath, currentPath) ? 'page' : undefined}
        >
          {#if tab.activePath === '/'}
            <!-- Pencil / Edit icon -->
            <svg class="w-6 h-6 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
            </svg>
          {:else if tab.activePath === '/history'}
            <!-- Clock / History icon -->
            <svg class="w-6 h-6 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          {:else if tab.activePath === '/summary'}
            <!-- Chart Bar icon -->
            <svg class="w-6 h-6 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
            </svg>
          {:else if tab.activePath === '/settings'}
            <!-- Cog / Gear icon -->
            <svg class="w-6 h-6 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          {/if}
          <span class="text-xs font-medium">{tab.label}</span>
        </a>
      {/each}
    </div>
  </nav>
{:else}
  <main class="max-w-lg mx-auto px-4 py-6">
    <slot />
  </main>
{/if}
