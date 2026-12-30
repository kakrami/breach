import { DEFAULT_MAP_ID, normalizeMapId } from '../game-config.js?v=4.14.135';
import { matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.135';
export function installLibrarySystem({
  widgetsSystem,
  mapsSystem,
  configSystem,
  librarySystem,
  controlsSystem,
  identitySystem,
  sessionSystem,
  matchSystem,
  feedbackSystem,
  lobbySystem,
  devicesSystem,
  controllerNavigationSystem,
}) {
  let OFFICIAL_MAP_GALLERY;
  librarySystem.mapGalleryTab = 'official';
  librarySystem.mapLibraryMine = [];
  librarySystem.mapLibraryLoading = false;
  librarySystem.selectedLibraryMap = null;
  librarySystem.pendingMapDelete = null;
  async function mapLibraryRequest(path, payload = {}) {
    const response = await fetch(`${configSystem.ONLINE_API}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        client: identitySystem.clientId,
        auth: identitySystem.clientAuth,
        ...payload,
      }),
      cache: 'no-store',
    });
    let data = {};
    try {
      data = await response.json();
    } catch {}
    if (!response.ok) throw new Error(data.error || 'Map library unavailable.');
    return data;
  }
  async function refreshMapLibrary({ quiet = false } = {}) {
    if (librarySystem.mapLibraryLoading) return;
    librarySystem.mapLibraryLoading = true;
    try {
      const data = await mapLibraryRequest('/maps/list');
      librarySystem.mapLibraryMine = Array.isArray(data.mine) ? data.mine : [];
      if (
        librarySystem.selectedLibraryMap?.id &&
        !librarySystem.mapLibraryMine.some((entry) => entry.id === librarySystem.selectedLibraryMap.id)
      ) {
        librarySystem.selectedLibraryMap = null;
        if (
          (lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) === 'custom-map' &&
          mapsSystem.customMapSource === 'library'
        )
          lobbySystem.setLobbyMapDraft(DEFAULT_MAP_ID);
      }
      renderMapGallery();
    } catch (error) {
      if (!quiet)
        feedbackSystem.showToast(`MAP LIBRARY · ${String(error?.message || 'unavailable').slice(0, 70)}`);
    } finally {
      librarySystem.mapLibraryLoading = false;
    }
  }
  function libraryMapLabel(entry) {
    return String(entry?.name || 'UNTITLED MAP')
      .toUpperCase()
      .slice(0, 40);
  }
  function renderMapGallery() {
    const host = controlsSystem.$('lobbyMapGallery');
    if (!host) return;
    const manageable =
      librarySystem.mapGalleryTab === 'mine' &&
      !!librarySystem.selectedLibraryMap?.id &&
      sessionSystem.isMatchAdmin &&
      matchAllowsLobbyEdits(matchSystem.matchState);
    const editBtn = controlsSystem.$('lobbyEditMapBtn'),
      deleteBtn = controlsSystem.$('lobbyDeleteMapBtn');
    if (editBtn) editBtn.disabled = !manageable;
    if (deleteBtn) deleteBtn.disabled = !manageable;
    const editable = sessionSystem.isMatchAdmin && matchAllowsLobbyEdits(matchSystem.matchState);
    host.replaceChildren();
    const rows = librarySystem.mapGalleryTab === 'mine' ? librarySystem.mapLibraryMine : OFFICIAL_MAP_GALLERY;
    if (!rows.length) {
      const empty = widgetsSystem.tree.createElement('div');
      empty.className = 'lobby-map-empty';
      empty.append(
        ...widgetsSystem.uiCopy('NO SAVED MAPS YET', 'Create a map and save it to your Breach library.'),
      );
      host.appendChild(empty);
      return;
    }
    for (const entry of rows) {
      const b = widgetsSystem.tree.createElement('button');
      b.type = 'button';
      b.className = 'lobby-map-choice';
      b.dataset.mapSource = entry.source || 'user';
      if (entry.source === 'official') {
        b.dataset.lobbyMapChoice = entry.id;
        b.disabled = !editable;
        b.classList.toggle('active', (lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) === entry.id);
        b.append(...widgetsSystem.uiCopy(libraryMapLabel(entry), entry.detail || 'Official map'));
        b.addEventListener('click', () => lobbySystem.setLobbyMapDraft(entry.id));
      } else {
        b.dataset.libraryMapId = entry.id;
        b.dataset.controllerKey = `library-map:${entry.id}`;
        b.disabled = !editable;
        b.classList.toggle(
          'active',
          librarySystem.selectedLibraryMap?.id === entry.id &&
            (lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) === 'custom-map',
        );
        const rev = Number(entry.publishedRevision) || 0;
        b.append(
          ...widgetsSystem.uiCopy(libraryMapLabel(entry), rev ? `Published · Revision ${rev}` : 'Draft only'),
          widgetsSystem.uiNode(
            'span',
            `${entry.summary?.buildings || 0} buildings · ${entry.summary?.props || 0} props`,
            'map-revision',
          ),
        );
        b.addEventListener('click', () => void selectLibraryMap(entry));
      }
      host.appendChild(b);
    }
  }
  async function selectLibraryMap(entry,onLive=null) {
    if (lobbySystem.lobbyDisplayMode() === 'moon') {
      feedbackSystem.showToast('SWITCH MODE TO CHOOSE A CUSTOM MAP');
      return;
    }
    if (!sessionSystem.isMatchAdmin || (!onLive && !matchAllowsLobbyEdits(matchSystem.matchState))) return;
    try {
      const data = await mapLibraryRequest('/maps/get', {
        mapId: entry.id,
        revision: Number(entry.publishedRevision) || 0,
      });
      if(onLive)return onLive(data.definition);
      mapsSystem.installCustomMapDefinition(data.definition, {
        persist: true,
        source: 'library',
        quiet: true,
      });
      librarySystem.selectedLibraryMap = {
        id: entry.id,
        name: entry.name,
        revision: data.revision || 0,
      };
      lobbySystem.lobbyMapDraft = 'custom-map';
      lobbySystem.lobbyMapDirty =
        lobbySystem.lobbyMapDraft !== normalizeMapId(mapsSystem.currentMapId) ||
        mapsSystem.customMapFingerprintValue !== mapsSystem.activeCustomMapFingerprint;
      lobbySystem.renderLobbySetupControls();
      lobbySystem.setLobbyActionState();
      lobbySystem.publishLobbySetup(['mapId','customMapDefinition']);
      feedbackSystem.showToast(`MAP READY · ${libraryMapLabel(entry)}`,{key:'map-sync'});
    } catch (error) {
      feedbackSystem.showToast(`MAP LOAD FAILED · ${String(error?.message || 'unavailable').slice(0, 80)}`, {key:'map-sync',
        priority: 3,
      });
    }
  }
  function mapDeletePromptOpen() {
    return !!widgetsSystem.mapDeleteConfirm && !widgetsSystem.mapDeleteConfirm.classList.contains('hide');
  }
  function openMapDeleteConfirm() {
    if (!(
      librarySystem.mapGalleryTab === 'mine' &&
      librarySystem.selectedLibraryMap?.id &&
      sessionSystem.isMatchAdmin &&
      matchAllowsLobbyEdits(matchSystem.matchState)
    ))
      return false;
    const entry = librarySystem.mapLibraryMine.find((item) => item.id === librarySystem.selectedLibraryMap.id);
    if (!entry) return false;
    librarySystem.pendingMapDelete = entry;
    const copy = controlsSystem.$('mapDeleteConfirmText');
    if (copy)
      copy.textContent = `${libraryMapLabel(entry)} and all saved revisions will be removed from My Maps.`;
    widgetsSystem.mapDeleteConfirm.classList.remove('hide');
    controllerNavigationSystem.clearControllerUiEditing();
    controllerNavigationSystem.clearControllerUiFocus();
    if (devicesSystem.controllerInputActive())
      requestAnimationFrame(() =>
        controllerNavigationSystem.setControllerUiFocus(controlsSystem.$('mapDeleteCancelBtn')),
      );
    return true;
  }
  function closeMapDeleteConfirm() {
    if (!mapDeletePromptOpen()) return false;
    librarySystem.pendingMapDelete = null;
    widgetsSystem.mapDeleteConfirm.classList.add('hide');
    controllerNavigationSystem.clearControllerUiFocus();
    return true;
  }
  async function confirmMapDelete() {
    const entry = librarySystem.pendingMapDelete;
    if (!entry) return false;
    const label = libraryMapLabel(entry),
      button = controlsSystem.$('mapDeleteConfirmBtn');
    if (button) button.disabled = true;
    try {
      await mapLibraryRequest('/maps/delete', {
        mapId: entry.id,
      });
      librarySystem.mapLibraryMine = librarySystem.mapLibraryMine.filter((item) => item.id !== entry.id);
      if (librarySystem.selectedLibraryMap?.id === entry.id) {
        librarySystem.selectedLibraryMap = null;
        if (
          (lobbySystem.lobbyMapDraft || mapsSystem.currentMapId) === 'custom-map' &&
          mapsSystem.customMapSource === 'library'
        )
          lobbySystem.setLobbyMapDraft(DEFAULT_MAP_ID);
      }
      librarySystem.pendingMapDelete = null;
      widgetsSystem.mapDeleteConfirm.classList.add('hide');
      renderMapGallery();
      lobbySystem.updateCustomMapLobbyUi();
      lobbySystem.setLobbyActionState();
      feedbackSystem.showToast(`MAP DELETED · ${label}`);
      void refreshMapLibrary({
        quiet: true,
      });
      return true;
    } catch (error) {
      feedbackSystem.showToast(`MAP DELETE FAILED · ${String(error?.message || 'unavailable').slice(0, 80)}`, {
        priority: 3,
      });
      return false;
    } finally {
      if (button) button.disabled = false;
    }
  }
  OFFICIAL_MAP_GALLERY = Object.freeze([
    {
      id: 'highlands',
      name: 'HIGHLANDS',
      detail: 'Open terrain',
      source: 'official',
    },
    {
      id: 'depot',
      name: 'FREIGHT DEPOT',
      detail: 'Industrial lanes',
      source: 'official',
    },
    {
      id: 'yard',
      name: 'CONTAINER YARD',
      detail: 'Dense cover',
      source: 'official',
    },
    {
      id: 'rig',
      name: 'DUST RIG',
      detail: 'Close quarters',
      source: 'official',
    },
    { id: 'switchback', name: 'SWITCHBACK', detail: 'Desert streets', source: 'official' },
    { id: 'foundry', name: 'FOUNDRY', detail: 'Industrial works', source: 'official' },
  ]);
  Object.assign(librarySystem, {
    refreshMapLibrary,
    renderMapGallery,
    selectLibraryMap,
    mapDeletePromptOpen,
    openMapDeleteConfirm,
    closeMapDeleteConfirm,
    confirmMapDelete,
  });
}
