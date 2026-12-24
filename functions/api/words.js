// A cached, read-only snapshot keeps browsing, reverse swipes and bookmarks
// independent of network latency. Never use arbitrary query strings as cache keys.
export async function onRequestGet({ env, request, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL('/api/words', request.url));
  try {
    const cached = await cache.match(key);
    if (cached) return cached;
    const { results } = await env.DB.prepare(
      'SELECT word, sound, type, meaning, scenes FROM vocabulary ORDER BY id'
    ).all();
    if (!results.length) throw new Error('Empty vocabulary');
    const words = results.map(row => ({ ...row, scenes: JSON.parse(row.scenes) }));
    const response = Response.json(words, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=900' }
    });
    waitUntil(cache.put(key, response.clone()));
    return response;
  } catch (error) {
    console.error('Vocabulary fetch failed', error.message);
    return Response.json({ error: 'Vocabulary temporarily unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '5' }
    });
  }
}
