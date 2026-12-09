import { sitePath } from './sitePaths';

export type Release = { name: string; tag_name: string; html_url: string; published_at: string; body: string; prerelease: boolean; draft?: boolean; assets: { name: string; size: number; browser_download_url: string }[] };
type Snapshot = { syncedAt: string; releases: Release[] };
const cacheKey = 'gpiano-release-cache-v1';
const normalize = (value: unknown): Snapshot | null => {
  const data = value as Snapshot;
  if (!data || !Number.isFinite(Date.parse(data.syncedAt)) || !Array.isArray(data.releases)) return null;
  const releases = data.releases.filter(r => r && !r.draft && typeof r.tag_name === 'string' && Number.isFinite(Date.parse(r.published_at)) && typeof r.html_url === 'string' && r.html_url.startsWith('https://github.com/tozyx/GenshinPiano/releases/') && Array.isArray(r.assets)).map(r => ({ ...r, assets: r.assets.filter(a => a && typeof a.name === 'string' && Number.isFinite(a.size) && typeof a.browser_download_url === 'string' && a.browser_download_url.startsWith('https://github.com/tozyx/GenshinPiano/releases/download/')) }));
  return releases.length ? { syncedAt: data.syncedAt, releases } : null;
};
export async function loadReleases(onUpdate: (data: Snapshot, live: boolean) => void): Promise<void> {
  let fallback: Snapshot | null = null;
  const accept = (data: Snapshot | null) => {
    if (data && (!fallback || Date.parse(data.syncedAt) > Date.parse(fallback.syncedAt))) { fallback = data; onUpdate(data, false); }
  };
  try { accept(normalize(JSON.parse(localStorage.getItem(cacheKey) || 'null'))); } catch {}
  const snapshot = fetch(sitePath('/releases-snapshot.json'), { signal: AbortSignal.timeout(4000) }).then(r => r.ok ? r.json() : null).then(value => accept(normalize(value))).catch(() => {});
  try {
    const response = await fetch('https://api.github.com/repos/tozyx/GenshinPiano/releases?per_page=20', { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(String(response.status));
    const data = normalize({ syncedAt: new Date().toISOString(), releases: await response.json() });
    if (!data) throw new Error('Invalid release data');
    await snapshot;
    try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch {}
    onUpdate(data, true);
  } catch {
    await snapshot;
    if (!fallback) throw new Error('No release data available');
  }
}
