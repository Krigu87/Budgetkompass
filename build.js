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
// Small logo for header + lock screen (inlined, so the single file stays self-contained)
const logoSmall = 'data:image/png;base64,' + require('child_process').execSync(
    `python3 -I -c "import sys,io;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB').resize((160,160),Image.LANCZOS);b=io.BytesIO();im.save(b,'PNG',optimize=True);sys.stdout.buffer.write(b.getvalue())" ${JSON.stringify(path.join(root, 'src', 'pwa', 'icon-source.png'))}`
).toString('base64');
html = html.split('__LOGO_DATA__').join(logoSmall);
// Logo with text for the splash screen (JPEG keeps the file small)
const splashImg = 'data:image/jpeg;base64,' + require('child_process').execSync(
    `python3 -I -c "import sys,io;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB').resize((640,640),Image.LANCZOS);b=io.BytesIO();im.save(b,'JPEG',quality=85,optimize=True);sys.stdout.buffer.write(b.getvalue())" ${JSON.stringify(path.join(root, 'branding', 'logo-mit-schriftzug.png'))}`
).toString('base64');
html = html.split('__SPLASH_DATA__').join(splashImg);
// Round app symbol for the start screen (same picture Android shows first)
const splashIcon = 'data:image/jpeg;base64,' + require('child_process').execSync(
    `python3 -I -c "import sys,io;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB').resize((330,330),Image.LANCZOS);b=io.BytesIO();im.save(b,'JPEG',quality=88,optimize=True);sys.stdout.buffer.write(b.getvalue())" ${JSON.stringify(path.join(root, 'src', 'pwa', 'icon-source.png'))}`
).toString('base64');
html = html.split('__SPLASHICON_DATA__').join(splashIcon);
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
fs.writeFileSync(path.join(docs, '.nojekyll'), '');

// PNG icons for iPhone / Android home screen, scaled from src/pwa/icon-source.png (1024x1024)
for (const size of [180, 192, 512]) {
    execSync(`python3 -I -c "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').resize((int(sys.argv[3]),)*2,Image.LANCZOS).save(sys.argv[2],optimize=True)" ${JSON.stringify(path.join(pwa, 'icon-source.png'))} ${JSON.stringify(path.join(docs, `icon-${size}.png`))} ${size}`);
}
// Maskable icons (Android launcher + system start screen): compass WITHOUT lettering, with margin,
// so the circular crop of Android (visible circle = 2/3 of the icon) does not cut the outer ring.
for (const size of [192, 512]) {
    execSync(`python3 -I -c "import sys;from PIL import Image;src=Image.open(sys.argv[1]).convert('RGB');n=int(sys.argv[3]);bg=src.getpixel((8,8));c=Image.new('RGB',(n,n),bg);k=int(n*0.64/0.937);e=src.resize((k,k),Image.LANCZOS);c.paste(e,((n-k)//2,(n-k)//2));c.save(sys.argv[2],optimize=True)" ${JSON.stringify(path.join(pwa, 'icon-source.png'))} ${JSON.stringify(path.join(docs, `icon-maskable-${size}.png`))} ${size}`);
}
console.log(`Built website in ${docs} (build ${buildId})`);
