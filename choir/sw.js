/* Smart hash-based, priority-ordered, per-exercise-ready Atomic PWA Service Worker for Próba Chóru
 * - 100% cache & message-protocol compatible with previous SPA installs:
 *   reuses unchanged .m4a / .svg / .png files directly from konryd_choir_assets_* with zero re-download
 * - Priority-ordered background downloads: HTML/CSS/JS/JSON first -> icons/mascots -> .m4a audio last
 * - Yields background sync when interactive per-exercise fetches are in flight, caching on-demand in
 *   RUNTIME_CACHE (never copying unverified runtime entries into atomic versioned caches)
 */

const ASSETS_CACHE_PREFIX = 'konryd_choir_assets_';
const LEGACY_ASSETS_CACHE = 'konryd_choir_assets_v1';
const META_CACHE = 'konryd_choir_meta_v1';
const RUNTIME_CACHE = 'konryd_choir_runtime_v1';
const MANIFEST_PATH = 'asset-manifest.json';
const LOCAL_MANIFEST_KEY = '__synced_manifest__.json';
const CONCURRENCY = 2;

let activeSyncPromise = null;
let cachedActiveCacheName = null;
let inFlightInteractive = 0;

function resolveUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

function cacheNameForVersion(version) {
  return `${ASSETS_CACHE_PREFIX}${version}`;
}

function filePriority(relPath) {
  if (/\.(?:html|css|js|json)$/i.test(relPath)) return 0; // Tier 1: shells, logic, compiled scores
  if (/\.(?:svg|png|jpe?g|webp|ico)$/i.test(relPath)) return 1; // Tier 2: icons & mascots
  return 2; // Tier 3: .m4a audio tracks (downloaded last, fetched on-demand if opened first)
}

function waitForInteractiveYield() {
  if (inFlightInteractive <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      if (inFlightInteractive <= 0 || Date.now() - start > 1500) resolve();
      else setTimeout(check, 40);
    };
    setTimeout(check, 40);
  });
}

function calcManifestStats(manifest) {
  if (!manifest || !manifest.files || typeof manifest.files !== 'object') {
    return { totalFiles: 0, totalBytes: 0 };
  }
  const entries = Object.values(manifest.files);
  let totalBytes = 0;
  for (const item of entries) {
    if (item && typeof item.size === 'number') totalBytes += item.size;
  }
  return { totalFiles: entries.length, totalBytes };
}

async function readLocalManifest() {
  const metaCache = await caches.open(META_CACHE);
  const res = await metaCache.match(resolveUrl(LOCAL_MANIFEST_KEY));
  if (!res) return null;
  try {
    return await res.json();
  } catch (_) {
    return null;
  }
}

async function writeLocalManifest(manifest) {
  const metaCache = await caches.open(META_CACHE);
  const body = JSON.stringify(manifest);
  await metaCache.put(
    resolveUrl(LOCAL_MANIFEST_KEY),
    new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
  );
  if (manifest && manifest.cacheName) {
    cachedActiveCacheName = manifest.cacheName;
  }
}

async function getActiveCacheName() {
  if (cachedActiveCacheName) return cachedActiveCacheName;
  const local = await readLocalManifest();
  if (local && local.cacheName) {
    cachedActiveCacheName = local.cacheName;
    return cachedActiveCacheName;
  }
  return null;
}

async function cleanupOldCaches(keepCacheName) {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name !== META_CACHE && name !== keepCacheName)
      .map((name) => caches.delete(name))
  );
}

async function broadcast(message) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const client of clients) {
    client.postMessage(message);
  }
}

async function fetchRemoteManifest() {
  const url = `${resolveUrl(MANIFEST_PATH)}?cb=${Date.now()}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Manifest fetch failed: HTTP ${response.status}`);
  const data = await response.json();
  if (!data || typeof data.files !== 'object' || Array.isArray(data.files) || !data.version) {
    throw new Error('Invalid asset-manifest.json format');
  }
  return data;
}

async function downloadFileIntoCache(targetCache, relPath, hash) {
  const canonicalUrl = resolveUrl(relPath);
  const bust = hash ? String(hash).slice(0, 12) : String(Date.now());
  const fetchUrl = `${canonicalUrl}?h=${encodeURIComponent(bust)}`;
  const response = await fetch(fetchUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to fetch ${relPath}: HTTP ${response.status}`);
  const blob = await response.blob();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  const cleanResponse = new Response(blob, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
  await targetCache.put(canonicalUrl, cleanResponse);
  return relPath;
}

async function syncAssets(reason) {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    const localManifest = await readLocalManifest();
    const isInitialInstall = !localManifest;
    const localStats = calcManifestStats(localManifest);
    const localVersion = localManifest ? localManifest.version : null;
    const localFiles = (localManifest && localManifest.files) ? { ...localManifest.files } : {};
    const prevCacheName = (localManifest && localManifest.cacheName) || LEGACY_ASSETS_CACHE;

    await broadcast({
      type: 'SYNC_START',
      reason,
      localVersion,
      totalFiles: localStats.totalFiles,
      totalBytes: localStats.totalBytes
    });

    let remoteManifest;
    try {
      remoteManifest = await fetchRemoteManifest();
    } catch (err) {
      const result = {
        type: 'SYNC_RESULT',
        status: 'offline',
        reason,
        localVersion,
        remoteVersion: null,
        version: localVersion,
        downloaded: [],
        downloadedBytes: 0,
        deleted: [],
        totalFiles: localStats.totalFiles,
        totalBytes: localStats.totalBytes,
        isInitialInstall,
        error: String(err && err.message ? err.message : err)
      };
      await broadcast(result);
      return result;
    }

    const prevCache = await caches.open(prevCacheName);
    const canReusePrevCache = Boolean(localManifest && localManifest.cacheName);
    const remoteFiles = remoteManifest.files;
    const remotePaths = Object.keys(remoteFiles);
    const remoteStats = calcManifestStats(remoteManifest);
    const targetCacheName = cacheNameForVersion(remoteManifest.version);
    const needsMigration = prevCacheName !== targetCacheName;

    // 1. Determine which files need network download vs. can be copied locally from prevCache (hash-verified!)
    const toDownload = [];
    const toCopy = [];
    for (const relPath of remotePaths) {
      const remoteEntry = remoteFiles[relPath];
      const localEntry = localFiles[relPath];
      const hashMatches = canReusePrevCache && Boolean(localEntry && localEntry.hash === remoteEntry.hash);

      if (hashMatches) {
        const cached = await prevCache.match(resolveUrl(relPath));
        if (cached) {
          if (needsMigration) toCopy.push({ relPath, cached });
          continue;
        }
      }
      toDownload.push(relPath);
    }

    // Priority order: Tier 1 (HTML/CSS/JS/JSON) -> Tier 2 (icons/mascots) -> Tier 3 (.m4a audio)
    toDownload.sort((a, b) => {
      const pa = filePriority(a);
      const pb = filePriority(b);
      if (pa !== pb) return pa - pb;
      const sa = (remoteFiles[a] && remoteFiles[a].size) || 0;
      const sb = (remoteFiles[b] && remoteFiles[b].size) || 0;
      return sa - sb;
    });

    const toDelete = Object.keys(localFiles).filter((relPath) => !remoteFiles[relPath]);

    if (!needsMigration && toDownload.length === 0 && toDelete.length === 0) {
      cachedActiveCacheName = prevCacheName;
      const result = {
        type: 'SYNC_RESULT',
        status: 'up-to-date',
        reason,
        localVersion: remoteManifest.version,
        remoteVersion: remoteManifest.version,
        version: remoteManifest.version,
        downloaded: [],
        downloadedBytes: 0,
        deleted: [],
        failed: [],
        totalFiles: remoteStats.totalFiles,
        totalBytes: remoteStats.totalBytes,
        isInitialInstall: false
      };
      await broadcast(result);
      return result;
    }

    const bytesToDownload = toDownload.reduce((sum, relPath) => {
      const entry = remoteFiles[relPath];
      return sum + (entry && typeof entry.size === 'number' ? entry.size : 0);
    }, 0);

    // 2. Build the complete target snapshot in targetCache WITHOUT mutating prevCache
    const targetCache = needsMigration ? await caches.open(targetCacheName) : prevCache;

    // Copy unchanged files locally from prevCache -> targetCache (zero network cost!)
    for (const item of toCopy) {
      await targetCache.put(resolveUrl(item.relPath), item.cached.clone());
    }

    const downloaded = [];
    const failed = [];
    let bytesDownloaded = 0;

    if (toDownload.length > 0) {
      await broadcast({
        type: 'SYNC_PROGRESS',
        localVersion,
        remoteVersion: remoteManifest.version,
        totalFiles: remoteStats.totalFiles,
        totalBytes: remoteStats.totalBytes,
        filesToDownload: toDownload.length,
        filesDownloaded: 0,
        bytesToDownload,
        bytesDownloaded: 0,
        currentFile: toDownload[0]
      });
    }

    // 3. Download changed/missing files in priority order, yielding to interactive exercise fetches
    const queue = toDownload.slice();
    async function worker() {
      while (queue.length > 0) {
        await waitForInteractiveYield();
        const relPath = queue.shift();
        if (!relPath) break;
        try {
          const entry = remoteFiles[relPath];
          await downloadFileIntoCache(targetCache, relPath, entry && entry.hash);
          downloaded.push(relPath);
          bytesDownloaded += (entry && typeof entry.size === 'number') ? entry.size : 0;

          await broadcast({
            type: 'SYNC_PROGRESS',
            localVersion,
            remoteVersion: remoteManifest.version,
            totalFiles: remoteStats.totalFiles,
            totalBytes: remoteStats.totalBytes,
            filesToDownload: toDownload.length,
            filesDownloaded: downloaded.length,
            bytesToDownload,
            bytesDownloaded,
            currentFile: relPath
          });
        } catch (_) {
          failed.push(relPath);
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

    const allSucceeded = failed.length === 0;

    // 4. ATOMIC COMMIT: Only flip active cache when EVERY file in the new version is ready
    if (!allSucceeded) {
      if (needsMigration) await caches.delete(targetCacheName);
      const result = {
        type: 'SYNC_RESULT',
        status: 'partial',
        reason,
        localVersion,
        remoteVersion: remoteManifest.version,
        version: localVersion,
        downloaded,
        downloadedBytes: bytesDownloaded,
        deleted: [],
        failed,
        totalFiles: localStats.totalFiles,
        totalBytes: localStats.totalBytes,
        isInitialInstall
      };
      await broadcast(result);
      return result;
    }

    if (!needsMigration) {
      for (const relPath of toDelete) {
        await targetCache.delete(resolveUrl(relPath));
      }
    }

    const updatedLocalManifest = {
      version: remoteManifest.version,
      cacheName: targetCacheName,
      generatedAt: remoteManifest.generatedAt || null,
      files: remoteFiles
    };
    await writeLocalManifest(updatedLocalManifest);
    await cleanupOldCaches(targetCacheName);

    const hasChanges = downloaded.length > 0 || toDelete.length > 0;
    const status = hasChanges ? 'updated' : 'up-to-date';

    const result = {
      type: 'SYNC_RESULT',
      status,
      reason,
      localVersion: updatedLocalManifest.version,
      remoteVersion: remoteManifest.version,
      version: updatedLocalManifest.version,
      downloaded,
      downloadedBytes: bytesDownloaded,
      deleted: toDelete,
      failed: [],
      totalFiles: remoteStats.totalFiles,
      totalBytes: remoteStats.totalBytes,
      isInitialInstall
    };

    await broadcast(result);
    return result;
  })();

  try {
    return await activeSyncPromise;
  } finally {
    activeSyncPromise = null;
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const activeName = await getActiveCacheName();
      if (activeName) {
        await cleanupOldCaches(activeName);
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CHECK_UPDATES') {
    event.waitUntil(syncAssets(data.reason || 'client'));
  } else if (data.type === 'GET_STATUS') {
    event.waitUntil(
      (async () => {
        const local = await readLocalManifest();
        const stats = calcManifestStats(local);
        if (event.source) {
          event.source.postMessage({
            type: 'SYNC_INFO',
            version: local ? local.version : null,
            localVersion: local ? local.version : null,
            totalFiles: stats.totalFiles,
            totalBytes: stats.totalBytes
          });
        }
      })()
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith(`/${MANIFEST_PATH}`) || url.pathname === `/${MANIFEST_PATH}`) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  event.respondWith(
    (async () => {
      const scopeUrl = new URL(self.registration.scope);
      const scopeNoSlash = scopeUrl.pathname.replace(/\/$/, '');
      const isDirRoot = url.pathname === scopeUrl.pathname || url.pathname === scopeNoSlash;
      const cleanUrl = isDirRoot ? resolveUrl('index.html') : `${url.origin}${url.pathname}`;

      // 1. Atomic versioned cache (instant offline hit for all MPA pages & assets)
      const activeCacheName = await getActiveCacheName();
      if (activeCacheName) {
        const assetsCache = await caches.open(activeCacheName);
        const hit = (await assetsCache.match(cleanUrl)) || (await assetsCache.match(req));
        if (hit) return hit;
      }

      // 2. Runtime cache (instant hit for exercises opened before initial background sync finishes)
      const runtimeCache = await caches.open(RUNTIME_CACHE);
      const rtHit = (await runtimeCache.match(cleanUrl)) || (await runtimeCache.match(req));
      if (rtHit) return rtHit;

      // 3. Priority network fetch (pauses background precacher so active exercise loads immediately!)
      inFlightInteractive += 1;
      try {
        const networkResponse = await fetch(req);
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          runtimeCache.put(cleanUrl, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      } catch (err) {
        if (req.mode === 'navigate' && activeCacheName) {
          const assetsCache = await caches.open(activeCacheName);
          const fallback = await assetsCache.match(resolveUrl('index.html'));
          if (fallback) return fallback;
        }
        throw err;
      } finally {
        inFlightInteractive = Math.max(0, inFlightInteractive - 1);
      }
    })()
  );
});
