import { copyFile, lstat, mkdir, readdir } from 'node:fs/promises';

// Only these files belong on the public CDN. Never upload an entire working
// directory or silently include stale output from a previous build.
const files = [
  '_headers', 'index.html', 'style.css', 'feed.js', 'deck.js',
  'assets/quotes.svg',
  'assets/Britannica_Shakespeare_Droeshout_Engraving.jpg',
  'assets/ElizabethIEngraving1675.jpg',
  'assets/dm-sans.woff2', 'assets/fraunces.ttf',
  'assets/cmudict-LICENSE.txt', 'assets/dmsans-LICENSE.txt', 'assets/fraunces-LICENSE.txt'
];

for (const dir of ['dist', 'dist/assets']) {
  await mkdir(dir, { recursive: true });
  if (!(await lstat(dir)).isDirectory()) throw new Error('Invalid output directory: ' + dir);
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = dir + '/' + item.name;
    if (path === 'dist/assets' && item.isDirectory()) continue;
    if (!item.isFile() || !files.includes(path.slice('dist/'.length))) {
      throw new Error('Unexpected deployment file: ' + path);
    }
  }
}

if (!(await lstat('assets')).isDirectory()) throw new Error('Invalid assets directory');
for (const file of files) {
  if (!(await lstat(file)).isFile()) throw new Error('Invalid public file: ' + file);
  await copyFile(file, 'dist/' + file);
}
