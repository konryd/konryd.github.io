/* Smart hash-based atomic PWA Service Worker for Próba Chóru */

const ASSETS_CACHE_PREFIX = 'konryd_choir_assets_';
const LEGACY_ASSETS_CACHE = 'konryd_choir_assets_v1';
const META_CACHE = 'konryd_choir_meta_v1';
const MANIFEST_PATH = 'asset-manifest.json';
const LOCAL_MANIFEST_KEY = '__synced_manifest__.json';
const CONCURRENCY = 2;

let activeSyncPromise = null;
let cachedActiveCacheName = null;

function resolveUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

function cacheNameForVersion(version) {
  return `${ASSETS_CACHE_PREFIX}${version}`;
}

function calcManifestStats(manifest) {
  if (!manifest || !manifest.files || typeof manifest.files !== 'object') {
    return { totalFiles: 0, totalBytes: 0 };
  }
  const entries = Object.values(manifest.files);
  let totalBytes = 0;
  for (const item of entries) {
    if (item && typeof item.size === 'number') {
      totalBytes += item.size;
    }
  }
  return {
    totalFiles: entries.length,
    totalBytes
  };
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
    new Response(body, {
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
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
  return LEGACY_ASSETS_CACHE;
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
  if (!response.ok) {
    throw new Error(`Manifest fetch failed: HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!data || typeof data.files !== 'object' || !data.version) {
    throw new Error('Invalid asset-manifest.json format');
  }
  return data;
}

async function downloadFileIntoCache(targetCache, relPath, hash) {
  const canonicalUrl = resolveUrl(relPath);
  const bust = hash ? String(hash).slice(0, 12) : String(Date.now());
  const fetchUrl = `${canonicalUrl}?h=${encodeURIComponent(bust)}`;
  const response = await fetch(fetchUrl, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${relPath}: HTTP ${response.status}`);
  }
  // Store under canonical URL (without ?h=...) so standard page requests match cleanly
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
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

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

    // 1. Determine which files need network download vs. can be copied locally from prevCache
    const toDownload = [];
    const toCopy = [];
    for (const relPath of remotePaths) {
      const remoteEntry = remoteFiles[relPath];
      const localEntry = localFiles[relPath];
      const hashMatches = canReusePrevCache && Boolean(localEntry && localEntry.hash === remoteEntry.hash);

      if (hashMatches) {
        const cached = await prevCache.match(resolveUrl(relPath));
        if (cached) {
          if (needsMigration) {
            toCopy.push({ relPath, cached });
          }
          continue;
        }
      }
      toDownload.push(relPath);
    }

    const toDelete = Object.keys(localFiles).filter((relPath) => !remoteFiles[relPath]);

    // Fast path: already on this exact atomic versioned cache with every file present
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

    // 2. Build the complete target snapshot in targetCache WITHOUT mutating prevCache!
    const targetCache = needsMigration ? await caches.open(targetCacheName) : prevCache;

    // Copy unchanged files locally from prevCache -> targetCache (zero network cost)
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

    // 3. Download changed/missing files into targetCache in small parallel batches
    for (let i = 0; i < toDownload.length; i += CONCURRENCY) {
      const batch = toDownload.slice(i, i + CONCURRENCY);
      await Promise.allSettled(
        batch.map(async (relPath) => {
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
        })
      );
    }

    const allSucceeded = failed.length === 0;

    // 4. ATOMIC COMMIT: Only flip active cache when EVERY file in the new version is ready!
    if (!allSucceeded) {
      if (needsMigration) {
        // Discard incomplete staged snapshot; keep serving the previous consistent cache
        await caches.delete(targetCacheName);
      }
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

    // Delete obsolete files if updating in-place (same version missing-file repair)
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
  // Activate immediately without blocking first load; offline sync starts after first paint via CHECK_UPDATES
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const activeName = await getActiveCacheName();
      await cleanupOldCaches(activeName);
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
      const activeCacheName = await getActiveCacheName();
      const assetsCache = await caches.open(activeCacheName);

      const scopeUrl = new URL(self.registration.scope);
      const hasStaticAssetExt = /\.(?:svg|png|jpe?g|webp|gif|ico|m4a|mp3|wav|musicxml|xml|json|css|js)$/i.test(url.pathname);
      const isRootRequest =
        (!hasStaticAssetExt && req.mode === 'navigate') ||
        url.pathname === scopeUrl.pathname ||
        url.pathname === `${scopeUrl.pathname}index.html`;

      if (isRootRequest) {
        const indexCached = await assetsCache.match(resolveUrl('index.html'));
        if (indexCached) return indexCached;
      }

      const exactMatch = await assetsCache.match(req);
      if (exactMatch) return exactMatch;

      const cleanUrl = `${url.origin}${url.pathname}`;
      const cleanMatch = await assetsCache.match(cleanUrl);
      if (cleanMatch) return cleanMatch;

      try {
        const networkResponse = await fetch(req);
        return networkResponse;
      } catch (err) {
        if (req.mode === 'navigate') {
          const fallback = await assetsCache.match(resolveUrl('index.html'));
          if (fallback) return fallback;
        }
        throw err;
      }
    })()
  );
});
