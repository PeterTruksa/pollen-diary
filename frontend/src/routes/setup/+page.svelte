<script lang="ts">
  import { register, login, setToken, updateAllergens } from '$lib/api';
  import { isAuthenticated } from '$lib/stores';
  import { COMMON_ALLERGENS, LOCATIONS } from '$lib/constants';
  import { goto } from '$app/navigation';

  let step = 1; // 1: PIN, 2: Lokalita, 3: Alergeny
  let pin = '';
  let isNewUser = true;
  let error = '';
  let selectedLocation = LOCATIONS[0];
  let selectedAllergens: Set<string> = new Set();
  let loading = false;

  async function handlePin() {
    error = '';
    if (pin.length < 4 || pin.length > 6 || !/^\d+$/.test(pin)) {
      error = 'PIN musi mat 4-6 cislic';
      return;
    }

    loading = true;
    try {
      if (isNewUser) {
        step = 2;
      } else {
        const res = await login(pin);
        setToken(res.token);
        $isAuthenticated = true;
        goto('/');
      }
    } catch (e: any) {
      if (e.message.includes('uz existuje')) {
        isNewUser = false;
        error = 'Pouzivatel existuje. Zadaj svoj PIN na prihlasenie.';
      } else {
        error = e.message;
      }
    } finally {
      loading = false;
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

  async function finish() {
    loading = true;
    error = '';
    try {
      const res = await register({
        pin,
        location_name: selectedLocation.name,
        latitude: selectedLocation.lat,
        longitude: selectedLocation.lon,
      });
      setToken(res.token);
      $isAuthenticated = true;

      // Save selected allergens if any
      if (selectedAllergens.size > 0) {
        try {
          await updateAllergens(
            [...selectedAllergens].map(name => ({ allergen_name: name, confidence: 'suspected' }))
          );
        } catch (_) {
          // Non-critical: proceed even if allergen save fails
          console.error('Failed to save allergens during setup');
        }
      }

      goto('/');
    } catch (e: any) {
      error = e.message;
    } finally {
      loading = false;
    }
  }

  const categories = [...new Set(COMMON_ALLERGENS.map(a => a.category))];
</script>

<div class="min-h-[80vh] flex flex-col justify-center">
  <div class="text-center mb-8">
    <h1 class="text-3xl font-bold text-emerald-700 mb-2">Pelovy Dennik</h1>
    <p class="text-gray-500">Sleduj svoje alergie a objavuj suvislosti</p>
  </div>

  {#if step === 1}
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold mb-4">
        {isNewUser ? 'Vytvor si PIN' : 'Prihlasenie'}
      </h2>
      <p class="text-sm text-gray-500 mb-4">
        PIN chrani tvoje data. Ziadne meno ani email nie su potrebne.
      </p>
      <input
        type="password"
        inputmode="numeric"
        maxlength="6"
        bind:value={pin}
        placeholder="4-6 cislic"
        class="w-full text-center text-2xl tracking-[0.5em] border rounded-xl px-4 py-3 mb-4 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        on:keydown={(e) => e.key === 'Enter' && handlePin()}
        aria-label="PIN kod"
      />
      {#if error}
        <div class="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 mb-4">
          <span class="shrink-0 text-base">&#9888;&#65039;</span>
          <span>{error}</span>
        </div>
      {/if}
      <button
        on:click={handlePin}
        disabled={loading}
        class="w-full bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50"
      >
        {isNewUser ? 'Pokracovat' : 'Prihlasit sa'}
      </button>
      <button
        on:click={() => { isNewUser = !isNewUser; error = ''; }}
        class="w-full mt-2 text-sm text-emerald-600 hover:underline"
      >
        {isNewUser ? 'Uz mam ucet' : 'Vytvorit novy ucet'}
      </button>
    </div>

  {:else if step === 2}
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold mb-4">Kde sa nachadzas?</h2>
      <div class="grid grid-cols-2 gap-2 mb-4">
        {#each LOCATIONS as loc}
          <button
            on:click={() => selectedLocation = loc}
            class="px-4 py-2 rounded-xl text-sm border-2 transition-colors
              {selectedLocation.name === loc.name
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                : 'border-gray-200 hover:border-gray-300'}"
          >
            {loc.name}
          </button>
        {/each}
      </div>
      <button
        on:click={() => step = 3}
        class="w-full bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700"
      >
        Pokracovat
      </button>
    </div>

  {:else if step === 3}
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold mb-2">Na co si myslis, ze si alergicky?</h2>
      <p class="text-sm text-gray-500 mb-4">
        Nemusis vediet presne -- appka ti pomoze zistit korelacie.
      </p>

      {#each categories as category}
        <div class="mb-4">
          <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{category}</h3>
          <div class="flex flex-wrap gap-2">
            {#each COMMON_ALLERGENS.filter(a => a.category === category) as allergen}
              <button
                on:click={() => toggleAllergen(allergen.name)}
                class="px-3 py-1.5 rounded-full text-sm border-2 transition-colors
                  {selectedAllergens.has(allergen.name)
                    ? 'border-amber-500 bg-amber-50 text-amber-800'
                    : 'border-gray-200 hover:border-gray-300'}"
              >
                {allergen.name_sk}
              </button>
            {/each}
          </div>
        </div>
      {/each}

      {#if error}
        <div class="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 mb-4">
          <span class="shrink-0 text-base">&#9888;&#65039;</span>
          <span>{error}</span>
        </div>
      {/if}

      <button
        on:click={finish}
        disabled={loading}
        class="w-full bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50 mt-2"
      >
        {loading ? 'Vytvaram...' : 'Zacat sledovanie'}
      </button>
      <button
        on:click={finish}
        disabled={loading}
        class="w-full mt-2 text-sm text-gray-500 hover:text-gray-700 hover:underline"
      >
        Preskocit
      </button>
    </div>
  {/if}
</div>
