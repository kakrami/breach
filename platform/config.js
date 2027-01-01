import { WEAPON_SPECS } from '../game-config.js?v=4.14.139';
export function installConfigSystem({ configSystem }, { apiBase } = {}) {
  configSystem.ONLINE_API = apiBase ?? 'https://breach-online.kianoushakrami.workers.dev';
  configSystem.GRENADE_LAUNCH_PITCH =
    ((Number(WEAPON_SPECS.grenadeLauncher?.launchPitchDeg) || 0) * Math.PI) / 180;
}
