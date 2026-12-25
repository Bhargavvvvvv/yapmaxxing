// Private service binding only. Pages supplies a fresh request with just the
// Cloudflare client address. No cookies, query parameters or user content.
export default {
  async fetch(request, env) {
    const key = request.headers.get('X-Visitor-IP');
    if (!key) return new Response(null, { status: 400 });
    const { success } = await env.VOCABULARY.limit({ key });
    return new Response(null, { status: success ? 204 : 429 });
  }
};
