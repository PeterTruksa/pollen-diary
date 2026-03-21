<script lang="ts">
  import { onMount } from 'svelte';
  import { getSettings, updateLocation, updateAllergens, clearToken } from '$lib/api';
  import { isAuthenticated, pushEnabled, darkMode } from '$lib/stores';
  import { subscribeToPush, unsubscribeFromPush } from '$lib/push';
  import { COMMON_ALLERGENS, LOCATIONS } from '$lib/constants';
  import { goto } from '$app/navigation';

  let user: any = null;
  let allergens: any[] = [];
  let loading = true;
  let error = '';

  // Location editing
  let editingLocation = false;
  let locationName = '';
  let latitude = 0;
  let longitude = 0;
  let locationSaving = false;
  let locationSaved = false;

  // Allergen editing
  let editingAllergens = false;
  let selectedAllergens: Set<string> = new Set();
  let allergenSaving = false;
  let allergenSaved = false;

  // Push
  let pushLoading = false;
  let pushError = '';

  // Logout
  let confirmLogout = false;

  const categories = [...new Set(COMMON_ALLERGENS.map(a => a.category))];

  onMount(async () => {
    try {
      const settings = await getSettings();
      user = settings.user;
      allergens = settings.allergens || [];
      if (user) {
        locationName = user.location_name || '';
        latitude = user.latitude || 0;
        longitude = user.longitude || 0;
      }
      selectedAllergens = new Set(allergens.map((a: any) => a.allergen_name));
    } catch (e: any) {
      error = e.message;
    } finally {
      loading = false;
    }
  });

  function selectLocation(loc: typeof LOCATIONS[number]) {
    locationName = loc.name;
    latitude = loc.lat;
    longitude = loc.lon;
  }

  async function saveLocation() {
    locationSaving = true;
    locationSaved = false;
    try {
      await updateLocation({ location_name: locationName, latitude, longitude });
      if (user) user.location_name = locationName;
      locationSaved = true;
      editingLocation = false;
      setTimeout(() => (locationSaved = false), 3000);
    } catch (e: any) {
      error = e.message;
    } finally {
      locationSaving = false;
    }
  }

  function toggleAllergen(name: string) {
    if (selectedAllergens.has(name)) {
      selectedAllergens.delete(name);
    } else {
      selectedAllergens.add(name);
    }
    selectedAllergens = selectedAllergens;
  }

  async function saveAllergens() {
    allergenSaving = true;
    allergenSaved = false;
    try {
      const payload = [...selectedAllergens].map(name => ({ allergen_name: name, confidence: 'suspected' }));
      await updateAllergens(payload);
      allergens = payload;
      allergenSaved = true;
      editingAllergens = false;
      setTimeout(() => (allergenSaved = false), 3000);
    } catch (e: any) {
      error = e.message;
    } finally {
      allergenSaving = false;
    }
  }

  async function togglePush() {
    pushLoading = true;
    pushError = '';
    try {
      if ($pushEnabled) {
        await unsubscribeFromPush();
      } else {
        await subscribeToPush();
      }
    } catch (e: any) {
      pushError = e.message;
    } finally {
      pushLoading = false;
    }
  }

  function toggleDarkMode() {
    $darkMode = !$darkMode;
    localStorage.setItem('darkMode', $darkMode ? 'true' : 'false');
  }

  function logout() {
    clearToken();
    $isAuthenticated = false;
    goto('/setup');
  }
</script>

<div class="space-y-6">
  <h2 class="text-lg font-semibold text-gray-700 dark:text-gray-300">Nastavenia</h2>

  {#if loading}
    <div class="text-center text-gray-400 dark:text-gray-500 py-12">Načítavam...</div>
  {:else}
    {#if error}
      <div class="flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl p-3 text-sm text-red-700 dark:text-red-400">
        <span class="shrink-0 text-base">&#9888;&#65039;</span>
        <span>{error}</span>
      </div>
    {/if}

    <!-- Lokácia -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Lokácia</h3>
      <div class="flex items-center justify-between">
        <span class="text-sm text-gray-700 dark:text-gray-300">{user?.location_name || 'Nenastavená'}</span>
        {#if locationSaved}
          <span class="text-xs text-green-600 dark:text-green-400 font-medium">Uložené!</span>
        {:else}
          <button
            on:click={() => { editingLocation = !editingLocation; }}
            class="text-sm text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-medium"
            aria-label="Zmeniť lokáciu"
          >
            {editingLocation ? 'Zrušiť' : 'Zmeniť lokáciu'}
          </button>
        {/if}
      </div>

      {#if editingLocation}
        <div class="grid grid-cols-2 gap-2">
          {#each LOCATIONS as loc}
            <button
              on:click={() => selectLocation(loc)}
              class="px-4 py-2 rounded-xl text-sm border-2 transition-colors
                {locationName === loc.name
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-300'
                  : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:text-gray-300'}"
            >
              {loc.name}
            </button>
          {/each}
        </div>
        <button
          on:click={saveLocation}
          disabled={locationSaving}
          class="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50 text-sm"
        >
          {locationSaving ? 'Ukladám...' : 'Uložiť lokáciu'}
        </button>
      {/if}
    </div>

    <!-- Alergény -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Alergény</h3>

      {#if !editingAllergens}
        <div class="flex flex-wrap gap-1.5">
          {#if allergens.length === 0}
            <span class="text-sm text-gray-400 dark:text-gray-500">Žiadne vybrané alergény</span>
          {:else}
            {#each allergens as a}
              <span class="text-xs px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-300">
                {COMMON_ALLERGENS.find(ca => ca.name === a.allergen_name)?.name_sk || a.allergen_name}
              </span>
            {/each}
          {/if}
        </div>
        <div class="flex items-center justify-between">
          {#if allergenSaved}
            <span class="text-xs text-green-600 dark:text-green-400 font-medium">Uložené!</span>
          {:else}
            <span></span>
          {/if}
          <button
            on:click={() => { editingAllergens = true; }}
            class="text-sm text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-medium"
            aria-label="Upraviť alergény"
          >
            Upraviť
          </button>
        </div>
      {:else}
        {#each categories as category}
          <div class="mb-3">
            <h4 class="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">{category}</h4>
            <div class="flex flex-wrap gap-2">
              {#each COMMON_ALLERGENS.filter(a => a.category === category) as allergen}
                <button
                  on:click={() => toggleAllergen(allergen.name)}
                  class="px-3 py-1.5 rounded-full text-sm border-2 transition-colors
                    {selectedAllergens.has(allergen.name)
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300'
                      : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:text-gray-300'}"
                >
                  {allergen.name_sk}
                </button>
              {/each}
            </div>
          </div>
        {/each}
        <div class="flex gap-2">
          <button
            on:click={() => { editingAllergens = false; }}
            class="flex-1 py-2.5 rounded-xl font-medium text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-sm"
          >
            Zrušiť
          </button>
          <button
            on:click={saveAllergens}
            disabled={allergenSaving}
            class="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50 text-sm"
          >
            {allergenSaving ? 'Ukladám...' : 'Uložiť alergény'}
          </button>
        </div>
      {/if}
    </div>

    <!-- Notifikácie -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Notifikácie</h3>
      <div class="flex items-center justify-between">
        <span class="text-sm text-gray-700 dark:text-gray-300">Push notifikácie</span>
        <button
          on:click={togglePush}
          disabled={pushLoading}
          class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out disabled:opacity-50
            {$pushEnabled ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-gray-600'}"
          role="switch"
          aria-checked={$pushEnabled}
          aria-label="Push notifikácie {$pushEnabled ? 'zapnuté' : 'vypnuté'}"
        >
          <span
            class="pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
              {$pushEnabled ? 'translate-x-5' : 'translate-x-0'}"
          ></span>
        </button>
      </div>
      {#if pushError}
        <div class="flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl p-3 text-xs text-red-700 dark:text-red-400">
          <span class="shrink-0">&#9888;&#65039;</span>
          <span>{pushError}</span>
        </div>
      {:else}
        <p class="text-xs text-gray-400 dark:text-gray-500">
          {$pushEnabled ? 'Dostaneš pripomienku na vyplnenie záznamu.' : 'Zapni notifikácie, aby si nezabudol na záznam.'}
        </p>
      {/if}
    </div>

    <!-- Vzhľad -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Vzhľad</h3>
      <div class="flex items-center justify-between">
        <div>
          <span class="text-sm text-gray-700 dark:text-gray-300">Tmavý režim</span>
          <p class="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Prepne aplikáciu na tmavé farby</p>
        </div>
        <button
          on:click={toggleDarkMode}
          class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out
            {$darkMode ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-gray-600'}"
          role="switch"
          aria-checked={$darkMode}
          aria-label="Tmavý režim {$darkMode ? 'zapnutý' : 'vypnutý'}"
        >
          <span
            class="pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
              {$darkMode ? 'translate-x-5' : 'translate-x-0'}"
          ></span>
        </button>
      </div>
    </div>

    <!-- Účet -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Účet</h3>
      {#if !confirmLogout}
        <button
          on:click={() => { confirmLogout = true; }}
          class="w-full py-2.5 rounded-xl font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 text-sm transition-colors"
          aria-label="Odhlásiť sa"
        >
          Odhlásiť sa
        </button>
      {:else}
        <p class="text-sm text-gray-600 dark:text-gray-400 text-center">Naozaj sa chceš odhlásiť?</p>
        <div class="flex gap-2">
          <button
            on:click={() => { confirmLogout = false; }}
            class="flex-1 py-2.5 rounded-xl font-medium text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-sm"
          >
            Zrušiť
          </button>
          <button
            on:click={logout}
            class="flex-1 py-2.5 rounded-xl font-medium text-white bg-red-600 hover:bg-red-700 text-sm"
          >
            Áno, odhlásiť
          </button>
        </div>
      {/if}
    </div>
  {/if}
</div>
