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
    await broadcast({ type: 'SYNC_START', reason });

    const localManifest = await readLocalManifest();
    const isInitialInstall = !localManifest;
    const localFiles = (localManifest && localManifest.files) ? { ...localManifest.files } : {};

    let remoteManifest;
    try {
      remoteManifest = await fetchRemoteManifest();
    } catch (err) {
      const result = {
        type: 'SYNC_RESULT',
        status: 'offline',
        reason,
        version: localManifest ? localManifest.version : null,
        downloaded: [],
        deleted: [],
        totalFiles: Object.keys(localFiles).length,
        isInitialInstall,
        error: String(err && err.message ? err.message : err)
      };
      await broadcast(result);
      return result;
    }

    const assetsCache = await caches.open(ASSETS_CACHE);
    const remoteFiles = remoteManifest.files;
    const remotePaths = Object.keys(remoteFiles);

    // 1. Determine which files are new, have changed hashes, or are missing from cache
    const toDownload = [];
    for (const relPath of remotePaths) {
      const remoteEntry = remoteFiles[relPath];
      const localEntry = localFiles[relPath];
      const hashChanged = !localEntry || localEntry.hash !== remoteEntry.hash;

      if (hashChanged) {
        toDownload.push(relPath);
      } else {
        // Self-heal if cache entry was evicted
        const cached = await assetsCache.match(resolveUrl(relPath));
        if (!cached) {
          toDownload.push(relPath);
        }
      }
    }

    // 2. Determine which previously cached files were removed from the app
    const toDelete = Object.keys(localFiles).filter((relPath) => !remoteFiles[relPath]);

    const downloaded = [];
    const failed = [];

    // 3. Download ONLY changed/missing files in small parallel batches
    for (let i = 0; i < toDownload.length; i += CONCURRENCY) {
      const batch = toDownload.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(
        batch.map(async (relPath) => {
          await downloadFile(assetsCache, relPath);
          return relPath;
        })
      );

      for (let j = 0; j < settled.length; j++) {
        const outcome = settled[j];
        const relPath = batch[j];
        if (outcome.status === 'fulfilled') {
          downloaded.push(relPath);
          localFiles[relPath] = remoteFiles[relPath];
        } else {
          failed.push(relPath);
        }
      }
    }

    // 4. Delete obsolete files that are no longer in the remote manifest
    const deleted = [];
    for (const relPath of toDelete) {
      await assetsCache.delete(resolveUrl(relPath));
      delete localFiles[relPath];
      deleted.push(relPath);
    }

    // 5. Persist updated local manifest (only recording hashes for files actually cached!)
    const allSucceeded = failed.length === 0;
    const updatedLocalManifest = {
      version: allSucceeded
        ? remoteManifest.version
        : (localManifest ? localManifest.version : 'partial'),
      generatedAt: remoteManifest.generatedAt || null,
      files: localFiles
    };
    await writeLocalManifest(updatedLocalManifest);

    const hasChanges = downloaded.length > 0 || deleted.length > 0;
    const status = !allSucceeded
      ? 'partial'
      : (hasChanges ? 'updated' : 'up-to-date');

    const result = {
      type: 'SYNC_RESULT',
      status,
      reason,
      version: updatedLocalManifest.version,
      downloaded,
      deleted,
      failed,
      totalFiles: remotePaths.length,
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
      // Clean up any legacy cache names if ever renamed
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
        if (event.source) {
          event.source.postMessage({
            type: 'SYNC_INFO',
            version: local ? local.version : null,
            totalFiles: local && local.files ? Object.keys(local.files).length : 0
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

  // Never serve asset-manifest.json from cache
  if (url.pathname.endsWith(`/${MANIFEST_PATH}`) || url.pathname === `/${MANIFEST_PATH}`) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  event.respondWith(
    (async () => {
      const assetsCache = await caches.open(ASSETS_CACHE);

      // Map navigation requests or scope root to cached index.html
      const scopeUrl = new URL(self.registration.scope);
      const isRootRequest =
        req.mode === 'navigate' ||
        url.pathname === scopeUrl.pathname ||
        url.pathname === `${scopeUrl.pathname}index.html`;

      if (isRootRequest) {
        const indexCached = await assetsCache.match(resolveUrl('index.html'));
        if (indexCached) return indexCached;
      }

      // Match exact URL or canonical URL without query params
      const exactMatch = await assetsCache.match(req);
      if (exactMatch) return exactMatch;

      const cleanUrl = `${url.origin}${url.pathname}`;
      const cleanMatch = await assetsCache.match(cleanUrl);
      if (cleanMatch) return cleanMatch;

      // Fallback to network (and cache if same-scope)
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
