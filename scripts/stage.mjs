import { cp, mkdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'style.css', 'feed.js', 'deck.js', 'assets']) {
  await cp(file, 'dist/' + file, { recursive: true });
}
