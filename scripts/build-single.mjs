// Cloudflare ダッシュボードのオンラインエディタに貼り付けられる「1ファイル版」を作る
//   npm run build:single  →  dist/worker.js
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

await build({
  entryPoints: ['src/index.js'],
  outfile: 'dist/worker.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  banner: { js: '// Lite Proxy — 1ファイル版（自動生成）。Cloudflare Workers のエディタにそのまま貼り付けてOK\n' },
  plugins: [{
    name: 'client-as-text',
    setup(b) {
      b.onLoad({ filter: /\.client\.js$/ }, async (args) => ({ contents: await readFile(args.path, 'utf8'), loader: 'text' }));
    },
  }],
});
console.log('dist/worker.js を作ったよ');
