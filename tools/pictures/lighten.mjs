// Light copies for the game, of the dashboard things or what goes on the truck bed: node tools/pictures/lighten.mjs [trinkets|loads|produce]
import { createRequire } from 'module'; import fs from 'fs'; import { createServer } from 'vite';
const { chromium } = createRequire('/home/user/')('playwright'), root = new URL('.', import.meta.url).pathname;
const s = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', fs: { allow: [root + '../..'] } } }); await s.listen();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 500))); p.on('console', (m) => (m.type() === 'error' || (process.env.SAY && m.type() === 'warning' && /faces/.test(m.text()))) && console.log(m.text().slice(0, 3000)));
await p.goto(`http://127.0.0.1:${s.httpServer.address().port}/${process.env.QUICK || process.argv[2] === 'produce' ? '?quick' : ''}`); await p.waitForFunction(() => window.shoot);
const what = process.argv[2] ?? 'trinkets', out = `${root}../../src/${what === 'trinkets' ? 'vehicle/trinkets' : `cargo/${what}`}`, { bin, sheet, says } = await p.evaluate((w) => window.lighten(w), what); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(`${out}/all.bin`, Buffer.from(bin, 'base64')); fs.writeFileSync(`${out}/all.webp`, Buffer.from(sheet.split(',')[1], 'base64')); console.log(says);
await b.close(); await s.close();
