<script lang="ts">
  import ControlPanel from './lib/ControlPanel.svelte'
  import Credits from './lib/Credits.svelte'
  import MapCanvas from './lib/MapCanvas.svelte'
  import { map } from './lib/state.svelte'
  import { decodeView, encodeView } from './lib/url'

  const DEFAULT_HASH = encodeView(map.shared)
  map.restore(decodeView(location.hash))

  // Keep the address bar in step with the view, without adding history entries.
  // Debounced: browsers throttle replaceState, and a drag changes the view every frame.
  $effect(() => {
    const hash = encodeView(map.shared)
    const timer = setTimeout(() => {
      const current = location.hash.slice(1)
      if (hash === current || (!current && hash === DEFAULT_HASH)) return
      history.replaceState(null, '', `#${hash}`)
    }, 250)
    return () => clearTimeout(timer)
  })
</script>

<!-- A pasted or hand-edited link takes effect without a reload. -->
<svelte:window onhashchange={() => map.restore(decodeView(location.hash))} />

<MapCanvas />
<ControlPanel />
<Credits />
