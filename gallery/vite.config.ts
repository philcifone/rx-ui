// The style gallery: every approved piece, live, in an app's own colors and fonts
// (`just gallery`). Those are read from the app's working copy beside this one, so
// the gallery shows what the app shows, with no copy to keep up:
// APP=../glitcharaxia just gallery shows the same pieces as glitchRx has them.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const root = import.meta.dirname;
const app = resolve(root, '..', process.env.APP ?? '../photoraxia', 'web');
if (!existsSync(`${app}/src/app.css`) || !existsSync(`${app}/node_modules`)) {
  throw new Error(`No app with its packages installed at ${app}: say where one is, as APP=../photoraxia`);
}
// The app's own changes to depth.css, where it has any.
const own = ['depth-photorx.css', 'depth-glitchrx.css', 'depth-scanrx.css'].filter((f) => existsSync(`${app}/src/${f}`));
// Its editor's, which hold inside `.editor` only (catalog.ts, `editor`).
const editor = [`${app}/src/editor/editor.css`].filter(existsSync);
const looks = [
  `${app}/node_modules/@fontsource/young-serif/400.css`,
  `${app}/node_modules/@fontsource-variable/outfit/wght.css`,
  `${app}/node_modules/@fontsource/courier-prime/400.css`,
  `${app}/src/app.css`,
  resolve(root, '../src/depth.css'),
  ...own.map((f) => `${app}/src/${f}`),
  ...editor,
];

export default defineConfig({
  root,
  // Any folder of a site can hold the built gallery (`just gallery-build`).
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    emptyOutDir: true,
    rollupOptions: { input: { index: resolve(root, 'index.html'), frame: resolve(root, 'frame.html') } },
  },
  plugins: [
    svelte(),
    {
      name: 'app-looks',
      resolveId: (id) => (id === 'app-looks' ? '\0app-looks' : null),
      load: (id) => (id === '\0app-looks' ? looks.map((f) => `import ${JSON.stringify(f)};`).join('\n') : null),
    },
  ],
  server: { host: '0.0.0.0', port: 5190, strictPort: true, fs: { allow: [resolve(root, '..'), app] } },
});
