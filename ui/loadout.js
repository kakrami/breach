import { armoryStatRows } from '../armory-stats.js?v=4.14.136';
import {
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  WEAPON_SPECS,
  ATTACHMENT_SLOTS,
  ATTACHMENTS,
  normalizeWeaponAttachments,
  attachmentOptionsForWeapon,
  attachmentModsForWeapon,
  weaponFamily,
  attachmentAccuracyModsForWeapon,
  attachmentAdsMoveAddForWeapon,
  resolveWeaponSpec,
  EQUIPMENT_SPECS, MELEE_SPECS,
  TACTICAL_EQUIPMENT,
  LETHAL_EQUIPMENT,
  normalizeTactical,
  normalizeLethal,
  normalizeMelee,
  LOADOUT_CLASS_IDS, defaultLoadoutClasses, normalizeLoadoutClassId,
  normalizeLoadoutClassName,
  normalizeLoadoutDefinition,
  normalizeLoadoutClasses,
  loadoutClassById,
  normalizeKillstreakSelection,
} from '../game-config.js?v=4.14.136';
import { normalizeTeam, teamKey } from '../team-model.js?v=4.14.136';
import { MATCH_STATUS, matchAllowsLobbyEdits } from '../gameplay-phase.js?v=4.14.136';
import { SHELL_PANEL } from '../app-lifecycle.js?v=4.14.136';
export function installLoadoutSystem({
  replaysSystem,
  widgetsSystem,
  preferencesSystem,
  rulesSystem,
  infectionSystem,
  controlsSystem,
  loadoutSystem,
  identitySystem,
  connectionSystem,
  sessionSystem,
  gearSystem,
  matchSystem,
  playerSystem,
  lobbySystem,
  controllerNavigationSystem,
  chatSystem,
  lifecycleSystem,
  previewSystem,
}) {
  let loadoutHintTimers;
  loadoutSystem.loadoutPreviewDesired = new Map();
  loadoutSystem.loadoutPreviewContexts = new Map();
  loadoutSystem.loadoutAttachmentTrayOpen = new Set();
  loadoutSystem.loadoutPreviewAdsKeys = new Set();
  loadoutSystem.loadoutWeaponPickerOpen = new Set();
  loadoutHintTimers = new Map();
  function renderLoadoutChoiceGrids() {
    const slotItems = {
      primary: PRIMARY_WEAPONS.map((id) => [id, WEAPON_SPECS[id]?.name || id]),
      secondary: SECONDARY_WEAPONS.map((id) => [id, WEAPON_SPECS[id]?.name || id]),
      tactical: TACTICAL_EQUIPMENT.map((id) => [id, EQUIPMENT_SPECS[id]?.name || id]),
      lethal: LETHAL_EQUIPMENT.map((id) => [id, EQUIPMENT_SPECS[id]?.name || id]),
    };
    for (const grid of widgetsSystem.tree.querySelectorAll('[data-loadout-grid]')) {
      const [surface, slot] = String(grid.dataset.loadoutGrid || '').split('-');
      const items = slotItems[slot] || [];
      grid.replaceChildren();
      for (const [id, label] of items) {
        const button = widgetsSystem.tree.createElement('button');
        button.className = 'loadout-choice';
        button.type = 'button';
        button.setAttribute(`data-${surface}-${slot}-choice`, id);
        button.dataset.controllerKey = `loadout:${surface}:${slot}:${id}`;
        const text = widgetsSystem.tree.createElement('strong');
        text.textContent = label;
        button.append(text);
        grid.append(button);
      }
    }
  }
  function flashLoadoutInputHint(surface, duration = 1900) {
    const workspace = widgetsSystem.tree.querySelector(`[data-loadout-workspace="${surface}"]`);
    if (
      !workspace ||
      loadoutSystem.loadoutWorkspaceMode[surface] !== 'item' ||
      !['primary', 'secondary'].includes(loadoutSystem.loadoutFocusSlot[surface])
    )
      return;
    clearTimeout(loadoutHintTimers.get(surface) || 0);
    workspace.classList.add('show-input-hint');
    loadoutHintTimers.set(
      surface,
      setTimeout(() => {
        workspace.classList.remove('show-input-hint');
        loadoutHintTimers.delete(surface);
      }, duration),
    );
  }
  function loadoutSlotWeapon(draft, slot) {
    return slot === 'primary' ? draft.primaryWeapon : draft.secondaryWeapon;
  }
  function loadoutSlotAttachments(draft, slot) {
    return slot === 'primary' ? draft.primaryAttachments : draft.secondaryAttachments;
  }
  function loadoutDraftForSurface(surface) {
    return normalizeLoadoutChoice(
      surface === 'lobby'
        ? lobbySystem.lobbyLoadoutDraft || selectedLoadout()
        : gearSystem.loadoutDraft ||
            gearSystem.loadoutBaseDraft ||
            gearSystem.pendingLoadout ||
            selectedLoadout(),
    );
  }
  function loadoutWeaponStats(weapon, attachments) {
    return armoryStatRows(weapon, attachments, rulesSystem.worldSettings);
  }
  function activeLoadoutAttachmentSlot(surface, weaponSlot, weapon) {
    const key = `${surface}-${weaponSlot}`,
      available = ATTACHMENT_SLOTS.filter((slot) => attachmentOptionsForWeapon(weapon, slot).length),
      selected = loadoutSystem.loadoutAttachmentSlot[key];
    if (!available.includes(selected)) {
      loadoutSystem.loadoutAttachmentSlot[key] = '';
      loadoutSystem.loadoutAttachmentTrayOpen.delete(key);
      return '';
    }
    return selected;
  }
  function renderLoadoutStats(surface, slot, weapon, attachments) {
    const host = widgetsSystem.tree.querySelector(`[data-loadout-stats="${surface}-${slot}"]`);
    if (!host) return;
    host.replaceChildren();
    for (const row of loadoutWeaponStats(weapon, attachments)) {
      const card = widgetsSystem.tree.createElement('div');
      card.className = 'loadout-stat';
      const head = widgetsSystem.tree.createElement('div');
      head.className = 'loadout-stat-head';
      head.append(widgetsSystem.uiNode('span', row.label), widgetsSystem.uiNode('strong', row.display));
      const bar = widgetsSystem.tree.createElement('div');
      bar.className = 'loadout-stat-bar';
      const solid = widgetsSystem.tree.createElement('i');
      solid.className = 'loadout-stat-bar-solid';
      solid.style.width = `${row.solid * 100}%`;
      bar.append(solid);
      if (row.changed) {
        const delta = widgetsSystem.tree.createElement('b');
        delta.className = `loadout-stat-bar-hatch ${row.better ? 'gain' : 'loss'}`;
        delta.style.left = `${row.changeStart * 100}%`;
        delta.style.width = `${row.changeWidth * 100}%`;
        bar.append(delta);
      }
      const marker = widgetsSystem.tree.createElement('em');
      marker.className = 'loadout-stat-baseline-mark';
      marker.style.left = `${row.factoryScore * 100}%`;
      bar.append(marker);
      card.append(head, bar);
      host.append(card);
    }
  }
  function modifierTag(label, mult, { lowerBetter = false } = {}) {
    const n = Number(mult);
    if (!Number.isFinite(n) || Math.abs(n - 1) < 0.005) return null;
    const pct = Math.round(Math.abs(n - 1) * 100),
      up = n > 1,
      good = lowerBetter ? !up : up;
    return {
      text: `${label} ${up ? '+' : '-'}${pct}%`,
      good,
    };
  }
  function attachmentEffectTags(item, weapon) {
    if (!item) return [];
    const tags = [],
      mods = attachmentModsForWeapon(item, weapon),
      accuracyMods = attachmentAccuracyModsForWeapon(item, weapon),
      adsMoveAdd = attachmentAdsMoveAddForWeapon(item, weapon),
      push = (x) => {
        if (x && tags.length < 8) tags.push(x);
      };
    if(item.coverPass) {
      push({text:'ONE LIGHT COVER PANEL',good:true});
      push({text:'REDUCED DAMAGE AFTER COVER',good:false});
    }
    push(modifierTag('DAMAGE', mods.damage));
    if(Number.isFinite(Number(mods.cooldownMs)) && Number(mods.cooldownMs)>0)push(modifierTag('FIRE RATE',1/Number(mods.cooldownMs)));
    push(modifierTag('VELOCITY', mods.bulletSpeed));
    push(modifierTag('RANGE', mods.falloffEnd));
    const recoilVals = [mods.recoilPitch, mods.recoilYaw].map(Number).filter(Number.isFinite);
    if (recoilVals.length) {
      const avg = recoilVals.reduce((a, b) => a + b, 0) / recoilVals.length;
      push(
        modifierTag('RECOIL', avg, {
          lowerBetter: true,
        }),
      );
    }
    push(
      modifierTag('ADS TIME', mods.adsInMs, {
        lowerBetter: true,
      }),
    );
    push(
      modifierTag('SPRINT-OUT', mods.sprintOutMs, {
        lowerBetter: true,
      }),
    );
    push(
      modifierTag('RELOAD', mods.reloadMs, {
        lowerBetter: true,
      }),
    );
    if (adsMoveAdd)
      push({
        text: `ADS MOVE ${adsMoveAdd > 0 ? '+' : ''}${Math.round(adsMoveAdd * 100)}%`,
        good: adsMoveAdd > 0,
      });
    const magAdd = item.magAdd?.[weapon] ?? item.magAdd?.[weaponFamily(weapon)];
    if (magAdd) {
      const add = Number(magAdd) || 0,
        base = Math.max(0, Number(WEAPON_SPECS[weapon]?.mag) || 0),
        next = Math.max(0, base + add);
      push({
        text: `MAG ${base}→${next}`,
        good: add > 0,
      });
    }
    if (accuracyMods) {
      const fields = [
          ['HIP SPREAD', accuracyMods.hipDeg],
          ['ADS SPREAD', accuracyMods.adsDeg],
          ['MOVE SPREAD', accuracyMods.moveDeg],
          ['AIR SPREAD', accuracyMods.airborneDeg],
          ['SLIDE SPREAD', accuracyMods.slideDeg],
          ['FIRE SPREAD', accuracyMods.fireDeg],
          ['MAX FIRE SPREAD', accuracyMods.fireMaxDeg],
        ].filter(([, value]) => Number.isFinite(Number(value)) && Math.abs(Number(value) - 1) >= 0.005),
        vals = fields.map(([, value]) => Number(value));
      if (vals.length) {
        const same = vals.every((value) => Math.abs(value - vals[0]) < 0.005);
        if (same)
          push(
            modifierTag('SPREAD', vals[0], {
              lowerBetter: true,
            }),
          );
        else
          for (const [label, value] of fields)
            push(
              modifierTag(label, value, {
                lowerBetter: true,
              }),
            );
      }
    }
    if (item.soundScale && item.soundScale < 1)
      push({
        text: 'QUIETER / OFF RADAR',
        good: true,
      });
    if (item.conditionalRecoilScale)
      push({
        text: `CROUCHED RECOIL -${Math.round((1 - item.conditionalRecoilScale) * 100)}%`,
        good: true,
      });
    if (item.zoomLabel)
      push({
        text: `${item.zoomLabel} ZOOM`,
        good: true,
      });
    else if (item.adsFov)
      push({
        text: `OPTIC ${Math.round(item.adsFov)} FOV`,
        good: true,
      });
    if (item.thermalMode)
      push({
        text: 'THERMAL',
        good: true,
      });
    return tags;
  }
  function attachmentDescriptionForWeapon(item, weapon) {
    if (!item) return '';
    if (item.description) return item.description;
    return attachmentEffectTags(item, weapon)
      .map((tag) => tag.text)
      .join(' · ');
  }
  function loadoutOverviewAttachmentText(weapon, attachments) {
    return ATTACHMENT_SLOTS.map((slot) =>
      attachments?.[slot] ? ATTACHMENTS[attachments[slot]]?.short || ATTACHMENTS[attachments[slot]]?.name : '',
    )
      .filter(Boolean)
      .join(' · ');
  }
  function renderLoadoutOverview(surface, draft) {
    const safe = normalizeLoadoutChoice(draft),
      classes =
        surface === 'lobby'
          ? normalizeLoadoutClasses(
              lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
              selectedLoadout(),
            )
          : normalizeLoadoutClasses(
              gearSystem.matchClassDrafts || gearSystem.loadoutClasses,
              selectedLoadout(),
            ),
      selected = normalizeLoadoutClassId(loadoutSystem.loadoutEditClass[surface] || gearSystem.activeClassId),
      classInfo = loadoutClassById(classes, selected, selectedLoadout()),
      name = widgetsSystem.tree.querySelector(`[data-loadout-overview-name="${surface}"]`);
    if (name) {
      const label = widgetsSystem.tree.createElement('span');
      label.textContent = classInfo.name;
      const icon = widgetsSystem.tree.createElement('span');
      icon.className = 'class-name-edit-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '✎';
      name.replaceChildren(label, icon);
    }
    for (const slot of ['primary', 'secondary']) {
      const key = `${surface}-${slot}`,
        weapon = loadoutSlotWeapon(safe, slot),
        attachments = loadoutSlotAttachments(safe, slot),
        spec = resolveWeaponSpec(weapon, attachments),
        weaponEl = widgetsSystem.tree.querySelector(`[data-loadout-overview-weapon="${key}"]`),
        modsEl = widgetsSystem.tree.querySelector(`[data-loadout-overview-mods="${key}"]`);
      if (weaponEl) {
        weaponEl.textContent = spec.name || weapon;
        weaponEl.parentElement.dataset.previewWeapon = weapon;
      }
      if (modsEl) {
        const text = loadoutOverviewAttachmentText(weapon, attachments);
        modsEl.textContent = text;
        modsEl.hidden = !text;
      }
    }
    const tactical = widgetsSystem.tree.querySelector(
        `[data-loadout-overview-equipment="${surface}-tactical"]`,
      ),
      lethal = widgetsSystem.tree.querySelector(`[data-loadout-overview-equipment="${surface}-lethal"]`);
    if (tactical) tactical.textContent = EQUIPMENT_SPECS[safe.tactical]?.name || safe.tactical;
    if (lethal) lethal.textContent = EQUIPMENT_SPECS[safe.lethal]?.name || safe.lethal;
    const focus = loadoutSystem.loadoutFocusSlot[surface] || 'primary',
      title = widgetsSystem.tree.querySelector(`[data-loadout-item-title="${surface}"]`),
      kicker = widgetsSystem.tree.querySelector(`[data-loadout-item-kicker="${surface}"]`),
      swap = widgetsSystem.tree.querySelector(`[data-loadout-item-swap="${surface}"]`),
      weaponFocus = focus === 'primary' || focus === 'secondary';
    if (title) {
      title.textContent = weaponFocus
        ? resolveWeaponSpec(loadoutSlotWeapon(safe, focus), loadoutSlotAttachments(safe, focus)).name ||
          loadoutSlotWeapon(safe, focus)
        : EQUIPMENT_SPECS[safe[focus]]?.name || safe[focus];
    }
    if (kicker)
      kicker.textContent =
        focus === 'primary'
          ? 'PRIMARY WEAPON'
          : focus === 'secondary'
            ? 'SECONDARY WEAPON'
            : focus === 'tactical'
              ? 'TACTICAL'
              : 'LETHAL';
    if (swap) {
      swap.hidden = !weaponFocus;
      if (weaponFocus) {
        const swapKey = `${surface}-${focus}`;
        swap.dataset.loadoutWeaponPickerToggle = swapKey;
        swap.dataset.controllerKey = `weapon-toggle:${swapKey}`;
      }
    }
    if (name && 'value' in name) name.value = classInfo.name;
  }
  function syncLoadoutFocusedView(surface, draft) {
    const safe = normalizeLoadoutChoice(draft);
    for (const slot of ['primary', 'secondary']) {
      const weapon = loadoutSlotWeapon(safe, slot),
        attachments = loadoutSlotAttachments(safe, slot),
        key = `${surface}-${slot}`;
      renderLoadoutStats(surface, slot, weapon, attachments);
      loadoutSystem.loadoutPreviewDesired.set(key, {
        weapon,
        attachments: {
          ...attachments,
        },
        signature: `${weapon}:${JSON.stringify(attachments || {})}`,
      });
    }
    renderLoadoutOverview(surface, safe);
  }
  function showLoadoutItemPage(surface, item = 'primary', { ensurePreview = true } = {}) {
    const focus = ['primary', 'secondary', 'tactical', 'lethal'].includes(item) ? item : 'primary';
    loadoutSystem.loadoutFocusSlot[surface] = focus;
    for (const page of widgetsSystem.tree.querySelectorAll(`[data-loadout-weapon-page^="${surface}-"]`)) {
      const active = page.dataset.loadoutWeaponPage === `${surface}-${focus}`;
      page.hidden = !active;
      page.inert = !active;
      page.classList.toggle('active', active);
    }
    for (const page of widgetsSystem.tree.querySelectorAll(`[data-loadout-equipment-page^="${surface}-"]`)) {
      const active = page.dataset.loadoutEquipmentPage === `${surface}-${focus}`;
      page.hidden = !active;
      page.inert = !active;
      page.classList.toggle('active', active);
    }
    renderLoadoutOverview(surface, loadoutDraftForSurface(surface));
    if (ensurePreview && (focus === 'primary' || focus === 'secondary')) {
      const key = `${surface}-${focus}`;
      requestAnimationFrame(() => {
        if (loadoutSystem.loadoutPreviewDesired.has(key)) void previewSystem.ensureLoadoutPreviewEngine();
      });
    }
  }
  function syncLobbyLoadoutFocusMode(mode = loadoutSystem.loadoutWorkspaceMode.lobby) {
    const lobby = controlsSystem.$('lobbyScreen'),
      loadoutTab = widgetsSystem.tree.querySelector('[data-lobby-side-tab="loadout"]'),
      focused = !!lobby && loadoutTab?.classList.contains('active') && mode !== 'classes';
    lobby?.classList.toggle('loadout-focused', focused);
  }
  function setLoadoutWorkspaceMode(
    surface,
    mode = 'classes',
    { item = loadoutSystem.loadoutFocusSlot[surface] || 'primary', ensurePreview = true } = {},
  ) {
    const next = ['classes', 'class', 'item'].includes(mode) ? mode : 'classes';
    loadoutSystem.loadoutWorkspaceMode[surface] = next;
    const workspace = widgetsSystem.tree.querySelector(`[data-loadout-workspace="${surface}"]`),
      views = {
        classes: widgetsSystem.tree.querySelector(`[data-loadout-classes-view="${surface}"]`),
        class: widgetsSystem.tree.querySelector(`[data-loadout-class-view="${surface}"]`),
        item: widgetsSystem.tree.querySelector(`[data-loadout-item-view="${surface}"]`),
      };
    if (workspace) workspace.dataset.view = next;
    for (const [name, view] of Object.entries(views))
      if (view) {
        const active = name === next;
        view.hidden = !active;
        view.inert = !active;
        view.classList.toggle('active', active);
      }
    if (surface === 'lobby') syncLobbyLoadoutFocusMode(next);
    if (next === 'item') {
      showLoadoutItemPage(surface, item, {
        ensurePreview,
      });
      requestAnimationFrame(() => flashLoadoutInputHint(surface));
    } else {
      clearTimeout(loadoutHintTimers.get(surface) || 0);
      loadoutHintTimers.delete(surface);
      workspace?.classList.remove('show-input-hint');
      for (const key of [...loadoutSystem.loadoutPreviewAdsKeys])
        if (key.startsWith(`${surface}-`)) setLoadoutAdsPreview(key, false);
      renderLoadoutOverview(surface, loadoutDraftForSurface(surface));
      renderLoadoutClassStrip(surface);
    }
  }
  function setLoadoutAdsPreview(key, active) {
    if (active) loadoutSystem.loadoutPreviewAdsKeys.add(key);
    else loadoutSystem.loadoutPreviewAdsKeys.delete(key);
    widgetsSystem.tree
      .querySelector(`[data-loadout-ads-preview="${key}"]`)
      ?.classList.toggle('active', !!active);
    const ctx = loadoutSystem.loadoutPreviewContexts.get(key);
    if (ctx) ctx.adsPreview = !!active;
  }
  function bindLoadoutWorkspaceTabs() {
    for (const nameButton of widgetsSystem.tree.querySelectorAll('[data-loadout-class-name-edit]')) {
      const surface = nameButton.dataset.loadoutClassNameEdit;
      nameButton.dataset.controllerKey = `class-name:${surface}`;
      nameButton.dataset.textMode = 'class';
      nameButton.dataset.maxlength = '18';
      nameButton.dataset.placeholder = 'CLASS NAME';
      nameButton.addEventListener('click', () => {
        delete nameButton.dataset.renameClassId;
        const classes = loadoutClassesForSurface(surface),
          item = loadoutClassById(classes, loadoutSystem.loadoutEditClass[surface], selectedLoadout());
        nameButton.value = item.name;
        chatSystem.openGameTextEditor(nameButton);
      });
      nameButton.addEventListener('change', () => {
        renameLoadoutClass(
          surface,
          nameButton.dataset.renameClassId || loadoutSystem.loadoutEditClass[surface],
          nameButton.value,
        );
        delete nameButton.dataset.renameClassId;
      });
    }
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-edit-item]')) {
      button.dataset.controllerKey = `class-item:${button.dataset.loadoutEditItem}`;
      button.addEventListener('click', () => {
        const [surface, item] = String(button.dataset.loadoutEditItem || '').split('-');
        loadoutSystem.loadoutAttachmentTrayOpen.delete(`${surface}-${item}`);
        loadoutSystem.loadoutWeaponPickerOpen.delete(`${surface}-${item}`);
        setLoadoutWorkspaceMode(surface, 'item', {
          item,
        });
        if (item === 'primary' || item === 'secondary') {
          renderAttachmentEditor(surface, item, loadoutDraftForSurface(surface));
          const weapon = loadoutSlotWeapon(loadoutDraftForSurface(surface), item),
            first = ATTACHMENT_SLOTS.find((slot) => attachmentOptionsForWeapon(weapon, slot).length);
          if (first)
            controllerNavigationSystem.queueControllerUiFocus(`gunsmith:${surface}-${item}:slot:${first}`);
          else controllerNavigationSystem.queueControllerUiFocus(`weapon-toggle:${surface}-${item}`);
        } else
          controllerNavigationSystem.queueControllerUiFocus(
            `loadout:${surface}:${item}:${loadoutDraftForSurface(surface)[item]}`,
          );
      });
    }
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-back-class]')) {
      button.dataset.controllerKey = `back-class:${button.dataset.loadoutBackClass}`;
      button.addEventListener('click', () => {
        const surface = button.dataset.loadoutBackClass,
          setItem = loadoutSystem.loadoutFocusSlot[surface] || 'primary';
        setLoadoutWorkspaceMode(surface, 'class', {
          ensurePreview: false,
        });
        controllerNavigationSystem.queueControllerUiFocus(`class-item:${surface}-${setItem}`);
      });
    }
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-back-classes]')) {
      button.dataset.controllerKey = `back-classes:${button.dataset.loadoutBackClasses}`;
      button.addEventListener('click', () => {
        const surface = button.dataset.loadoutBackClasses;
        setLoadoutWorkspaceMode(surface, 'classes', {
          ensurePreview: false,
        });
        controllerNavigationSystem.queueControllerUiFocus(
          `class:${surface}:${normalizeLoadoutClassId(loadoutSystem.loadoutEditClass[surface] || gearSystem.activeClassId)}:main`,
        );
      });
    }
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-weapon-picker-toggle]')) {
      const stableKey = button.dataset.loadoutWeaponPickerToggle;
      button.dataset.controllerKey = `weapon-toggle:${stableKey}`;
      button.addEventListener('click', () => {
        const key = button.dataset.loadoutWeaponPickerToggle,
          [surface, slot] = key.split('-');
        if (loadoutSystem.loadoutWeaponPickerOpen.has(key)) {
          loadoutSystem.loadoutWeaponPickerOpen.delete(key);
          renderAttachmentEditor(surface, slot, loadoutDraftForSurface(surface));
          controllerNavigationSystem.queueControllerUiFocus(`weapon-toggle:${key}`);
        } else {
          loadoutSystem.loadoutWeaponPickerOpen.add(key);
          loadoutSystem.loadoutAttachmentTrayOpen.delete(key);
          renderAttachmentEditor(surface, slot, loadoutDraftForSurface(surface));
          controllerNavigationSystem.queueControllerUiFocus(
            `loadout:${surface}:${slot}:${loadoutSlotWeapon(loadoutDraftForSurface(surface), slot)}`,
          );
        }
        renderLoadoutStats(
          surface,
          slot,
          loadoutSlotWeapon(loadoutDraftForSurface(surface), slot),
          loadoutSlotAttachments(loadoutDraftForSurface(surface), slot),
        );
      });
    }
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-ads-preview]')) {
      const key = button.dataset.loadoutAdsPreview;
      widgetsSystem.uiGestures.bind(button, {
        start: () => setLoadoutAdsPreview(key, true),
        finish: () => setLoadoutAdsPreview(key, false),
        cancel: () => setLoadoutAdsPreview(key, false),
      });
      button.addEventListener('keydown', (e) => {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          setLoadoutAdsPreview(key, true);
        }
      });
      button.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          setLoadoutAdsPreview(key, false);
        }
      });
      button.addEventListener('blur', () => setLoadoutAdsPreview(key, false));
      button.addEventListener('click', (e) => {
        if (e.detail === 0) setLoadoutAdsPreview(key, !loadoutSystem.loadoutPreviewAdsKeys.has(key));
      });
    }
  }
  function applyLoadoutAttachmentChoice(surface, weaponSlot, slot, id) {
    const live = loadoutDraftForSurface(surface),
      key = weaponSlot === 'primary' ? 'primaryAttachments' : 'secondaryAttachments',
      next = {
        ...loadoutSlotAttachments(live, weaponSlot),
        [slot]: id,
      };
    if (surface === 'lobby') {
      lobbySystem.setLobbyLoadoutDraft({
        [key]: next,
      });
      renderAttachmentEditors('lobby', lobbySystem.lobbyLoadoutDraft || loadoutDraftForSurface('lobby'));
    } else {
      gearSystem.loadoutDraft = normalizeLoadoutChoice({
        ...live,
        [key]: next,
      });
      syncMatchLoadoutEditor();
      commitMatchLoadoutChange();
    }
  }
  function renderGunsmithCallouts(surface, weaponSlot, weapon, current, groups) {
    const key = `${surface}-${weaponSlot}`,
      host = widgetsSystem.tree.querySelector(`[data-gunsmith-callouts="${key}"]`);
    if (!host) return;
    host.replaceChildren();
    const svg = widgetsSystem.tree.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('gunsmith-callout-lines');
    svg.setAttribute('aria-hidden', 'true');
    host.append(svg);
    for (const [slot] of groups) {
      const line = widgetsSystem.tree.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.dataset.calloutLine = slot;
      const dot = widgetsSystem.tree.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.dataset.calloutDot = slot;
      dot.setAttribute('r', '2.8');
      svg.append(line, dot);
      const b = widgetsSystem.tree.createElement('button');
      b.type = 'button';
      b.className = `gunsmith-callout gunsmith-callout-${slot}`;
      b.dataset.calloutSlot = slot;
      b.dataset.controllerKey = `gunsmith:${key}:slot:${slot}`;
      const label = widgetsSystem.tree.createElement('span');
      label.textContent = slot.toUpperCase();
      const id = current?.[slot] || '',
        item = id ? ATTACHMENTS[id] : null,
        value = widgetsSystem.tree.createElement('strong');
      value.textContent = item?.short || item?.name || (slot === 'display' ? 'STANDARD' : 'NONE');
      b.append(label, value);
      b.classList.toggle(
        'active',
        loadoutSystem.loadoutAttachmentTrayOpen.has(key) && loadoutSystem.loadoutAttachmentSlot[key] === slot,
      );
      b.classList.toggle('equipped', !!item);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        loadoutSystem.loadoutWeaponPickerOpen.delete(key);
        if (
          !loadoutSystem.loadoutAttachmentTrayOpen.has(key) ||
          loadoutSystem.loadoutAttachmentSlot[key] !== slot
        )
          loadoutSystem.loadoutAttachmentSlot[key] = slot;
        loadoutSystem.loadoutAttachmentTrayOpen.add(key);
        renderAttachmentEditor(surface, weaponSlot, loadoutDraftForSurface(surface));
        renderLoadoutStats(
          surface,
          weaponSlot,
          weapon,
          loadoutSlotAttachments(loadoutDraftForSurface(surface), weaponSlot),
        );
        const selected = current?.[slot] || '';
        controllerNavigationSystem.queueControllerUiFocus(`attachment:${key}:${slot}:${selected || 'none'}`);
      });
      host.append(b);
    }
  }
  function renderAttachmentEditor(surface, weaponSlot, draft) {
    const host = widgetsSystem.tree.querySelector(`[data-attachment-editor="${surface}-${weaponSlot}"]`);
    if (!host) return;
    const key = `${surface}-${weaponSlot}`,
      weapon = loadoutSlotWeapon(draft, weaponSlot),
      current = loadoutSlotAttachments(draft, weaponSlot),
      groups = ATTACHMENT_SLOTS.map((slot) => [slot, attachmentOptionsForWeapon(weapon, slot)]).filter(
        ([, items]) => items.length,
      ),
      picker = widgetsSystem.tree.querySelector(`[data-gunsmith-weapon-picker="${key}"]`),
      weaponPicker = loadoutSystem.loadoutWeaponPickerOpen.has(key),
      layout = host.closest('.gunsmith-layout');
    if (layout) {
      layout.classList.toggle('picker-open', weaponPicker);
      layout.classList.remove('tray-open');
    }
    if (picker) picker.hidden = !weaponPicker;
    host.hidden = weaponPicker;
    renderGunsmithCallouts(surface, weaponSlot, weapon, current, groups);
    if (weaponPicker) return;
    host.replaceChildren();
    host.classList.toggle('empty', groups.length === 0);
    if (!groups.length) {
      const empty = widgetsSystem.tree.createElement('div');
      empty.className = 'gunsmith-inspector-empty';
      empty.append(widgetsSystem.uiNode('strong', 'NO ATTACHMENTS'));
      host.append(empty);
      return;
    }
    const activeSlot = activeLoadoutAttachmentSlot(surface, weaponSlot, weapon),
      activeItems = activeSlot ? groups.find(([slot]) => slot === activeSlot)?.[1] || [] : [],
      trayOpen = !!activeSlot && loadoutSystem.loadoutAttachmentTrayOpen.has(key);
    layout?.classList.toggle('tray-open', trayOpen);
    if (!trayOpen) return;
    const selectedId = current?.[activeSlot] || '',
      selectedItem = selectedId ? ATTACHMENTS[selectedId] : null,
      head = widgetsSystem.tree.createElement('header');
    head.className = 'gunsmith-attachment-head';
    const title = widgetsSystem.tree.createElement('div'),
      strong = widgetsSystem.tree.createElement('strong');
    strong.textContent = activeSlot.toUpperCase();
    title.append(strong);
    const close = widgetsSystem.tree.createElement('button');
    close.type = 'button';
    close.className = 'gunsmith-tray-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Close attachment options');
    close.dataset.controllerKey = `attachment:${key}:close`;
    close.addEventListener('click', () => {
      const slot = loadoutSystem.loadoutAttachmentSlot[key];
      loadoutSystem.loadoutAttachmentTrayOpen.delete(key);
      loadoutSystem.loadoutAttachmentSlot[key] = '';
      renderAttachmentEditor(surface, weaponSlot, loadoutDraftForSurface(surface));
      renderLoadoutStats(
        surface,
        weaponSlot,
        weapon,
        loadoutSlotAttachments(loadoutDraftForSurface(surface), weaponSlot),
      );
      controllerNavigationSystem.queueControllerUiFocus(`gunsmith:${key}:slot:${slot}`);
    });
    head.append(title, close);
    const options = widgetsSystem.tree.createElement('div');
    options.className = 'gunsmith-attachment-options';
    for (const item of [null, ...activeItems]) {
      const id = item?.id || '',
        b = widgetsSystem.tree.createElement('button');
      b.type = 'button';
      b.className = 'gunsmith-attachment-option';
      b.dataset.controllerKey = `attachment:${key}:${activeSlot}:${id || 'none'}`;
      b.classList.toggle('active', (current?.[activeSlot] || '') === id);
      const name = widgetsSystem.tree.createElement('strong');
      name.textContent = item?.name || (activeSlot === 'display' ? 'STANDARD' : 'NONE');
      const detailText = item ? attachmentDescriptionForWeapon(item, weapon) : '';
      b.append(name);
      if (detailText) {
        const detail = widgetsSystem.tree.createElement('small');
        detail.textContent = detailText;
        b.append(detail);
      }
      b.addEventListener('click', () => {
        applyLoadoutAttachmentChoice(surface, weaponSlot, activeSlot, id);
        controllerNavigationSystem.queueControllerUiFocus(`attachment:${key}:${activeSlot}:${id || 'none'}`);
      });
      options.append(b);
    }
    host.append(head, options);
  }
  function renderAttachmentEditors(surface, draft) {
    syncLoadoutFocusedView(surface, draft);
    renderAttachmentEditor(surface, 'primary', draft);
    renderAttachmentEditor(surface, 'secondary', draft);
  }
  function rememberTeam(team) {
    identitySystem.preferredTeam = normalizeTeam(team);
    preferencesSystem.preferences.setItem('breachFaction', teamKey(identitySystem.preferredTeam));
    preferencesSystem.preferences.removeItem('breachTeam');
  }
  function rememberPrimary(weapon) {
    identitySystem.preferredPrimary = PRIMARY_WEAPONS.includes(weapon) ? weapon : 'assault';
    preferencesSystem.preferences.setItem('breachPrimary', identitySystem.preferredPrimary);
  }
  function rememberSecondary(weapon) {
    identitySystem.preferredSecondary = SECONDARY_WEAPONS.includes(weapon) ? weapon : 'pistol';
    preferencesSystem.preferences.setItem('breachSecondary', identitySystem.preferredSecondary);
  }
  function rememberAttachments(
    primary = gearSystem.primaryAttachments,
    secondary = gearSystem.secondaryAttachments,
    primaryName = gearSystem.primaryWeapon,
    secondaryName = gearSystem.secondaryWeapon,
  ) {
    identitySystem.preferredPrimaryAttachments = normalizeWeaponAttachments(primaryName, primary);
    identitySystem.preferredSecondaryAttachments = normalizeWeaponAttachments(secondaryName, secondary);
    preferencesSystem.preferences.setItem(
      'breachAttachments',
      JSON.stringify({
        primary: identitySystem.preferredPrimaryAttachments,
        secondary: identitySystem.preferredSecondaryAttachments,
      }),
    );
  }
  function attachmentsForWeapon(weapon = playerSystem.currentWeapon, loadout = null) {
    const l = loadout || replaysSystem.replayPlayback?.actor || selectedLoadout();
    return weapon === l.primaryWeapon
      ? normalizeWeaponAttachments(weapon, l.primaryAttachments)
      : weapon === l.secondaryWeapon
        ? normalizeWeaponAttachments(weapon, l.secondaryAttachments)
        : normalizeWeaponAttachments(weapon, {});
  }
  function effectiveWeaponSpec(weapon = playerSystem.currentWeapon, loadout = null) {
    return resolveWeaponSpec(weapon, attachmentsForWeapon(weapon, loadout));
  }
  function weaponCapacity(weapon = playerSystem.currentWeapon, loadout = null) {
    return Math.max(1, Math.floor(Number(effectiveWeaponSpec(weapon, loadout).mag) || 1));
  }
  function rememberEquipment(tactical, lethal) {
    identitySystem.preferredTactical = normalizeTactical(tactical);
    identitySystem.preferredLethal = normalizeLethal(lethal);
    preferencesSystem.preferences.setItem('breachTactical', identitySystem.preferredTactical);
    preferencesSystem.preferences.setItem('breachLethal', identitySystem.preferredLethal);
  }
  function rememberLoadoutClasses(classes = gearSystem.loadoutClasses, classId = gearSystem.activeClassId) {
    identitySystem.preferredLoadoutClasses = normalizeLoadoutClasses(classes, selectedLoadout());
    identitySystem.preferredActiveClassId = normalizeLoadoutClassId(classId);
    preferencesSystem.preferences.setItem(
      'breachLoadoutClasses',
      JSON.stringify(identitySystem.preferredLoadoutClasses),
    );
    preferencesSystem.preferences.setItem('breachActiveClass', identitySystem.preferredActiveClassId);
  }
  function rememberKillstreakSelection(selection = gearSystem.killstreakSelection) {
    const next = normalizeKillstreakSelection(selection);
    identitySystem.preferredKillstreakSelection = [...next];
    preferencesSystem.preferences.setItem('breachKillstreaks', JSON.stringify(next));
  }
  function classLoadout(classes, id) {
    const c = loadoutClassById(classes, id, selectedLoadout());
    return normalizeLoadoutChoice(c);
  }
  function classSetEqual(a, b) {
    return (
      JSON.stringify(normalizeLoadoutClasses(a, selectedLoadout())) ===
      JSON.stringify(normalizeLoadoutClasses(b, selectedLoadout()))
    );
  }
  function writeClassLoadout(classes, id, loadout) {
    const normalized = normalizeLoadoutClasses(classes, selectedLoadout()),
      idx = normalized.findIndex((c) => c.id === normalizeLoadoutClassId(id));
    if (idx >= 0)
      normalized[idx] = {
        ...normalized[idx],
        ...normalizeLoadoutChoice(loadout),
      };
    return normalized;
  }
  function loadoutClassesForSurface(surface) {
    return surface === 'lobby'
      ? normalizeLoadoutClasses(lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses, selectedLoadout())
      : normalizeLoadoutClasses(gearSystem.matchClassDrafts || gearSystem.loadoutClasses, selectedLoadout());
  }
  function currentLobbyStartingClassId() {
    return normalizeLoadoutClassId(lobbySystem.lobbyStartingClassId || gearSystem.activeClassId);
  }
  function markLobbyLoadoutDirty() {
    lobbySystem.lobbyLoadoutDirty =
      !classSetEqual(lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses, gearSystem.loadoutClasses) ||
      currentLobbyStartingClassId() !== normalizeLoadoutClassId(gearSystem.activeClassId);
  }
  function syncLobbyClassesToServer() {
    if (connectionSystem.socket?.readyState !== WebSocket.OPEN) return;
    const classes = normalizeLoadoutClasses(
        lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
        selectedLoadout(),
      ),
      classId = currentLobbyStartingClassId(),
      start = classLoadout(classes, classId),
      rev = ++lobbySystem.lobbyLoadoutRevision;
    // Keep the established server contract: the message always activates the starting class,
    // while loadoutClasses carries edits for every class, including classes being edited off-screen.
    connectionSystem.send({
      t: 'loadout',
      rev,
      classId,
      loadoutClasses: classes,
      ...start,
    });
  }
  function manageClass(action,id){
    if(lifecycleSystem.shell.inMatch)return;
    const inLobby=lifecycleSystem.shell.inLobby;
    let classes=loadoutClassesForSurface(inLobby?'lobby':'match');
    const editor=loadoutSystem.loadoutEditClass[inLobby?'lobby':'match'];
    if(inLobby&&lobbySystem.lobbyLoadoutDraft)classes=writeClassLoadout(classes,editor,lobbySystem.lobbyLoadoutDraft);
    const item=classes.find(c=>c.id===id);
    let selected=inLobby?currentLobbyStartingClassId():gearSystem.activeClassId;
    if(action==='delete'){
      if(!item||classes.length===1)return;
      classes=classes.filter(c=>c!==item);
      if(selected===id)selected=classes[0].id;
      if(inLobby&&editor===id){
        loadoutSystem.loadoutEditClass.lobby=selected;
        lobbySystem.lobbyLoadoutDraft=classLoadout(classes,selected);
        preferencesSystem.preferences.setItem('breachEditorClass',selected);
      }
    }else if(action==='select'&&item)selected=id;
    else{
      const free=LOADOUT_CLASS_IDS.find(k=>!classes.some(c=>c.id===k));
      if(!free)return;
      const name=item?item.name.slice(0,10)+' COPY':'CLASS '+free.slice(5);
      classes.push({...item||defaultLoadoutClasses()[0],id:free,name});
    }
    if(!inLobby){
      gearSystem.loadoutClasses=normalizeLoadoutClasses(classes);
      gearSystem.activeClassId=selected;
      gearSystem.matchClassDrafts=normalizeLoadoutClasses(classes);
      gearSystem.matchClassBase=normalizeLoadoutClasses(classes);
      if(!classes.some(c=>c.id===editor)){
        loadoutSystem.loadoutEditClass.match=selected;
        gearSystem.loadoutDraft=classLoadout(classes,selected);
        gearSystem.loadoutBaseDraft=classLoadout(classes,selected);
        preferencesSystem.preferences.setItem('breachEditorClass',selected);
      }
      rememberLoadoutClasses(gearSystem.loadoutClasses,selected);
      return;
    }
    lobbySystem.lobbyStartingClassId=selected;
    lobbySystem.lobbyClassDrafts=normalizeLoadoutClasses(classes);
    rememberLoadoutClasses(classes,selected);
    markLobbyLoadoutDirty();
    syncLobbyClassesToServer();
  }
  function renameLoadoutClass(surface, id, value) {
    const classId = normalizeLoadoutClassId(id);
    if (surface === 'lobby') {
      if (lobbySystem.lobbyLoadoutDraft)
        lobbySystem.lobbyClassDrafts = writeClassLoadout(
          lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
          loadoutSystem.loadoutEditClass.lobby,
          lobbySystem.lobbyLoadoutDraft,
        );
      const classes = normalizeLoadoutClasses(
          lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
          selectedLoadout(),
        ),
        idx = classes.findIndex((c) => c.id === classId);
      if (idx < 0) return;
      classes[idx] = {
        ...classes[idx],
        name: normalizeLoadoutClassName(value, idx),
      };
      lobbySystem.lobbyClassDrafts = classes;
      markLobbyLoadoutDirty();
      renderLoadoutClassStrip('lobby');
      renderLoadoutOverview(
        'lobby',
        lobbySystem.lobbyLoadoutDraft || classLoadout(classes, loadoutSystem.loadoutEditClass.lobby),
      );
      lobbySystem.setLobbyActionState();
      syncLobbyClassesToServer();
    } else {
      if (gearSystem.loadoutDraft)
        gearSystem.matchClassDrafts = writeClassLoadout(
          gearSystem.matchClassDrafts || gearSystem.loadoutClasses,
          loadoutSystem.loadoutEditClass.match,
          gearSystem.loadoutDraft,
        );
      const classes = normalizeLoadoutClasses(
          gearSystem.matchClassDrafts || gearSystem.loadoutClasses,
          selectedLoadout(),
        ),
        idx = classes.findIndex((c) => c.id === classId);
      if (idx < 0) return;
      classes[idx] = {
        ...classes[idx],
        name: normalizeLoadoutClassName(value, idx),
      };
      gearSystem.matchClassDrafts = classes;
      syncMatchLoadoutEditor();
      commitMatchLoadoutChange();
    }
  }
  function selectLoadoutClass(surface, id) {
    const classId = normalizeLoadoutClassId(id);
    if (surface !== 'match' || !lifecycleSystem.shell.inMatch) return;
    if (gearSystem.loadoutDraft)
      gearSystem.matchClassDrafts = writeClassLoadout(
        gearSystem.matchClassDrafts || gearSystem.loadoutClasses,
        loadoutSystem.loadoutEditClass.match,
        gearSystem.loadoutDraft,
      );
    loadoutSystem.loadoutEditClass.match = classId;
    gearSystem.loadoutBaseDraft = classLoadout(gearSystem.matchClassBase || gearSystem.loadoutClasses, classId);
    gearSystem.loadoutDraft = classLoadout(gearSystem.matchClassDrafts || gearSystem.loadoutClasses, classId);
    syncMatchLoadoutEditor();
    commitMatchLoadoutChange({
      selectClass: true,
    });
    setLoadoutWorkspaceMode('match', 'classes', {
      ensurePreview: false,
    });
    controllerNavigationSystem.queueControllerUiFocus(`class:${surface}:${classId}:main`);
  }
  function renderLoadoutClassStrip(surface) {
    const host = widgetsSystem.tree.querySelector(`[data-loadout-class-strip="${surface}"]`);
    if (!host) return;
    const classes = loadoutClassesForSurface(surface),
      baseline =
        surface === 'lobby'
          ? normalizeLoadoutClasses(gearSystem.loadoutClasses, selectedLoadout())
          : normalizeLoadoutClasses(gearSystem.matchClassBase || gearSystem.loadoutClasses, selectedLoadout()),
      selected = normalizeLoadoutClassId(loadoutSystem.loadoutEditClass[surface] || gearSystem.activeClassId);
    host.replaceChildren();
    for (const item of classes) {
      const base = loadoutClassById(baseline, item.id, selectedLoadout()),
        dirty = item.name !== base.name || !loadoutChoiceEqual(item, base),
        card = widgetsSystem.tree.createElement('div');
      card.className = 'loadout-class-card';
      card.classList.toggle('selected', surface !== 'lobby' && item.id === selected);

      card.classList.toggle('equipped', surface !== 'lobby' && item.id === gearSystem.activeClassId);
      card.classList.toggle(
        'pending',
        surface !== 'lobby' && item.id === gearSystem.pendingClassId && !!gearSystem.pendingLoadout,
      );
      card.classList.toggle('dirty', dirty);
      card.setAttribute('role', 'listitem');
      const main = widgetsSystem.tree.createElement('button');
      main.type = 'button';
      main.className = 'loadout-class-main';
      main.dataset.loadoutClass = item.id;
      main.dataset.primaryWeapon = item.primaryWeapon;
      main.dataset.secondaryWeapon = item.secondaryWeapon;
      main.dataset.controllerKey = `class:${surface}:${item.id}:main`;
      main.setAttribute(
        'aria-pressed',
        String(item.id === selected),
      );
      main.setAttribute(
        'aria-label',
        `Edit ${item.name}`,
      );
      const head = widgetsSystem.tree.createElement('div');
      head.className = 'loadout-class-card-head';
      const name = widgetsSystem.tree.createElement('strong');
      name.textContent = item.name;
      const state = widgetsSystem.tree.createElement('span');
      state.textContent =
        surface !== 'lobby' && item.id === gearSystem.pendingClassId && gearSystem.pendingLoadout
            ? 'NEXT'
            : surface !== 'lobby' && item.id === gearSystem.activeClassId
              ? 'ACTIVE'
              : dirty
                ? 'EDITED'
                : '';
      head.append(name, state);
      const weapons = widgetsSystem.tree.createElement('div');
      weapons.className = 'loadout-class-weapons';
      const pmods = attachmentCount(item.primaryAttachments),
        smods = attachmentCount(item.secondaryAttachments);
      weapons.append(
        widgetsSystem.uiNode(
          'span',
          `PRIMARY · ${WEAPON_SPECS[item.primaryWeapon]?.name || item.primaryWeapon}${pmods ? ` · ${pmods} MOD${pmods === 1 ? '' : 'S'}` : ''}`,
        ),
        widgetsSystem.uiNode(
          'span',
          `SECONDARY · ${WEAPON_SPECS[item.secondaryWeapon]?.name || item.secondaryWeapon}${smods ? ` · ${smods} MOD${smods === 1 ? '' : 'S'}` : ''}`,
        ),
      );
      const equipment = widgetsSystem.tree.createElement('small');
      equipment.textContent = `${EQUIPMENT_SPECS[item.tactical]?.short || item.tactical} · ${EQUIPMENT_SPECS[item.lethal]?.short || item.lethal} · ${MELEE_SPECS[normalizeMelee(item.melee)].short}`;
      main.append(head, weapons, equipment);
      main.addEventListener('click', () => switchLoadoutClass(surface, item.id));
      const edit = widgetsSystem.tree.createElement('button');
      edit.type = 'button';
      edit.className = 'loadout-class-edit';
      edit.dataset.controllerKey = `class:${surface}:${item.id}:rename`;
      edit.textContent = '✎';
      edit.setAttribute('aria-label', `Rename ${item.name}`);
      edit.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = widgetsSystem.tree.querySelector(`[data-loadout-class-name-edit="${surface}"]`);
        if (!target) return;
        target.dataset.renameClassId = item.id;
        target.value = item.name;
        chatSystem.openGameTextEditor(target);
      });
      card.append(main, edit);
      host.append(card);
    }
  }
  function switchLoadoutClass(surface, id) {
    const nextId = normalizeLoadoutClassId(id);
    if (surface === 'lobby') {
      if (lobbySystem.lobbyLoadoutDraft)
        lobbySystem.lobbyClassDrafts = writeClassLoadout(
          lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
          loadoutSystem.loadoutEditClass.lobby,
          lobbySystem.lobbyLoadoutDraft,
        );
      loadoutSystem.loadoutEditClass.lobby = nextId;
      lobbySystem.lobbyLoadoutDraft = classLoadout(
        lobbySystem.lobbyClassDrafts || gearSystem.loadoutClasses,
        nextId,
      );
      markLobbyLoadoutDirty();
      lobbySystem.renderLobbySetupControls();
      lobbySystem.setLobbyActionState();
    } else {
      if (gearSystem.loadoutDraft)
        gearSystem.matchClassDrafts = writeClassLoadout(
          gearSystem.matchClassDrafts || gearSystem.loadoutClasses,
          loadoutSystem.loadoutEditClass.match,
          gearSystem.loadoutDraft,
        );
      loadoutSystem.loadoutEditClass.match = nextId;
      gearSystem.loadoutBaseDraft = classLoadout(
        gearSystem.matchClassBase || gearSystem.loadoutClasses,
        nextId,
      );
      gearSystem.loadoutDraft = classLoadout(gearSystem.matchClassDrafts || gearSystem.loadoutClasses, nextId);
      syncMatchLoadoutEditor();
    }
    setLoadoutWorkspaceMode(surface, 'class', {
      ensurePreview: false,
    });
    renderLoadoutOverview(surface, loadoutDraftForSurface(surface));
    controllerNavigationSystem.queueControllerUiFocus(`class-item:${surface}-primary`);
  }
  function combatItemName(kind) {
    return MELEE_SPECS[kind]?.name || EQUIPMENT_SPECS[kind]?.name || WEAPON_SPECS[kind]?.name || String(kind || '').toUpperCase();
  }
  function selectedLoadout() {
    return {
      primaryWeapon: gearSystem.primaryWeapon,
      secondaryWeapon: gearSystem.secondaryWeapon,
      primaryAttachments: normalizeWeaponAttachments(gearSystem.primaryWeapon, gearSystem.primaryAttachments),
      secondaryAttachments: normalizeWeaponAttachments(
        gearSystem.secondaryWeapon,
        gearSystem.secondaryAttachments,
      ),
      tactical: gearSystem.tacticalEquipment,
      lethal: gearSystem.lethalEquipment,
      melee: normalizeMelee(lifecycleSystem.shell?.inMatch ? gearSystem.activeMelee : gearSystem.loadoutClasses?.find(c=>c.id===gearSystem.activeClassId)?.melee),
    };
  }
  function applyAttachmentState(value = {}) {
    gearSystem.primaryAttachments = normalizeWeaponAttachments(
      gearSystem.primaryWeapon,
      value.primaryAttachments ?? gearSystem.primaryAttachments,
    );
    gearSystem.secondaryAttachments = normalizeWeaponAttachments(
      gearSystem.secondaryWeapon,
      value.secondaryAttachments ?? gearSystem.secondaryAttachments,
    );
  }
  function attachmentCount(value) {
    return ATTACHMENT_SLOTS.reduce((n, slot) => n + (value?.[slot] ? 1 : 0), 0);
  }
  function normalizeLoadoutChoice(value, fallback = selectedLoadout()) {
    return normalizeLoadoutDefinition(value, fallback);
  }
  function loadoutChoiceEqual(a, b) {
    const x = normalizeLoadoutChoice(a),
      y = normalizeLoadoutChoice(b);
    return (
      x.primaryWeapon === y.primaryWeapon &&
      x.secondaryWeapon === y.secondaryWeapon &&
      JSON.stringify(x.primaryAttachments) === JSON.stringify(y.primaryAttachments) &&
      JSON.stringify(x.secondaryAttachments) === JSON.stringify(y.secondaryAttachments) &&
      x.tactical === y.tactical &&
      x.lethal === y.lethal && x.melee === y.melee
    );
  }
  function syncMatchLoadoutEditor() {
    const draft = normalizeLoadoutChoice(
      gearSystem.loadoutDraft || gearSystem.loadoutBaseDraft || gearSystem.pendingLoadout || selectedLoadout(),
    );
    gearSystem.loadoutDraft = draft;
    renderAttachmentEditors('match', draft);
    for (const btn of widgetsSystem.matchPrimaryButtons)
      btn.classList.toggle('active', btn.dataset.matchPrimaryChoice === draft.primaryWeapon);
    for (const btn of widgetsSystem.matchSecondaryButtons)
      btn.classList.toggle('active', btn.dataset.matchSecondaryChoice === draft.secondaryWeapon);
    for (const btn of widgetsSystem.matchTacticalButtons)
      btn.classList.toggle('active', btn.dataset.matchTacticalChoice === draft.tactical);
    for (const btn of widgetsSystem.matchLethalButtons)
      btn.classList.toggle('active', btn.dataset.matchLethalChoice === draft.lethal);
    if (gearSystem.matchClassDrafts)
      gearSystem.matchClassDrafts = writeClassLoadout(
        gearSystem.matchClassDrafts,
        loadoutSystem.loadoutEditClass.match,
        draft,
      );
    renderLoadoutClassStrip('match');
    const status = controlsSystem.$('loadoutStatus');
    if (status)
      status.textContent = !lifecycleSystem.shell.inMatch
        ? 'SAVED FOR YOUR NEXT MATCH'
        : sessionSystem.godMode
          ? 'EQUIPS NOW · CHANGES SAVE IMMEDIATELY'
          : 'NEXT SPAWN · CHANGES SAVE IMMEDIATELY';
  }
  async function openMatchLoadout() {
    if (lifecycleSystem.shell.connecting || replaysSystem.replayPresentation?.() || loadoutSystem.matchEditorOpen) return;
    if (lifecycleSystem.shell.inMatch && rulesSystem.currentGameMode() === 'infection') {
      if (lifecycleSystem.shell.paused && !(await lifecycleSystem.shell.resumeFromGesture())) return;
      infectionSystem.openInfectionArmory();
      return;
    }
    if (
      lifecycleSystem.shell.inLobby ||
      (lifecycleSystem.shell.inMatch && matchSystem.matchState.status === MATCH_STATUS.ENDED)
    )
      return;
    gearSystem.matchClassBase = normalizeLoadoutClasses(gearSystem.loadoutClasses, selectedLoadout());
    gearSystem.matchClassDrafts = normalizeLoadoutClasses(gearSystem.matchClassBase, selectedLoadout());
    loadoutSystem.loadoutEditClass.match = normalizeLoadoutClassId(
      lifecycleSystem.shell.inMatch
        ? gearSystem.pendingClassId || gearSystem.activeClassId
        : preferencesSystem.preferences.getItem('breachEditorClass') || gearSystem.activeClassId,
    );
    gearSystem.loadoutBaseDraft = classLoadout(gearSystem.matchClassBase, loadoutSystem.loadoutEditClass.match);
    gearSystem.loadoutDraft = classLoadout(gearSystem.matchClassDrafts, loadoutSystem.loadoutEditClass.match);
    syncMatchLoadoutEditor();
    loadoutSystem.matchEditorOpen = true;
    lifecycleSystem.shell.openPanel(SHELL_PANEL.LOADOUT);
    setLoadoutWorkspaceMode('match', 'classes', {
      ensurePreview: false,
    });
  }
  function discardMatchLoadout() {
    loadoutSystem.matchEditorOpen = false;
    loadoutSystem.startingClassPrompt = false;
    setLoadoutWorkspaceMode('match', 'classes', {
      ensurePreview: false,
    });
    gearSystem.loadoutDraft = null;
    gearSystem.loadoutBaseDraft = null;
    gearSystem.matchClassDrafts = null;
    gearSystem.matchClassBase = null;
  }
  function closeMatchLoadout() {
    if (lifecycleSystem.shell.panel !== SHELL_PANEL.LOADOUT) return;
    if (loadoutSystem.startingClassPrompt) {
      lifecycleSystem.shell.showMatchPresentation();
      return;
    }
    discardMatchLoadout();
    lifecycleSystem.shell.closePanel(SHELL_PANEL.LOADOUT);
  }
  function commitMatchLoadoutChange({ selectClass = false } = {}) {
    if (!gearSystem.matchClassDrafts || !gearSystem.loadoutDraft) return false;
    if (!lifecycleSystem.shell.inMatch && !lifecycleSystem.shell.inLobby) {
      gearSystem.matchClassDrafts = writeClassLoadout(
        gearSystem.matchClassDrafts,
        loadoutSystem.loadoutEditClass.match,
        gearSystem.loadoutDraft,
      );
      gearSystem.loadoutClasses = normalizeLoadoutClasses(gearSystem.matchClassDrafts, selectedLoadout());
      if (selectClass) gearSystem.activeClassId = normalizeLoadoutClassId(loadoutSystem.loadoutEditClass.match);
      rememberLoadoutClasses(gearSystem.loadoutClasses, gearSystem.activeClassId);
      gearSystem.matchClassBase = normalizeLoadoutClasses(gearSystem.loadoutClasses, selectedLoadout());
      renderLoadoutClassStrip('match');
      return true;
    }
    if (connectionSystem.socket?.readyState !== WebSocket.OPEN) return false;
    gearSystem.matchClassDrafts = writeClassLoadout(
      gearSystem.matchClassDrafts,
      loadoutSystem.loadoutEditClass.match,
      gearSystem.loadoutDraft,
    );
    const editedClassId = normalizeLoadoutClassId(loadoutSystem.loadoutEditClass.match),
      classId = selectClass
        ? editedClassId
        : normalizeLoadoutClassId(gearSystem.pendingClassId || gearSystem.activeClassId),
      classes = normalizeLoadoutClasses(gearSystem.matchClassDrafts, selectedLoadout()),
      next = classLoadout(classes, classId),
      classesOnly = !selectClass && editedClassId !== classId,
      rev = ++lobbySystem.matchLoadoutRevision;
    gearSystem.loadoutClasses = classes;
    gearSystem.matchClassBase = normalizeLoadoutClasses(classes, selectedLoadout());
    gearSystem.loadoutBaseDraft = classLoadout(gearSystem.matchClassBase, editedClassId);
    rememberLoadoutClasses(gearSystem.loadoutClasses, classId);
    if (!classesOnly && !sessionSystem.godMode) {
      gearSystem.pendingClassId = classId;
      gearSystem.pendingLoadout = next;
    }
    connectionSystem.send(
      classesOnly
        ? {
            t: 'loadout',
            rev,
            classId,
            loadoutClasses: classes,
            classesOnly: true,
          }
        : {
            t: 'loadout',
            rev,
            classId,
            loadoutClasses: classes,
            ...next,
          },
    );
    lobbySystem.syncPauseContext();
    renderLoadoutClassStrip('match');
    return true;
  }
  function setMatchLoadoutDraft(next = {}) {
    gearSystem.loadoutDraft = normalizeLoadoutChoice({
      ...loadoutDraftForSurface('match'),
      ...next,
    });
    syncMatchLoadoutEditor();
    commitMatchLoadoutChange();
  }
  function populateChoices() {
    renderLoadoutChoiceGrids();
    loadoutSystem.loadoutFocusSlot = {
      lobby: 'primary',
      match: 'primary',
    };
    loadoutSystem.loadoutWorkspaceMode = {
      lobby: 'classes',
      match: 'classes',
    };
    loadoutSystem.loadoutAttachmentSlot = {
      'lobby-primary': '',
      'lobby-secondary': '',
      'match-primary': '',
      'match-secondary': '',
    };
    for (const button of widgetsSystem.tree.querySelectorAll('[data-loadout-ads-preview]'))
      button.dataset.controllerKey = `ads:${button.dataset.loadoutAdsPreview}`;
  }
  loadoutSystem.loadoutEditClass = {
    lobby: gearSystem.activeClassId,
    match: gearSystem.activeClassId,
  };
  Object.assign(loadoutSystem, {
    flashLoadoutInputHint,
    loadoutDraftForSurface,
    attachmentEffectTags,
    setLoadoutWorkspaceMode,
    setLoadoutAdsPreview,
    bindLoadoutWorkspaceTabs,
    renderAttachmentEditor,
    renderAttachmentEditors,
    rememberTeam,
    rememberPrimary,
    rememberSecondary,
    rememberAttachments,
    attachmentsForWeapon,
    effectiveWeaponSpec,
    weaponCapacity,
    rememberEquipment,
    manageClass, rememberLoadoutClasses,
    rememberKillstreakSelection,
    classLoadout,
    writeClassLoadout,
    loadoutClassesForSurface,
    currentLobbyStartingClassId,
    markLobbyLoadoutDirty,
    syncLobbyClassesToServer,
    selectLoadoutClass,
    renderLoadoutClassStrip,
    switchLoadoutClass,
    selectedLoadout,
    applyAttachmentState,
    normalizeLoadoutChoice,
    syncMatchLoadoutEditor,
    openMatchLoadout,
    closeMatchLoadout, discardMatchLoadout,
    setMatchLoadoutDraft,
    populateChoices,
  });
}
