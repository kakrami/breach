import { APP_VERSION, BUILD_ID, PROTOCOL_VERSION } from '../game-config.js?v=4.14.129';
export function installUpdatesSystem({
  widgetsSystem,
  configSystem,
  feedbackSystem,
  updatesSystem,
  lifecycleSystem,
}) {
  let VERSION_CHECK_INTERVAL_MS,
    VERSION_RELOAD_GUARD_KEY,
    versionCheckPromise,
    versionIntervalId,
    pendingClientUpdate,
    pendingClientUpdateNotice,
    updateReloading;
  VERSION_RELOAD_GUARD_KEY = 'breach:runtime-update-reload';
  versionCheckPromise = null;
  versionIntervalId = 0;
  pendingClientUpdate = null;
  pendingClientUpdateNotice = '';
  updateReloading = false;
  function normalizeVersionMeta(value, source = '') {
    const raw = value && typeof value === 'object' ? value : {};
    const version = String(raw.version ?? raw.game ?? raw.gameVersion ?? '').trim(),
      build = String(raw.build ?? raw.buildId ?? '').trim(),
      n = Number(raw.protocol);
    return {
      version,
      build,
      protocol: Number.isFinite(n) ? Math.floor(n) : 0,
      source,
    };
  }
  function versionMetaDiffers(meta) {
    return (
      !!meta &&
      ((meta.version && meta.version !== APP_VERSION) || (meta.protocol && meta.protocol !== PROTOCOL_VERSION))
    );
  }
  function updateTargetKey(meta) {
    return `${meta?.version || 'unknown'}|${meta?.protocol || 0}`;
  }
  function canReload(state = lifecycleSystem.shell.snapshot()) {
    // Results, lobby and rematch share a socket. Only leaving the room releases it.
    return state.location === 'menu' && !state.connecting && !state.panel;
  }
  function clearSuccessfulUpdateGuard() {
    try {
      sessionStorage.removeItem(VERSION_RELOAD_GUARD_KEY);
    } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('__breach_update') || url.searchParams.has('__breach_reload')) {
      url.searchParams.delete('__breach_update');
      url.searchParams.delete('__breach_reload');
      url.searchParams.delete('__breach_protocol');
      history.replaceState(null, '', url);
    }
  }
  function forceClientUpdateReload(meta) {
    if (updateReloading) return false;
    const now = Date.now(),
      target = updateTargetKey(meta),
      currentUrl = new URL(location.href);
    if (
      currentUrl.searchParams.has('__breach_reload') &&
      currentUrl.searchParams.get('__breach_update') === (meta?.version || 'latest') &&
      Number(currentUrl.searchParams.get('__breach_protocol')) === Number(meta?.protocol || 0)
    ) {
      pendingClientUpdateNotice = 'reload-stalled';
      feedbackSystem.showToast('UPDATE PENDING · REOPEN BREACH', {
        priority: 2,
        key: 'client-update-stalled',
      });
      return false;
    }
    try {
      const old = JSON.parse(sessionStorage.getItem(VERSION_RELOAD_GUARD_KEY) || 'null');
      if (old?.target === target) {
        if (pendingClientUpdateNotice !== 'reload-stalled') {
          pendingClientUpdateNotice = 'reload-stalled';
          feedbackSystem.showToast('UPDATE PENDING · REOPEN BREACH', {
            priority: 2,
            key: 'client-update-stalled',
          });
        }
        return false;
      }
      sessionStorage.setItem(
        VERSION_RELOAD_GUARD_KEY,
        JSON.stringify({
          target,
          at: now,
          runningVersion: APP_VERSION,
          runningBuild: BUILD_ID,
        }),
      );
    } catch {}
    updateReloading = true;
    const url = new URL(location.href);
    url.searchParams.set('__breach_update', meta?.version || 'latest');
    url.searchParams.set('__breach_reload', String(now));
    url.searchParams.set('__breach_protocol', String(meta?.protocol || 0));
    location.replace(url.href);
    return true;
  }
  function requestClientUpdate(meta, { immediate = false } = {}) {
    if (!versionMetaDiffers(meta)) return false;
    pendingClientUpdate = meta;
    if (!immediate && !canReload()) {
      const label = updateTargetKey(meta);
      if (pendingClientUpdateNotice !== label) {
        pendingClientUpdateNotice = label;
        feedbackSystem.showToast('UPDATE READY · APPLIES AT MAIN MENU', {
          priority: 2,
          key: 'client-update-ready',
        });
      }
      return false;
    }
    return forceClientUpdateReload(pendingClientUpdate);
  }
  function maybeApplyPendingClientUpdate(state = null) {
    if (!pendingClientUpdate) return false;
    if (!canReload(state || lifecycleSystem.shell.snapshot())) return false;
    // Let leaveMatch finish clearing the room invite from the URL first.
    queueMicrotask(() => {
      if (pendingClientUpdate && canReload()) forceClientUpdateReload(pendingClientUpdate);
    });
    return true;
  }
  async function fetchVersionMeta(url, source) {
    const target = new URL(url, location.href);
    target.searchParams.set('__check', String(Date.now()));
    const response = await fetch(target, {
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`${source} version check failed`);
    return normalizeVersionMeta(await response.json(), source);
  }
  async function checkForClientUpdate(reason = 'timer') {
    if (versionCheckPromise) return versionCheckPromise;
    versionCheckPromise = (async () => {
      const results = await Promise.allSettled([
        fetchVersionMeta('./version.json', 'client'),
        fetchVersionMeta(`${configSystem.ONLINE_API}/health`, 'server'),
      ]);
      const clientMeta = results[0].status === 'fulfilled' ? results[0].value : null,
        serverMeta = results[1].status === 'fulfilled' ? results[1].value : null;
      const clientProtocolChanged = !!clientMeta?.protocol && clientMeta.protocol !== PROTOCOL_VERSION;
      const serverProtocolChanged = !!serverMeta?.protocol && serverMeta.protocol !== PROTOCOL_VERSION;
      if (clientProtocolChanged || serverProtocolChanged) {
        // Two repos deploy independently. A protocol-breaking client reload waits
        // until version.json and the live server report the same new protocol.
        if (
          clientMeta?.protocol &&
          clientMeta.protocol === serverMeta?.protocol &&
          versionMetaDiffers(clientMeta)
        )
          requestClientUpdate(clientMeta, {
            immediate: true,
          });
        else if (pendingClientUpdateNotice !== 'deploying') {
          pendingClientUpdateNotice = 'deploying';
          feedbackSystem.showToast('UPDATE DEPLOYING · RETRYING', {
            priority: 2,
            key: 'client-update-deploying',
          });
        }
        return;
      }
      if (clientMeta && versionMetaDiffers(clientMeta)) {
        requestClientUpdate(clientMeta);
        return;
      }
      if (clientMeta) {
        pendingClientUpdate = null;
        clearSuccessfulUpdateGuard();
        pendingClientUpdateNotice = '';
      }
    })()
      .catch((error) => console.debug('Breach version check skipped', reason, error))
      .finally(() => {
        versionCheckPromise = null;
      });
    return versionCheckPromise;
  }
  function startVersionWatcher() {
    void checkForClientUpdate('startup');
    if (!versionIntervalId)
      versionIntervalId = setInterval(() => void checkForClientUpdate('interval'), VERSION_CHECK_INTERVAL_MS);
    addEventListener('focus', () => void checkForClientUpdate('focus'), {
      passive: true,
    });
    widgetsSystem.tree.addEventListener(
      'visibilitychange',
      () => {
        if (!widgetsSystem.tree.hidden) void checkForClientUpdate('visible');
      },
      {
        passive: true,
      },
    );
  }
  VERSION_CHECK_INTERVAL_MS = 60 * 1000;
  Object.assign(updatesSystem, { maybeApplyPendingClientUpdate, checkForClientUpdate, startVersionWatcher });
}
