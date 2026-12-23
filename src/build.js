import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';
await build({
  entryPoints: ['web/app.jsx', 'web/setup.js'],
  bundle: true,
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file' },
  target: 'es2022',
  logLevel: 'info',
});
for (const file of ['index.html', 'setup.html', 'mark.svg'])
  copyFileSync('web/' + file, 'dist/' + file);
