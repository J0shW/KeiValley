// node take.mjs <folder> [wood|cut] [names...]
import { createRequire } from 'module'; import fs from 'fs'; import { createServer } from 'vite';
const { chromium } = createRequire('/home/user/')('playwright'), [, , out, how = 'cut', ...some] = process.argv, root = new URL('.', import.meta.url).pathname;
const s = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', fs: { allow: [root + '../..'] } } }); await s.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
await p.goto(`http://127.0.0.1:${s.httpServer.address().port}/`); await p.waitForFunction(() => window.shoot);
fs.mkdirSync(out, { recursive: true });
for (const n of some.length ? some : await p.evaluate(() => window.names)) { const t = Date.now(); fs.writeFileSync(`${out}/${n}-${how}.png`, Buffer.from((await p.evaluate(([a, w]) => window.shoot(a, w), [n, how === 'wood'])).split(',')[1], 'base64')); console.log(n, ((Date.now() - t) / 1000).toFixed(1)); }
await b.close(); await s.close();
