import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Preload only the primary Latin variable sans font in production builds
 * so text renders cleanly without requesting secondary monospace weights upfront.
 */
function preloadPrimaryFontPlugin() {
  return {
    name: 'queuelens-preload-primary-font',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx?.bundle) {
          return html;
        }
        const primaryFont = Object.keys(ctx.bundle).find(
          (file) =>
            file.includes('inter-latin-wght-normal') && file.endsWith('.woff2')
        );
        if (!primaryFont) {
          return html;
        }
        const tag = `<link rel="preload" href="/${primaryFont}" as="font" type="font/woff2" crossorigin />`;
        return html.replace('</head>', `    ${tag}\n  </head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadPrimaryFontPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
