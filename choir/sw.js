/* Smart hash-based PWA Service Worker for Próba Chóru */

const ASSETS_CACHE = 'konryd_choir_assets_v1';
const META_CACHE = 'konryd_choir_meta_v1';
const MANIFEST_PATH = 'asset-manifest.json';
const LOCAL_MANIFEST_KEY = '__synced_manifest__.json';
const CONCURRENCY = 4;

let activeSyncPromise = null;

function resolveUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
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
  if (!data || typeof data.files !== 'object') {
    throw new Error('Invalid asset-manifest.json format');
  }
  return data;
}

async function downloadFile(assetsCache, relPath) {
  const canonicalUrl = resolveUrl(relPath);
  const response = await fetch(canonicalUrl, { cache: 'reload' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${relPath}: HTTP ${response.status}`);
  }
  await assetsCache.put(canonicalUrl, response.clone());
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

    const assetsCache = await caches.open(ASSETS_CACHE);
    const remoteFiles = remoteManifest.files;
    const remotePaths = Object.keys(remoteFiles);
    const remoteStats = calcManifestStats(remoteManifest);

    // 1. Determine which files are new, have changed hashes, or are missing from cache
    const toDownload = [];
    for (const relPath of remotePaths) {
      const remoteEntry = remoteFiles[relPath];
      const localEntry = localFiles[relPath];
      const hashChanged = !localEntry || localEntry.hash !== remoteEntry.hash;

      if (hashChanged) {
        toDownload.push(relPath);
      } else {
        const cached = await assetsCache.match(resolveUrl(relPath));
        if (!cached) {
          toDownload.push(relPath);
        }
      }
    }

    const bytesToDownload = toDownload.reduce((sum, relPath) => {
      const entry = remoteFiles[relPath];
      return sum + (entry && typeof entry.size === 'number' ? entry.size : 0);
    }, 0);

    // 2. Determine obsolete files removed from remote manifest
    const toDelete = Object.keys(localFiles).filter((relPath) => !remoteFiles[relPath]);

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

    // 3. Download ONLY changed/missing files in small parallel batches, reporting progress per file
    for (let i = 0; i < toDownload.length; i += CONCURRENCY) {
      const batch = toDownload.slice(i, i + CONCURRENCY);
      await Promise.allSettled(
        batch.map(async (relPath) => {
          try {
            await downloadFile(assetsCache, relPath);
            downloaded.push(relPath);
            localFiles[relPath] = remoteFiles[relPath];
            const entry = remoteFiles[relPath];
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

    // 4. Delete obsolete files
    const deleted = [];
    for (const relPath of toDelete) {
      await assetsCache.delete(resolveUrl(relPath));
      delete localFiles[relPath];
      deleted.push(relPath);
    }

    // 5. Persist updated local manifest
    const allSucceeded = failed.length === 0;
    const updatedLocalManifest = {
      version: allSucceeded
        ? remoteManifest.version
        : (localManifest ? localManifest.version : 'partial'),
      generatedAt: remoteManifest.generatedAt || null,
      files: localFiles
    };
    await writeLocalManifest(updatedLocalManifest);

    const syncedStats = calcManifestStats(updatedLocalManifest);
    const hasChanges = downloaded.length > 0 || deleted.length > 0;
    const status = !allSucceeded
      ? 'partial'
      : (hasChanges ? 'updated' : 'up-to-date');

    const result = {
      type: 'SYNC_RESULT',
      status,
      reason,
      localVersion: updatedLocalManifest.version,
      remoteVersion: remoteManifest.version,
      version: updatedLocalManifest.version,
      downloaded,
      downloadedBytes: bytesDownloaded,
      deleted,
      failed,
      totalFiles: syncedStats.totalFiles,
      totalBytes: syncedStats.totalBytes,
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    syncAssets('install').finally(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== ASSETS_CACHE && name !== META_CACHE)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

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
      const assetsCache = await caches.open(ASSETS_CACHE);

      const scopeUrl = new URL(self.registration.scope);
      const isRootRequest =
        req.mode === 'navigate' ||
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
