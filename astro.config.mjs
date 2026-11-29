// Force reload: 2024-10-05 04:30
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// Le proxy de plateforme lance workerd en dev. Sur Windows + Node 24, workerd
// peut mourir en "std::terminate()" et bloquer tout le serveur de dev.
// Il est donc desactive par defaut : active-le avec CF_PROXY=1 si tu as besoin
// des bindings Cloudflare (KV SESSION) en local.
const proxyDev = process.env.CF_PROXY === '1';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    platformProxy: {
      enabled: proxyDev
    }
  }),
  cacheDir: './.astro-cache',
  vite: {
    ssr: {
      external: ['node:async_hooks']
    },
    clearScreen: false
  }
});

