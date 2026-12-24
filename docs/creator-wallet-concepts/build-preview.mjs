// Из корня фронта: node docs/creator-wallet-concepts/build-preview.mjs [каталог @fontsource]
// Для встроенных шрифтов нужны локальные пакеты manrope и unbounded с лицензиями.
import { build } from 'vite';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const output = resolve(root, '../wallet-polish');
const fonts = resolve(process.argv[2] || join(root, 'node_modules/@fontsource'));
const read = file => readFile(file, 'utf8');
const require = createRequire(import.meta.url);
const notices = [];
let faces = '';
for (const name of ['manrope', 'unbounded']) {
  const dir = join(fonts, name);
  const license = await read(join(dir, 'LICENSE'));
  if (!license.includes('SIL Open Font License')) throw Error('Проверьте лицензию ' + name);
  notices.push(name + '\n' + license);
  for (const [subset, range] of [['cyrillic','U+0400-052F'], ['latin','U+0000-03FF,U+1E00-FFFF']]) {
    for (const weight of [400, 500, 600, 700, 800]) {
      const file = join(dir, 'files', [name, subset, weight, 'normal.woff2'].join('-'));
      const data = (await readFile(file)).toString('base64');
      faces += '@font-face{font-family:' + name + ';font-weight:' + weight + ';unicode-range:' +
        range + ';src:url(data:font/woff2;base64,' + data + ') format("woff2")}';
    }
  }
}
for (const pkg of ['react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler', '@remix-run/router']) {
  const parent = pkg === 'scheduler' ? 'react-dom' : 'react-router-dom';
  const resolver = createRequire(require.resolve(parent));
  const dir = dirname(resolver.resolve(pkg + '/package.json'));
  notices.push(pkg + '\n' + await read(join(dir, 'LICENSE')).catch(() => read(join(dir, 'LICENSE.md'))));
}

// Подключаем только генератор вымышленных сумм и дат. Сценарий браузера и авторизация исключены.
const qa = await read(resolve(here, '../qa/creator-wallet.browser.mjs'));
const fixture = qa.match(/const hour = 3600000;[\s\S]*?\n}\s*(?=const results = \[\];)/)?.[0];
if (!fixture?.includes("scenario === 'full'")) throw Error('Изменился формат вымышленных данных');
const labels = (await read(join(root, 'src/shared/dictionaries.js')))
  .match(/export const PLATFORM_LABELS = \{[^}]*\};/)?.[0];
if (!labels) throw Error('Не найдены названия платформ');
const bundle = await build({
  root, configFile: false, publicDir: false, envFile: false,
  plugins: [{
    name: 'wallet-preview',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'virtual:demo-wallet' || id === '../../shared/dictionaries') return '\0' + id;
      if (/apiClient|\/auth\b/.test(id)) throw Error('Демо должно оставаться автономным');
    },
    load(id) {
      if (id === '\0virtual:demo-wallet') return fixture + '\nexport const {wallet, rows} = fixture("full");';
      if (id === '\0../../shared/dictionaries') return labels;
    },
  }],
  build: {
    write: false, cssCodeSplit: false, modulePreload: false, assetsInlineLimit: 1000000,
    rollupOptions: { input: join(here, 'preview.jsx'), output: { format: 'iife', inlineDynamicImports: true } },
  },
});
const script = bundle.output.find(file => file.type === 'chunk')?.code;
const css = bundle.output.find(file => file.fileName.endsWith('.css'))?.source;
if (!script || !css || bundle.output.length !== 2 || /jwt_authentication|\/api\/earnings/.test(script)) {
  throw Error('Проверьте состав автономной сборки');
}
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
const html = '<!doctype html><html lang="ru" data-theme="light"><head><meta charset="utf-8">' +
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>OFFER · Демо кошелька креатора</title>' +
  '<style>' + faces + css + '</style></head><body><div id="preview"></div>' +
  '<script>' + script.replaceAll('</script', '<\\/script') + '</script>' +
  '<template id="licenses">' + notices.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
  '</template></body></html>';
await mkdir(output, { recursive: true });
await writeFile(join(output, 'wallet-demo.html'), html);
