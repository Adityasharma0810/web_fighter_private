// Produce a portable, offline HTML copy with all scripts, art and fonts embedded.
const fs = require('node:fs');
const read = (file) => fs.readFileSync(file, 'utf8');
const data = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
const webp = {};
const fighterArt = require('../fighters').flatMap(({ id }) => [id, id + '-moves']);
for (const name of ['rooftop', 'hot-seat-sharma', 'hot-seat-targets', 'hot-seat-jet', ...fighterArt]) {
  webp[name] = data('assets/' + name + '.webp', 'image/webp');
}
const css = read('style.css').replace(/url\(["']?(assets\/[^"')]+)["']?\)/g, (_, file) => {
  const type = file.endsWith('woff2') ? 'font/woff2' : 'image/webp';
  return 'url("' + data(file, type) + '")';
});
const license = fs
  .readdirSync('assets/fonts')
  .filter((f) => f.endsWith('.txt'))
  .map((f) => read('assets/fonts/' + f))
  .join('\n')
  .replaceAll('--', '- -');
let html = read('index.html').replace(
  /<link rel="stylesheet" href="style.css"\s*\/?>/,
  () => '<style>' + css + '</style>',
);
html = html.replace(/<script defer src="([^"]+)"><\/script>/g, '');
const scripts = ['fighters', 'battle', 'audio', 'specials', 'render', 'game'].map((name) => {
  let js = read(name + '.js');
  if (name === 'render') {
    js = js.replace(
      /const artURL = [^;]+;/,
      () => 'const artMap = ' + JSON.stringify(webp) + ';\nconst artURL = name => artMap[name];',
    );
  }
  return '<script>\n' + js + '\n</script>';
});
html = html
  .replaceAll('assets/fist.svg', data('assets/fist.svg', 'image/svg+xml'))
  .replace('</body>', () => scripts.join('\n') + '\n<!-- Font licenses\n' + license + '\n-->\n</body>');
if (html.includes('assets/') || html.includes('<script defer'))
  throw Error('A local dependency remains in the portable file.');
fs.writeFileSync('Brawl-Buds.html', html);
console.log('Built Brawl-Buds.html');
