/* Post-paint PWA sync controller (100% compatible with root sw.js SYNC_* protocol, native <dialog>) */
(function (global) {
  'use strict';

  const statusBtn = document.getElementById('pwa-sync-btn');
  const statusDot = document.getElementById('pwa-status-dot');
  const statusText = document.getElementById('pwa-status-text');
  const updateToast = document.getElementById('update-toast');
  const updateToastMsg = document.getElementById('update-toast-msg');
  const updateToastReload = document.getElementById('update-toast-reload');

  const pwaModal = document.getElementById('pwa-modal');
  const btnClosePwaModal = document.getElementById('btn-close-pwa-modal');
  const pwaModalStatus = document.getElementById('pwa-modal-status');
  const pwaLocalVersionEl = document.getElementById('pwa-local-version');
  const pwaRemoteVersionEl = document.getElementById('pwa-remote-version');
  const pwaTotalSizeEl = document.getElementById('pwa-total-size');
  const pwaProgressBar = document.getElementById('pwa-progressbar');
  const pwaProgressFill = document.getElementById('pwa-progress-fill');
  const pwaProgressCaption = document.getElementById('pwa-progress-caption');
  const btnPwaCheck = document.getElementById('btn-pwa-check');
  const btnPwaReload = document.getElementById('btn-pwa-reload');

  const RUNNING_VERSION = global.__CHOIR_APP_VERSION__ || null;
  let swRegistration = null;
  let swRegisterPromise = null;
  let lastCheckTime = 0;

  try {
    const bootUrl = new URL(global.location.href);
    if (bootUrl.searchParams.has('v')) {
      bootUrl.searchParams.delete('v');
      const cleaned = `${bootUrl.pathname}${bootUrl.search}${bootUrl.hash}`;
      global.history.replaceState(null, '', cleaned || './');
    }
  } catch (_) {}

  const pwaState = {
    mode: 'ready',
    localVersion: RUNNING_VERSION,
    remoteVersion: null,
    totalFiles: 0,
    totalBytes: 0,
    progressPct: 100,
    progressText: 'Gotowe offline',
    statusLabel: 'Sprawdzanie wersji...',
    pendingReload: false
  };

  function reloadApp() {
    if (swRegistration && swRegistration.waiting) {
      try { swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (_) {}
    }
    try {
      const nextUrl = new URL(global.location.href);
      const ver = pwaState.remoteVersion || pwaState.localVersion || String(Date.now());
      nextUrl.searchParams.set('v', String(ver).slice(0, 8));
      global.location.replace(nextUrl.toString());
    } catch (_) {
      global.location.reload();
    }
  }

  function isNewerCachedVersion(cachedVer) {
    return Boolean(RUNNING_VERSION && cachedVer && RUNNING_VERSION !== cachedVer);
  }

  function formatVersion(ver) {
    return ver ? `v${String(ver).slice(0, 6)}` : '—';
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${Math.round(kb)} KB`;
    return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
  }

  function formatFileCount(count) {
    if (count === 1) return '1 plik';
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return `${count} pliki`;
    return `${count} plików`;
  }

  function setStatusPill(mode, text) {
    if (!statusDot || !statusText) return;
    statusDot.className = 'pwa-status-dot';
    if (mode === 'syncing' || mode === 'downloading') statusDot.classList.add('pwa-status-dot--syncing');
    else if (mode === 'offline') statusDot.classList.add('pwa-status-dot--offline');
    statusText.textContent = text;
  }

  function renderPwaModal() {
    if (!pwaModal) return;
    if (pwaModalStatus) pwaModalStatus.textContent = pwaState.statusLabel;
    if (pwaLocalVersionEl) pwaLocalVersionEl.textContent = formatVersion(RUNNING_VERSION || pwaState.localVersion);
    if (pwaRemoteVersionEl) {
      pwaRemoteVersionEl.textContent = pwaState.mode === 'offline'
        ? 'Offline'
        : formatVersion(pwaState.remoteVersion || pwaState.localVersion);
    }
    if (pwaTotalSizeEl) {
      pwaTotalSizeEl.textContent = pwaState.totalFiles > 0
        ? `${formatBytes(pwaState.totalBytes)} (${formatFileCount(pwaState.totalFiles)})`
        : '—';
    }
    const clampedPct = Math.min(100, Math.max(0, Math.round(pwaState.progressPct)));
    if (pwaProgressFill) {
      pwaProgressFill.style.width = `${clampedPct}%`;
      pwaProgressFill.classList.toggle('is-indeterminate', pwaState.mode === 'syncing');
    }
    if (pwaProgressBar) pwaProgressBar.setAttribute('aria-valuenow', String(clampedPct));
    if (pwaProgressCaption) pwaProgressCaption.textContent = pwaState.progressText;
    if (btnPwaCheck) {
      btnPwaCheck.disabled = pwaState.mode === 'syncing' || pwaState.mode === 'downloading';
      btnPwaCheck.hidden = pwaState.pendingReload;
    }
    if (btnPwaReload) btnPwaReload.hidden = !pwaState.pendingReload;
  }

  function openPwaModal() {
    if (!pwaModal) return;
    renderPwaModal();
    if (global.FastShell) global.FastShell.openDialog(pwaModal);
    else pwaModal.hidden = false;
    if (!pwaState.pendingReload) triggerUpdateCheck('manual', true);
  }

  function closePwaModal() {
    if (!pwaModal) return;
    if (global.FastShell) global.FastShell.closeDialog(pwaModal);
    else pwaModal.hidden = true;
  }

  function showUpdateToast(downloadedCount, version) {
    if (!updateToast || !updateToastMsg) return;
    if (downloadedCount > 0) updateToastMsg.textContent = `Zaktualizowano (${formatFileCount(downloadedCount)}) — odśwież`;
    else if (version) updateToastMsg.textContent = `Nowa wersja (${formatVersion(version)}) — odśwież`;
    else updateToastMsg.textContent = 'Dostępna nowa wersja aplikacji — odśwież';
    updateToast.hidden = false;
  }

  async function ensureSwRegistered() {
    if (!('serviceWorker' in navigator)) return null;
    if (swRegistration) return swRegistration;
    if (!swRegisterPromise) {
      swRegisterPromise = navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          swRegistration = reg;
          return reg;
        })
        .catch((err) => {
          swRegisterPromise = null;
          throw err;
        });
    }
    return swRegisterPromise;
  }

  async function triggerUpdateCheck(reason, force) {
    const now = Date.now();
    if (!force && now - lastCheckTime < 15000) return;
    lastCheckTime = now;

    if (!navigator.onLine) {
      pwaState.mode = 'offline';
      pwaState.statusLabel = 'Tryb offline';
      pwaState.progressPct = 100;
      pwaState.progressText = 'Brak sieci — aplikacja korzysta z zapisanych plików.';
      setStatusPill('offline', `Tryb offline${pwaState.localVersion ? ' · ' + formatVersion(pwaState.localVersion) : ''}`);
      renderPwaModal();
      return;
    }

    try {
      await ensureSwRegistered();
      if (swRegistration) swRegistration.update().catch(() => {});
      const readyReg = await navigator.serviceWorker.ready;
      const worker = readyReg.active || navigator.serviceWorker.controller;
      if (worker) worker.postMessage({ type: 'CHECK_UPDATES', reason });
    } catch (_) {}
  }

  function handleServiceWorkerMessage(event) {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'SYNC_START') {
      if (pwaState.pendingReload) return;
      pwaState.mode = 'syncing';
      if (msg.localVersion) pwaState.localVersion = msg.localVersion;
      if (msg.totalFiles) pwaState.totalFiles = msg.totalFiles;
      if (msg.totalBytes) pwaState.totalBytes = msg.totalBytes;
      pwaState.statusLabel = 'Sprawdzanie aktualizacji...';
      pwaState.progressPct = 100;
      pwaState.progressText = 'Porównywanie skrótów plików z serwerem...';
      setStatusPill('syncing', 'Sprawdzanie aktualizacji...');
      renderPwaModal();
      return;
    }

    if (msg.type === 'SYNC_PROGRESS') {
      pwaState.mode = 'downloading';
      if (msg.localVersion) pwaState.localVersion = msg.localVersion;
      if (msg.remoteVersion) pwaState.remoteVersion = msg.remoteVersion;
      if (msg.totalFiles) pwaState.totalFiles = msg.totalFiles;
      if (msg.totalBytes) pwaState.totalBytes = msg.totalBytes;
      const pct = msg.bytesToDownload > 0
        ? (msg.bytesDownloaded / msg.bytesToDownload) * 100
        : (msg.filesToDownload > 0 ? (msg.filesDownloaded / msg.filesToDownload) * 100 : 100);
      pwaState.progressPct = pct;
      pwaState.statusLabel = 'Pobieranie offline w tle...';
      pwaState.progressText = `Pobrano ${msg.filesDownloaded} / ${msg.filesToDownload} (${formatBytes(msg.bytesDownloaded)} / ${formatBytes(msg.bytesToDownload)})`;
      setStatusPill('downloading', `Pobieranie ${Math.round(pct)}%...`);
      renderPwaModal();
      return;
    }

    if (msg.type === 'SYNC_INFO') {
      if (msg.version) {
        pwaState.localVersion = msg.version;
        pwaState.totalFiles = msg.totalFiles || 0;
        pwaState.totalBytes = msg.totalBytes || 0;
        pwaState.progressPct = 100;
        if (isNewerCachedVersion(msg.version)) {
          pwaState.pendingReload = true;
          pwaState.mode = 'updated';
          pwaState.remoteVersion = msg.version;
          pwaState.statusLabel = 'Nowa wersja gotowa!';
          pwaState.progressText = `Pobrano ${formatVersion(msg.version)}. Kliknij Odśwież, aby uruchomić.`;
          setStatusPill('ready', `Odśwież · ${formatVersion(msg.version)}`);
          showUpdateToast(0, msg.version);
        } else {
          pwaState.statusLabel = 'Zapisane offline';
          pwaState.progressText = 'Wszystkie pliki zapisane lokalnie.';
          setStatusPill('ready', `Gotowe offline · ${formatVersion(RUNNING_VERSION || msg.version)}`);
        }
        renderPwaModal();
      }
      return;
    }

    if (msg.type === 'SYNC_RESULT') {
      if (msg.version) pwaState.localVersion = msg.version;
      if (msg.remoteVersion) pwaState.remoteVersion = msg.remoteVersion;
      if (typeof msg.totalFiles === 'number') pwaState.totalFiles = msg.totalFiles;
      if (typeof msg.totalBytes === 'number') pwaState.totalBytes = msg.totalBytes;
      const shortVer = msg.version ? ` · ${formatVersion(msg.version)}` : '';
      const needsReload = pwaState.pendingReload || isNewerCachedVersion(msg.version);

      if (msg.status === 'offline') {
        pwaState.mode = 'offline';
        pwaState.statusLabel = 'Tryb offline';
        pwaState.progressPct = 100;
        pwaState.progressText = 'Nie udało się połączyć z serwerem — działasz offline.';
        setStatusPill('offline', `Tryb offline${shortVer}`);
        renderPwaModal();
        return;
      }

      if (msg.status === 'updated') {
        const dlCount = Array.isArray(msg.downloaded) ? msg.downloaded.length : 0;
        const dlBytes = msg.downloadedBytes || 0;
        pwaState.mode = 'updated';
        pwaState.progressPct = 100;
        if ((!msg.isInitialInstall && dlCount > 0) || needsReload) {
          pwaState.pendingReload = true;
          pwaState.statusLabel = 'Pobrano nową wersję!';
          pwaState.progressText = dlCount > 0
            ? `Pobrano ${formatFileCount(dlCount)} (${formatBytes(dlBytes)}). Odśwież, aby zastosować.`
            : `Pobrano ${formatVersion(msg.version)}. Odśwież, aby uruchomić.`;
          setStatusPill('ready', `Odśwież${shortVer}`);
          showUpdateToast(dlCount, msg.version);
        } else {
          pwaState.statusLabel = 'Aplikacja gotowa offline';
          pwaState.progressText = `Zapisano wszystkie pliki (${formatBytes(pwaState.totalBytes)}).`;
          setStatusPill('ready', `Gotowe offline${shortVer}`);
        }
        renderPwaModal();
        return;
      }

      if (msg.status === 'partial') {
        pwaState.mode = 'offline';
        pwaState.statusLabel = 'Częściowo pobrano';
        pwaState.progressPct = 60;
        pwaState.progressText = 'Część plików nie mogła zostać pobrana. Spróbuj ponownie.';
        setStatusPill('offline', `Częściowo zapisano${shortVer}`);
        renderPwaModal();
        return;
      }

      if (needsReload) {
        pwaState.pendingReload = true;
        pwaState.mode = 'updated';
        pwaState.statusLabel = 'Nowa wersja gotowa!';
        pwaState.progressText = `Pobrano ${formatVersion(msg.version)}. Kliknij Odśwież, aby uruchomić.`;
        setStatusPill('ready', `Odśwież${shortVer}`);
        showUpdateToast(0, msg.version);
        renderPwaModal();
        return;
      }

      pwaState.mode = 'ready';
      pwaState.statusLabel = 'Masz najnowszą wersję';
      pwaState.progressPct = 100;
      pwaState.progressText = `Wszystkie ${formatFileCount(pwaState.totalFiles)} są aktualne (100%).`;
      setStatusPill('ready', `Gotowe offline${shortVer}`);
      renderPwaModal();
    }
  }

  if (updateToastReload) updateToastReload.addEventListener('click', reloadApp);
  if (btnPwaReload) btnPwaReload.addEventListener('click', reloadApp);
  if (btnPwaCheck) btnPwaCheck.addEventListener('click', () => triggerUpdateCheck('manual', true));
  if (btnClosePwaModal) {
    btnClosePwaModal.addEventListener('click', () => {
      if (global.FastShell) global.FastShell.playUiTap();
      closePwaModal();
    });
  }
  if (pwaModal && global.FastShell) global.FastShell.bindDialogBackdropClose(pwaModal);
  if (statusBtn) {
    statusBtn.addEventListener('click', () => {
      if (global.FastShell) global.FastShell.playUiTap();
      if (pwaState.pendingReload) { reloadApp(); return; }
      openPwaModal();
    });
  }

  function runAfterFirstPaint(callback) {
    const startAfterPaint = () => {
      const raf = global.requestAnimationFrame || ((fn) => global.setTimeout(fn, 16));
      raf(() => {
        raf(() => {
          if (typeof global.requestIdleCallback === 'function') {
            global.requestIdleCallback(() => callback(), { timeout: 1200 });
          } else {
            global.setTimeout(callback, 400);
          }
        });
      });
    };
    if (document.readyState === 'complete') startAfterPaint();
    else global.addEventListener('load', startAfterPaint, { once: true });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    runAfterFirstPaint(async () => {
      try {
        await ensureSwRegistered();
        const readyReg = await navigator.serviceWorker.ready;
        if (readyReg.active) readyReg.active.postMessage({ type: 'GET_STATUS' });
        triggerUpdateCheck('bootstrap', true);
      } catch (err) {
        console.error('SW registration failed:', err);
        pwaState.mode = 'unsupported';
        pwaState.statusLabel = 'Bez trybu offline';
        setStatusPill('offline', 'Bez zapisu offline');
        renderPwaModal();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') triggerUpdateCheck('resume', false);
    });
    global.addEventListener('online', () => triggerUpdateCheck('online', true));
    global.addEventListener('offline', () => {
      pwaState.mode = 'offline';
      pwaState.statusLabel = 'Tryb offline';
      pwaState.progressText = 'Brak połączenia — działasz na zapisanych plikach.';
      setStatusPill('offline', 'Tryb offline');
      renderPwaModal();
    });
  }
})(window);
