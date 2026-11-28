(function (global) {
  'use strict';

  const statusBtn = document.getElementById('pwa-sync-btn');
  const statusDot = document.getElementById('pwa-status-dot');
  const statusText = document.getElementById('pwa-status-text');
  const updateToast = document.getElementById('update-toast');
  const updateToastMsg = document.getElementById('update-toast-msg');
  const updateToastReload = document.getElementById('update-toast-reload');

  let swRegistration = null;
  let lastCheckTime = 0;

  function setStatus(mode, text) {
    if (!statusDot || !statusText) return;
    statusDot.className = 'pwa-status-dot';
    if (mode === 'syncing') statusDot.classList.add('pwa-status-dot--syncing');
    if (mode === 'offline') statusDot.classList.add('pwa-status-dot--offline');
    statusText.textContent = text;
  }

  function showUpdateToast(downloadedCount) {
    if (!updateToast || !updateToastMsg) return;
    const fileLabel = downloadedCount === 1
      ? '1 plik'
      : (downloadedCount >= 2 && downloadedCount <= 4 ? `${downloadedCount} pliki` : `${downloadedCount} plików`);
    updateToastMsg.textContent = `Zaktualizowano (${fileLabel}) — odśwież`;
    updateToast.hidden = false;
  }

  async function triggerUpdateCheck(reason, force) {
    const now = Date.now();
    if (!force && now - lastCheckTime < 15000) {
      return;
    }
    lastCheckTime = now;

    if (!navigator.onLine) {
      setStatus('offline', 'Tryb offline');
      return;
    }

    try {
      if (swRegistration) {
        swRegistration.update().catch(() => {});
      }
      const readyReg = await navigator.serviceWorker.ready;
      const worker = readyReg.active || navigator.serviceWorker.controller;
      if (worker) {
        worker.postMessage({ type: 'CHECK_UPDATES', reason });
      }
    } catch (_) {
      // Service worker unavailable
    }
  }

  function handleServiceWorkerMessage(event) {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'SYNC_START') {
      setStatus('syncing', 'Sprawdzanie aktualizacji...');
      return;
    }

    if (msg.type === 'SYNC_INFO') {
      if (msg.version) {
        setStatus('ready', `Gotowe offline · v${msg.version.slice(0, 6)}`);
      }
      return;
    }

    if (msg.type === 'SYNC_RESULT') {
      const shortVer = msg.version ? ` · v${msg.version.slice(0, 6)}` : '';
      if (msg.status === 'offline') {
        setStatus('offline', `Tryb offline${shortVer}`);
        return;
      }

      if (msg.status === 'updated') {
        setStatus('ready', `Zaktualizowano${shortVer}`);
        if (!msg.isInitialInstall && Array.isArray(msg.downloaded) && msg.downloaded.length > 0) {
          showUpdateToast(msg.downloaded.length);
        }
        return;
      }

      if (msg.status === 'partial') {
        setStatus('offline', `Częściowo zapisano${shortVer}`);
        return;
      }

      setStatus('ready', `Gotowe offline${shortVer}`);
    }
  }

  if (updateToastReload) {
    updateToastReload.addEventListener('click', () => {
      global.location.reload();
    });
  }

  if (statusBtn) {
    statusBtn.addEventListener('click', () => {
      triggerUpdateCheck('manual', true);
    });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);

    global.addEventListener('load', async () => {
      try {
        swRegistration = await navigator.serviceWorker.register('./sw.js', { scope: './' });

        // Query current cached version right away
        const readyReg = await navigator.serviceWorker.ready;
        if (readyReg.active) {
          readyReg.active.postMessage({ type: 'GET_STATUS' });
        }

        // Kick off background hash-diff sync on bootstrap
        triggerUpdateCheck('bootstrap', true);
      } catch (err) {
        console.error('Service Worker registration failed:', err);
        setStatus('offline', 'Bez zapisu offline');
      }
    });

    // Check for hash changes when returning to the installed PWA
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerUpdateCheck('resume', false);
      }
    });

    global.addEventListener('online', () => {
      triggerUpdateCheck('online', true);
    });

    global.addEventListener('offline', () => {
      setStatus('offline', 'Tryb offline');
    });
  } else {
    setStatus('offline', 'Przeglądarka bez PWA');
  }
})(window);
