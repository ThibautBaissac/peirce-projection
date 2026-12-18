import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // The site lives in a sub-folder of its host (GitHub Pages project site): production
  // assets must be requested from there. The dev server keeps serving from the root.
  const siteUrl = loadEnv(mode, process.cwd()).VITE_SITE_URL
  const base = command === 'build' && siteUrl ? `${new URL(siteUrl).pathname.replace(/\/$/, '')}/` : '/'
  return { base, plugins: [svelte()] }
})
