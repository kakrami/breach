import { createMoonSupplyPresentation } from '../mode-presentation.js?v=4.14.86';
export function installMoonSystem({
  graphicsSystem,
  rulesSystem,
  moonSystem,
  matchSystem,
  playerSystem,
  soundSystem,
  lifecycleSystem,
  equipmentSystem,
}) {
  let moonSupplyView, moonSupplyPhase, moonSupplyAnnounced;
  moonSupplyView = null;
  moonSupplyPhase = 'idle';
  moonSupplyAnnounced = '';
  function clearMoonSupply() {
    moonSystem.moonSupplyData = {
      flyby: null,
      pickups: [],
    };
    moonSupplyView?.dispose();
    moonSupplyView = null;
    moonSupplyPhase = 'idle';
    moonSupplyAnnounced = '';
  }
  function syncMoonSupply(snapshot = {}, quiet = false) {
    if (rulesSystem.currentGameMode() !== 'moon' || matchSystem.matchState.status !== 'active') return;
    moonSystem.moonSupplyData = {
      flyby: snapshot.flyby || null,
      pickups: Array.isArray(snapshot.pickups) ? snapshot.pickups : [],
    };
    if (graphicsSystem.scene && graphicsSystem.THREE && !moonSupplyView) {
      moonSupplyView = createMoonSupplyPresentation(graphicsSystem.THREE);
      graphicsSystem.scene.add(moonSupplyView.root);
    }
    moonSupplyView?.sync(moonSystem.moonSupplyData);
    const flyby = moonSystem.moonSupplyData.flyby;
    if (flyby && flyby.id !== moonSupplyAnnounced) {
      moonSupplyAnnounced = flyby.id;
      if (!quiet && lifecycleSystem.shell.inMatch) {
        soundSystem.playSoundCue('ksUfoInbound', 0.55, {
          priority: 3,
        });
      }
    }
  }
  function updateMoonSupply() {
    if (rulesSystem.currentGameMode() !== 'moon') return;
    if (!moonSupplyView && graphicsSystem.scene && graphicsSystem.THREE)
      syncMoonSupply(moonSystem.moonSupplyData, true);
    const phase = moonSupplyView?.update(matchSystem.serverNow()) || 'idle';
    if (phase !== moonSupplyPhase && phase === 'beam' && lifecycleSystem.shell.inMatch)
      soundSystem.playSoundCue('ksUfoBeam', 0.4, {
        priority: 2,
      });
    moonSupplyPhase = phase;
  }
  function applyMoonSupplyClaim(message) {
    if (rulesSystem.currentGameMode() !== 'moon') return;
    if (Number.isFinite(Number(message.hp))) playerSystem.hp = Math.max(0, Math.min(100, Number(message.hp)));
    if (message.ammo) playerSystem.ammo = equipmentSystem.normalizeClientAmmo(message.ammo);
    soundSystem.soundHitmarker();
    playerSystem.syncLocalStatus();
  }
  moonSystem.moonSupplyData = {
    flyby: null,
    pickups: [],
  };
  Object.assign(moonSystem, { clearMoonSupply, syncMoonSupply, updateMoonSupply, applyMoonSupplyClaim });
}
