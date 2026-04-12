import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const buildTimestampIso = new Date().toISOString();

function manualChunks(id: string) {
  if (id.includes('/src/data/')) {
    return 'solid-data';
  }

  if (!id.includes('node_modules')) {
    return undefined;
  }

  if (
    id.includes('/react/')
    || id.includes('/react-dom/')
    || id.includes('/scheduler/')
  ) {
    return 'react-vendor';
  }

  if (id.includes('/node_modules/three/')) {
    return 'three-core';
  }

  if (
    id.includes('/@react-three/')
    || id.includes('/@pmndrs/')
    || id.includes('/three-stdlib/')
    || id.includes('/camera-controls/')
    || id.includes('/maath/')
    || id.includes('/meshline/')
  ) {
    return 'three-helpers';
  }

  if (id.includes('/node_modules/polyhedra/')) {
    return 'solid-data';
  }

  if (id.includes('/culori/') || id.includes('/lucide-react/')) {
    return 'ui-vendor';
  }

  return 'vendor';
}

export default defineConfig(() => {
  return {
    define: {
      __BUILD_TIME__: JSON.stringify(buildTimestampIso),
    },
    plugins: [react(), tailwindcss()],
    build: {
      // After vendor splitting, the remaining large chunk is three.js core itself.
      // Keep the warning threshold aligned with the actual 3D runtime footprint.
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        output: {
          manualChunks,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Use polling for reliable file change detection when running in WSL against the Windows filesystem.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: {
        usePolling: true,
        interval: 150,
      },
    },
  };
});
