// Builds a single, fully offline HTML file: dist/Budgetkompass.html
// - Tailwind CSS is compiled (only the classes actually used)
// - FontAwesome (solid + regular) is inlined as base64 fonts
// - Chart.js is inlined
// No external requests at runtime -> works offline and leaks nothing to CDNs.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = __dirname;
const src = path.join(root, 'src', 'app.html');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

// 1) Tailwind
const twIn = path.join(dist, '_tw_in.css');
const twOut = path.join(dist, '_tw_out.css');
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
fs.writeFileSync(path.join(dist, '_tw.config.js'), `module.exports = {
  darkMode: 'class',
  content: [${JSON.stringify(src)}],
  theme: { extend: { colors: { slate: { 850: '#151f32', 950: '#0b0f19' } } } }
};`);
execSync(`npx tailwindcss -c ${path.join(dist, '_tw.config.js')} -i ${twIn} -o ${twOut} --minify`, { cwd: root, stdio: 'inherit' });
const tailwindCss = fs.readFileSync(twOut, 'utf8');

// 2) FontAwesome (core + solid + regular), fonts inlined
const fa = path.join(root, 'node_modules', '@fortawesome', 'fontawesome-free');
const fontData = (file) => fs.readFileSync(path.join(fa, 'webfonts', file)).toString('base64');
const inlineFont = (css) => css.replace(/src:\s*url\(\.\.\/webfonts\/(fa-[a-z]+-\d+)\.woff2\)\s*format\("woff2"\)\s*,\s*url\(\.\.\/webfonts\/[^)]+\.ttf\)\s*format\("truetype"\)/g,
    (_, name) => `src:url(data:font/woff2;base64,${fontData(name + '.woff2')}) format("woff2")`);
let faCss = fs.readFileSync(path.join(fa, 'css', 'fontawesome.min.css'), 'utf8')
    + inlineFont(fs.readFileSync(path.join(fa, 'css', 'solid.min.css'), 'utf8'))
    + inlineFont(fs.readFileSync(path.join(fa, 'css', 'regular.min.css'), 'utf8'));
faCss = faCss.replace(/\/\*![\s\S]*?\*\//g, '');
if (/url\(\.\.\/webfonts/.test(faCss)) throw new Error('FontAwesome font URL was not inlined');

// 3) Chart.js
const chartJs = fs.readFileSync(path.join(root, 'node_modules', 'chart.js', 'dist', 'chart.umd.js'), 'utf8')
    .replace(/<\/script/gi, '<\\/script');

// 4) Assemble
let html = fs.readFileSync(src, 'utf8');
html = html.replace('/*__TAILWIND_CSS__*/', () => tailwindCss)
           .replace('/*__FONTAWESOME_CSS__*/', () => faCss)
           .replace('/*__CHARTJS__*/', () => chartJs);
if (html.includes('/*__')) throw new Error('Unreplaced placeholder');

// 5) Check that every icon used actually exists in FontAwesome Free
const used = new Set((fs.readFileSync(src, 'utf8').match(/fa-[a-z0-9-]+/g) || [])
    .filter(c => !['fa-solid', 'fa-regular', 'fa-brands'].includes(c)));
const missing = [...used].filter(c => !faCss.includes('.' + c + '{') && !faCss.includes('.' + c + ',') && !faCss.includes('.' + c + ':'));
if (missing.length) console.warn('WARNING – icons not found in FontAwesome Free:', missing.join(', '));

// 6a) Standalone single file (works offline when opened directly)
const out = path.join(dist, 'Budgetkompass.html');
fs.writeFileSync(out, html);
for (const f of ['_tw_in.css', '_tw_out.css', '_tw.config.js']) fs.unlinkSync(path.join(dist, f));
console.log(`Built ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);

// 6b) Website for GitHub Pages: docs/ (index.html + manifest + service worker + icons)
const docs = path.join(root, 'docs');
const pwa = path.join(root, 'src', 'pwa');
fs.mkdirSync(docs, { recursive: true });
fs.writeFileSync(path.join(docs, 'index.html'), html);
const buildId = require('crypto').createHash('sha256').update(html).digest('hex').slice(0, 12);
fs.writeFileSync(path.join(docs, 'sw.js'), fs.readFileSync(path.join(pwa, 'sw.js'), 'utf8').replace('__BUILD_ID__', buildId));
fs.copyFileSync(path.join(pwa, 'manifest.webmanifest'), path.join(docs, 'manifest.webmanifest'));
fs.copyFileSync(path.join(pwa, 'icon.svg'), path.join(docs, 'icon.svg'));
fs.writeFileSync(path.join(docs, '.nojekyll'), '');

// PNG icons (needed by iPhone / Android home screen), rendered from icon.svg
(async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const svg = fs.readFileSync(path.join(pwa, 'icon.svg'), 'utf8');
    for (const size of [180, 192, 512]) {
        await page.setViewportSize({ width: size, height: size });
        await page.setContent(`<html><body style="margin:0;background:#0b0f19">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
        await page.screenshot({ path: path.join(docs, `icon-${size}.png`), omitBackground: false });
    }
    await browser.close();
    console.log(`Built website in ${docs} (build ${buildId})`);
})().catch(e => { console.error(e); process.exit(1); });
