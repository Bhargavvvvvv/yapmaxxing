import { setTimeout as sleep } from 'node:timers/promises';

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, GITHUB_SHA } = process.env;
if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN || !GITHUB_SHA) {
  throw new Error('Missing Cloudflare credentials or Git commit.');
}

const project = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/pages/projects/yapmaxxing`;
// Pages can take a moment to move the production alias after an upload.
for (let attempt = 0; attempt < 12; attempt++) {
  if (attempt) await sleep(5000);
  const response = await fetch(project, {
    headers: { Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Cloudflare Pages returned HTTP ${response.status}`);
  const { result } = await response.json();
  const live = result.canonical_deployment;
  const commit = live?.deployment_trigger?.metadata?.commit_hash;
  if (live?.environment === 'production' && live.latest_stage?.status === 'success' && commit === GITHUB_SHA) {
    console.log(`Verified ${GITHUB_SHA} on https://${result.subdomain} (deployment ${live.id}).`);
    break;
  }
  if (attempt === 11) throw new Error(`Expected ${GITHUB_SHA} in production, got ${commit ?? 'no commit'}.`);
}
