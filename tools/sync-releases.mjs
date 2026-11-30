import { mkdir, writeFile } from 'node:fs/promises';

try {
  const response = await fetch('https://api.github.com/repos/tozyx/GenshinPiano/releases?per_page=20', {
    headers: { Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const releases = await response.json();
  if (!Array.isArray(releases) || !releases.some(r => !r.draft)) throw new Error('No published releases');
  const snapshot = { syncedAt: new Date().toISOString(), releases: releases.filter(r => !r.draft).map(r => ({
    name: r.name, tag_name: r.tag_name, html_url: r.html_url, published_at: r.published_at, body: r.body,
    prerelease: r.prerelease, assets: r.assets.map(a => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
  })) };
  await mkdir(new URL('../public/', import.meta.url), { recursive: true });
  await writeFile(new URL('../public/releases-snapshot.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`Synced ${snapshot.releases.length} releases.`);
} catch (error) {
  console.warn(`Release sync unavailable; keeping the existing snapshot (${error.message}).`);
}
