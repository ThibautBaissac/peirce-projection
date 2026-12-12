<script lang="ts">
  import type { Layers } from './render/renderer'
  import { map, type Mode } from './state.svelte'

  const MODES: [Mode, string][] = [
    ['pan', 'Déplacer le cadre'],
    ['rotate', 'Tourner la Terre'],
  ]

  const FRAMES: [string, () => void][] = [
    ['Recto · Nord', () => map.showNorth()],
    ['Verso · Sud', () => map.showSouth()],
  ]

  const PLACES: [string, number, number][] = [
    ['Afrique', 20, 4],
    ['Amériques', -80, 10],
    ['Asie', 95, 30],
    ['Pacifique', -160, 0],
    ['Paris', 2.35, 48.85],
  ]

  const LAYERS: [keyof Layers, string][] = [
    ['graticule', 'Graticule'],
    ['equator', 'Équateur'],
    ['seams', 'Raccords'],
    ['tissot', 'Tissot'],
    ['singular', 'Singularités'],
  ]
</script>

<aside>
  <h1>Planisphère <b>carré</b></h1>

  <div class="row" role="group" aria-label="Mode de navigation">
    {#each MODES as [mode, label] (mode)}
      <button aria-pressed={map.mode === mode} onclick={() => (map.mode = mode)}>{label}</button>
    {/each}
  </div>

  <section>
    <h2>Comme sur papier</h2>
    <div class="row">
      {#each FRAMES as [label, show] (label)}
        <button onclick={show}>{label}</button>
      {/each}
    </div>
  </section>

  <section>
    <h2>Seulement sur écran : recentrer</h2>
    <div class="row">
      {#each PLACES as [label, lon, lat] (label)}
        <button onclick={() => map.recenterOn(lon, lat, 1)}>{label}</button>
      {/each}
    </div>
  </section>

  <section>
    <h2>Calques</h2>
    <div class="row">
      {#each LAYERS as [key, label] (key)}
        <label><input type="checkbox" bind:checked={map.layers[key]} /> {label}</label>
      {/each}
      <label><input type="checkbox" bind:checked={map.borders} /> Frontières</label>
      <label><input type="checkbox" bind:checked={map.labels} /> Noms des pays</label>
    </div>
  </section>

  <small>Molette : zoom · Double-clic : recentrer le carré · Maj + glisser : tourner</small>
</aside>

<style>
  aside {
    position: fixed;
    top: 10px;
    left: 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 290px;
    padding: 12px;
    border-radius: 10px;
    background: rgba(8, 20, 45, 0.82);
  }
  h1 {
    margin: 0;
    font-size: 18px;
  }
  h1 b {
    color: #ff3d7f;
  }
  h2 {
    margin: 0 0 5px;
    font-size: 13px;
    font-weight: 600;
    color: #a9b7cf;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 5px 8px;
  }
  button {
    border: 0;
    border-radius: 7px;
    padding: 6px 10px;
    background: #22355a;
    color: #fff;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    background: #fff;
    color: #0b1a33;
  }
  label {
    display: flex;
    gap: 6px;
    align-items: center;
    cursor: pointer;
  }
  small {
    color: #a9b7cf;
  }
</style>
