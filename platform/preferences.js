import { createSafeStorage } from '../browser-storage.js?v=4.13.0';
export function installPreferencesSystem({ preferencesSystem }) {
  function openStorage() {
    preferencesSystem.preferences = createSafeStorage('localStorage');
  }
  Object.assign(preferencesSystem, { openStorage });
}
