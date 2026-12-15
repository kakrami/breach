import { WEAPON_SPECS } from '../game-config.js?v=4.0.0';
import { ONLINE_API } from './endpoint.js?v=4.0.0';
export function installConfigSystem({ configSystem }, { apiBase } = {}) {
  configSystem.ONLINE_API = apiBase ?? ONLINE_API;
  configSystem.GRENADE_LAUNCH_PITCH =
    ((Number(WEAPON_SPECS.grenadeLauncher?.launchPitchDeg) || 0) * Math.PI) / 180;
}
