<script lang="ts">
  import '../app.css';
  import { isAuthenticated, pushEnabled } from '$lib/stores';
  import { isLoggedIn, clearToken } from '$lib/api';
  import { registerServiceWorker, subscribeToPush, unsubscribeFromPush } from '$lib/push';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';

  let pushLoading = false;

  onMount(async () => {
    $isAuthenticated = isLoggedIn();
    if (!$isAuthenticated && $page.url.pathname !== '/setup') {
      goto('/setup');
    }
    if ($isAuthenticated) {
      await registerServiceWorker();
    }
  });

  function logout() {
    clearToken();
    $isAuthenticated = false;
    goto('/setup');
  }

  async function togglePush() {
    pushLoading = true;
    try {
      if ($pushEnabled) {
        await unsubscribeFromPush();
      } else {
        await subscribeToPush();
      }
    } finally {
      pushLoading = false;
    }
  }

  $: currentPath = $page.url.pathname;
</script>

{#if $isAuthenticated}
  <nav class="bg-white shadow-sm border-b sticky top-0 z-50">
    <div class="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
      <a href="/" class="font-bold text-emerald-700 text-lg">Pelovy Dennik</a>
      <div class="flex gap-1 items-center">
        <a
          href="/"
          class="px-3 py-1.5 rounded-lg text-sm {currentPath === '/' ? 'bg-emerald-100 text-emerald-800' : 'text-gray-500 hover:bg-gray-100'}"
        >
          Zaznam
        </a>
        <a
          href="/history"
          class="px-3 py-1.5 rounded-lg text-sm {currentPath === '/history' ? 'bg-emerald-100 text-emerald-800' : 'text-gray-500 hover:bg-gray-100'}"
        >
          Historia
        </a>
        <a
          href="/summary"
          class="px-3 py-1.5 rounded-lg text-sm {currentPath === '/summary' ? 'bg-emerald-100 text-emerald-800' : 'text-gray-500 hover:bg-gray-100'}"
        >
          Sumar
        </a>
        <button
          on:click={togglePush}
          disabled={pushLoading}
          class="px-2 py-1.5 rounded-lg text-sm {$pushEnabled ? 'text-emerald-600' : 'text-gray-400'} hover:bg-gray-100"
          title={$pushEnabled ? 'Notifikacie zapnute' : 'Zapnut notifikacie'}
        >
          {$pushEnabled ? '🔔' : '🔕'}
        </button>
        <button on:click={logout} class="px-2 py-1.5 rounded-lg text-sm text-gray-400 hover:text-red-500">
          ✕
        </button>
      </div>
    </div>
  </nav>
{/if}

<main class="max-w-lg mx-auto px-4 py-6">
  <slot />
</main>
