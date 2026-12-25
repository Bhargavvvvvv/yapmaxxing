// Pages applies _headers only to static files. Set the API policy here,
// including on cached responses produced by an earlier release.
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

function errorResponse(request, status, message, extra) {
  return new Response(request.method === 'HEAD' ? null : JSON.stringify({ error: message }), {
    status, headers: { ...headers, 'Cache-Control': 'no-store', ...extra }
  });
}

export async function onRequest({ env, request, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return errorResponse(request, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
  }

  // This is a public snapshot. Never include request headers, cookies or
  // query parameters in the database query, cache key or cached body.
  const key = new Request(new URL('/api/words', request.url));
  try {
    // Limit cached and uncached reads alike. Never trust a client-supplied
    // forwarding header or pass the external request to the service.
    const visitor = request.headers.get('CF-Connecting-IP');
    if (!visitor) throw new Error('Missing edge address');
    const decision = await env.LIMITER.fetch('https://limiter.internal/check', {
      headers: { 'X-Visitor-IP': visitor }
    });
    if (decision.status === 429) {
      return errorResponse(request, 429, 'Too many requests', { 'Retry-After': '60' });
    }
    if (decision.status !== 204) throw new Error('Limiter unavailable');

    const cache = caches.default;
    let snapshot = await cache.match(key);
    if (!snapshot) {
      const { results } = await env.DB.prepare(
        'SELECT word, sound, type, meaning, scenes FROM vocabulary ORDER BY id'
      ).all();
      if (!results.length) throw new Error('Empty vocabulary');
      const words = results.map(row => ({ ...row, scenes: JSON.parse(row.scenes) }));
      snapshot = Response.json(words, {
        headers: { 'Cache-Control': 'public, max-age=60, s-maxage=900' }
      });
      // A HEAD request has no outgoing body to share with the cache.
      waitUntil(cache.put(key, request.method === 'HEAD' ? snapshot : snapshot.clone()));
    }
    const response = new Response(request.method === 'HEAD' ? null : snapshot.body, {
      headers: snapshot.headers
    });
    for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    response.headers.set('X-RateLimit-Limit', '60');
    return response;
  } catch {
    console.error('Vocabulary fetch failed');
    return errorResponse(request, 503, 'Vocabulary temporarily unavailable', { 'Retry-After': '5' });
  }
}
