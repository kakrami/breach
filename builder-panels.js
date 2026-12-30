import { EDITOR_ITEMS } from './editor-library.js?v=4.14.134';
// Canvas panel descriptions and commands. No DOM controls or browser prompts.
import { assetResizeMode, BUILDING_MATERIALS, ARCHITECTURAL_PROP_MIN } from './object-catalog.js?v=4.14.134';
import {
  CATALOG,
  MATERIALS,
  ENV_PRESETS,
  EnvironmentRules,
  SettingsCommand,
  EnvironmentCommand,
  PatchCommand,
  Validator,
  IssueGuide,
  clone,
  uid,
  clamp,
} from './builder-model.js?v=4.14.134';
export function createBuilderPanels({ editor: e, save, publish, exit, restore }) {
  let screen = null,
    history = [],
    actions = new Map(),
    keyboard = null,
    busy = false,
    checkRevision = -1,
    checkDoc = null,
    checkIssues = [],
    checkPending = false,
    checkError = '',
    libraryGroup = 'Buildings',
    screenSequence = 0;
  const selection = () => e.allSelected();
  function show(name, data = {}, push = true) {
    if (name === 'edit') return e.action('edit');
    if (name === 'check') e.ensureTeamStarts();
    if (name === 'library' && libraryGroup === 'Recent' && !e.recentItems?.length) libraryGroup = 'Buildings';
    if (name === 'library' && !data.group && libraryGroup === 'Groups' && !e.prefabs.length)
      libraryGroup = 'Buildings';
    if (name === 'help') data.section ||= 'Camera';
    if (e.transaction && name !== 'error') {
      e.toast('Release to finish the edit');
      return;
    }
    e.cancelInteraction?.();
    if (push && screen) history.push(screen);
    screen = { name, data, scope: 'builder-panel:' + ++screenSequence };
    keyboard = null;
    e.panel = { model };
    e.state.page = 0;
    e.state.lift = 0;
    e.state.controllerLift = 0;
    e.gameRuntime?.pauseInput();
    e.syncUI();
  }
  function close() {
    if (busy || screen?.name === 'working') return;
    if (history.length) {
      screen = history.pop();
      keyboard = null;
    } else {
      screen = null;
      keyboard = null;
      e.panel = null;
    }
    e.syncUI();
  }
  function reset() {
    history = [];
    screen = null;
    keyboard = null;
    e.panel = null;
  }
  function dismiss() {
    reset();
  }
  function item(label, run, options = {}) {
    const id = 'ui:' + actions.size;
    actions.set(id, run);
    return { id, label, ...options };
  }
  function field(label, value, set, { min = -300, max = 300, step = 1 } = {}) {
    const unit = /^(Rotation|Facing|Rotation step|Sun direction|Sun height)$/.test(label)
      ? '°'
      : /^(X|Z|Elevation|Width|Height|Depth|Rise|Grid size|Road width|Floor height|Brush radius|Flatten height|Play area|Minimap area)$/.test(
            label,
          )
        ? ' m'
        : '';
    const row = item(label, () => {}, { slider: true, value, min, max, step, unit });
    actions.set('value:' + row.id, (v) => set(clamp(Math.round(v / step) * step, min, max)));
    return row;
  }
  function choice(title, values, current, set) {
    show('choice', { title, values, current, set });
  }
  function editText(title, value, apply, numeric = false) {
    if (!screen) show('groupName');
    keyboard = {
      title,
      value: String(value),
      draft: String(value),
      apply,
      numeric,
      caps: false,
      selectAll: false,
    };
    e.state.page = 0;
    e.syncUI();
  }
  function commitText() {
    const k = keyboard;
    if (!k) return;
    try {
      k.apply(k.draft);
      keyboard = null;
      if (screen?.name === 'groupName') reset();
      e.syncUI();
    } catch (error) {
      k.error = error.message;
      e.syncUI();
    }
  }
  function setProperty(key, value) {
    const before = selection().map(clone),
      after = before.map((o) => ({ ...o, [key]: value }));
    if (!before.length) return;
    const checked = e.candidate(after, before);
    if (!checked.valid) {
      e.toast(checked.reason);
      return;
    }
    e.commands.execute(new PatchCommand(e.doc, before, checked.objects, 'Property'));
  }
  function changeSetting(change) {
    const before = e.settingsSnapshot(),
      after = clone(before);
    change(after);
    e.commands.execute(new SettingsCommand(e, before, after));
    if (before.arenaLimit !== after.arenaLimit) e.fit();
  }
  function environment(change) {
    const before = clone(e.doc.environment),
      after = clone(before);
    change(after);
    e.commands.execute(new EnvironmentCommand(e, before, after));
  }
  async function task(run) {
    if (busy) return;
    busy = true;
    e.syncUI();
    try {
      await run();
    } catch (error) {
      show('error', { message: String(error?.message || error) }, false);
    } finally {
      busy = false;
      e.syncUI();
    }
  }
  function confirm(title, message, run) {
    show('confirm', { title, message, run });
  }
  function model(inline = false) {
    actions = new Map();
    if (!screen && !inline) return null;
    if (keyboard)
      return {
        title: keyboard.error || keyboard.title,
        kind: 'keyboard',
        value: keyboard.draft,
        numeric: keyboard.numeric,
        caps: keyboard.caps,
        digits: keyboard.digits,
        scope: screen.scope + ':keyboard:' + keyboard.title,
      };
    const { name, data } = inline ? { name: 'edit', data: {} } : screen;
    let title = '',
      items = [],
      description = '';
    if (name === 'working') {
      title = 'Working…';
      description = 'Please wait';
    } else if (name === 'groupName') {
      title = 'Group name';
    } else if (name === 'restore') {
      title = 'Restore autosave';
      description = 'Replace this map with the saved local draft?';
      items = [item('Cancel', close), item('Restore', () => task(restore))];
    } else if (name === 'choice') {
      title = data.title;
      items = data.values.map((v) => {
        const [value, label] = Array.isArray(v) ? v : [v, v];
        return item(
          label,
          () => {
            data.set(value);
            close();
          },
          { selected: value === data.current },
        );
      });
    } else if (name === 'confirm') {
      title = data.title;
      description = data.message;
      items = [
        item('Cancel', close),
        item('Confirm', () =>
          task(async () => {
            await data.run();
            dismiss();
          }),
        ),
      ];
    } else if (name === 'error') {
      title = 'Could not finish';
      description = data.message;
      items = [item('Back', close)];
    } else if (name === 'edit') {
      title = 'Object properties';
      const objects = selection(),
        o = objects[0];
      if (o) {
        description = objects.length > 1 ? `${objects.length} selected` : IssueGuide.objectLabel(o);
        const groupActions = [
          ...(objects.some((o) => o.groupId)
            ? [item('Ungroup', () => e.ungroupSelected())]
            : objects.length > 1
              ? [item('Group', () => e.groupSelected())]
              : []),
          item('Save group', () => editText('Group name', `Piece ${e.prefabs.length + 1}`, saveGroup)),
        ];
        items = [];
        if (objects.length === 1) {
          for (const [key, label, min, max, step] of [
            ['x', 'X', -e.doc.arenaLimit, e.doc.arenaLimit, 0.05],
            ['z', 'Z', -e.doc.arenaLimit, e.doc.arenaLimit, 0.05],
            ['rot', 'Rotation', 0, 359, 1],
            ['yOffset', 'Elevation', o.type === 'prop' ? -12 : -8, o.type === 'prop' ? 30 : 20, 0.05],
            ['yaw', 'Facing', 0, 359, 15],
          ])
            if (key in o && !(o.type === 'road' && key === 'yOffset'))
              items.push(
                field(label, o[key], (v) => setProperty(key, v), {
                  min,
                  max,
                  step,
                }),
              );
          if (['building','prop','elevation'].includes(o.type)) {
            const specs = [['x','X',-e.doc.arenaLimit,e.doc.arenaLimit],['z','Z',-e.doc.arenaLimit,e.doc.arenaLimit],['rot','Rotation',0,359.99],['yOffset','Elevation',-12,30],['w','Width',0.15,80],['d','Depth',0.15,100],['h','Height',.2,40],['rise','Rise',.2,24],['steps','Steps',1,64],['lean','Top offset',-8,8],['opening','Opening width ratio',.35,.95],['spring','Arch shoulder ratio',.25,.86],['crown','Arch curve ratio',.05,.50]];
            items.push(item('Enter exact dimensions',()=>choice('Exact dimension',specs.filter(([key])=>key in o).map(([key,label])=>[key,label]),null,key=>{
              const spec=specs.find(v=>v[0]===key);
              // Defer opening the numeric editor until the choice panel closes.
              queueMicrotask(()=>editText(spec[1],o[key],v=>{
                if(!v.trim()||!Number.isFinite(Number(v)))throw Error('Enter a valid number');
                setProperty(key,clamp(Number(v),spec[2],spec[3]));
              },true));
            })));
          }
          if (o.type === 'prop' && ['stoneTrim','ochreWall','plasterWall','woodShutter','ceilingSlab','slopedWall','stoneArch','warehousePanel','steelColumn','concretePanel','gratedDeck','metalParapet','loadingDoor'].includes(o.kind))
            items.push(item(o.exactBase ? 'Foundation: exact height' : 'Foundation: follows terrain',
              ()=>setProperty('exactBase', !o.exactBase)));
          if (o.type === 'road')
            items.push(field('Road width', o.d, (v) => setProperty('d', v), { min: 1, max: 40, step: 0.5 }));
          if (o.type !== 'road' && assetResizeMode(o) === 'parametric')
            for (const [key, label, min, max, step] of [
              ['w', 'Width', o.type === 'building' ? 8 : o.type === 'prop' ? ARCHITECTURAL_PROP_MIN : 2, 80, 0.05],
              ['d', 'Depth', o.type === 'building' ? 6 : o.type === 'prop' ? ARCHITECTURAL_PROP_MIN : o.kind === 'stairs' ? .75 : 2, 80, 0.05],
              ['h', 'Height', 0.2, 40, 0.05],
              ['lean', 'Top offset', -8, 8, 0.05],
              ['opening', 'Opening width ratio', 0.35, 0.95, 0.01],
              ['spring', 'Arch shoulder ratio', 0.25, 0.86, 0.01],
              ['crown', 'Arch curve ratio', 0.05, 0.50, 0.01],
              ['levels', 'Floors', 1, 8, 1],
              ['floorH', 'Floor height', 2.2, 5, 0.1],
              ['balcony', 'Balcony', 0, 10, 0.5],
              ['rise', 'Rise', 0.2, 24, 0.05],
              ['steps', 'Steps', 1, 64, 1],
              ['base', 'Base', 2, 60, 0.5],
            ])
              if (key in o)
                items.push(
                  field(label, o[key], (v) => setProperty(key, v), {
                    min,
                    max,
                    step,
                  }),
                );
          if (o.type === 'building')
            items.push(
              item('Material: ' + o.style, () =>
                choice('Building material', Object.keys(BUILDING_MATERIALS), o.style, (v) =>
                  setProperty('style', v),
                ),
              ),
            );
          if (o.type === 'spawn')
            items.push(
              item('Team: ' + o.team, () =>
                choice(
                  'Team',
                  [
                    ['blue', 'Alpha'],
                    ['red', 'Bravo'],
                    ['ffa', 'Free for all'],
                  ],
                  o.team,
                  (v) => setProperty('team', v),
                ),
              ),
            );
          if (o.type === 'ladder' && o.parentId)
            items.push(
              item('Detach ladder', () => {
                const before = clone(o),
                  after = { ...before, parentId: null, attached: false };
                e.commands.execute(new PatchCommand(e.doc, [before], [after], 'Detach ladder'));
              }),
            );
          if (o.type === 'ladder')
            for (const key of o.parentId ? ['width'] : ['width', 'bottomY', 'topY'])
              items.push(
                field(key, o[key], (v) => setProperty(key, v), {
                  min: key === 'width' ? 0.5 : -8,
                  max: key === 'width' ? 5 : 60,
                  step: 0.25,
                }),
              );
        }
        items.push(...groupActions);
        return items;
      }
    } else if (name === 'library' || name === 'objects') {
      title = 'Objects';
      const group = data.group || libraryGroup;
      libraryGroup = group;
      const groups = [
        'Buildings',
        'Pieces',
        'Cover',
        'Nature',
        'Roads',
        'Starts',
        ...(e.recentItems?.length ? ['Recent'] : []),
        ...(e.prefabs.length ? ['Groups'] : []),
      ];
      const tabs = groups.map((g) =>
        item(g, () => show('library', { group: g }, false), {
          selected: g === group,
        }),
      );
      let objects = group === 'Recent' ? e.recentItems || [] : EDITOR_ITEMS.filter((o) => o.group === group);
      if (group === 'Pieces')
        objects = [
          ...objects,
          ...CATALOG.build.filter((o) => o.type === 'mound'),
          ...CATALOG.gameplay.filter((o) => o.type === 'ladder'),
        ];
      // Every road can switch between straight and curved in the inspector.
      if (group === 'Roads') objects = CATALOG.roads.filter((o) => o.type !== 'roadcurve');
      if (group === 'Starts') objects = CATALOG.gameplay.filter((o) => o.type !== 'ladder');
      items = objects.map((o) =>
        item(o.label, () => e.choose(o), {
          thumbnail: JSON.stringify(o),
          icon: { buildingFootprint: 'pen', spawn: 'start', road: 'road', ladder: 'ladder', prefab: 'builder' }[
            o.type
          ],
          tint:
            o.type === 'spawn'
              ? o.team === 'red'
                ? '#ff8992'
                : o.team === 'blue'
                  ? '#68bcff'
                  : '#77eeaa'
              : undefined,
          preview: ['buildingFootprint', 'spawn', 'road', 'ladder', 'prefab'].includes(o.type)
            ? null
            : () => e.gameRuntime.thumbnail?.(o),
          tile: true,
        }),
      );
      if (group === 'Groups')
        items = e.prefabs.map((p) =>
          item(p.name, () => e.choose({ type: 'prefab', label: p.name, prefabId: p.id }), {
            tile: true,
            icon: 'builder',
          }),
        );
      if (group === 'Groups')
        items.push(item('Remove groups', () => show('prefabs'), { icon: 'settings', tile: true }));
      return { title, kind: 'library', tabs, items, back: history.length > 0, scope: screen.scope };
    } else if (name === 'paint') {
      title = 'Ground material';
      items = Object.entries(MATERIALS).map(([key, v]) =>
        item(
          v.label,
          () => {
            e.materialBrush.material = key;
            e.terrain(true);
          },
          { swatch: v.color, selected: e.state.tool === 'paint' && e.materialBrush.material === key },
        ),
      );
    } else if (name === 'weather') {
      title = 'Light & weather';
      items = Object.entries(ENV_PRESETS).map(([key, v]) =>
        item(
          v.label,
          () => {
            const before = clone(e.doc.environment);
            e.commands.execute(new EnvironmentCommand(e, before, EnvironmentRules.preset(key)));
          },
          { preset: true, selected: e.doc.environment.preset === key },
        ),
      );
      items.push(
        item('Weather: ' + e.doc.environment.weather, () =>
          choice('Weather', ['clear', 'overcast', 'rain', 'storm'], e.doc.environment.weather, (v) =>
            environment((a) => {
              a.weather = v;
              a.preset = 'custom';
            }),
          ),
        ),
      );
      for (const [key, label, min, max, step] of [
        ['sunAzimuth', 'Sun direction', 0, 359, 15],
        ['sunElevation', 'Sun height', -30, 85, 5],
        ['cloudAmount', 'Clouds', 0, 1, 0.1],
        ['fogAmount', 'Fog', 0, 0.85, 0.05],
        ['rainIntensity', 'Precipitation', 0, 1, 0.1],
        ['ambient', 'Ambient light', 0.12, 1, 0.05],
        ['wetness', 'Wet ground', 0, 1, 0.1],
        ['wind', 'Wind', 0, 1, 0.1],
      ])
        items.push(
          field(
            label,
            e.doc.environment[key],
            (v) =>
              environment((a) => {
                a[key] = v;
                a.preset = 'custom';
              }),
            { min, max, step },
          ),
        );
    } else if (name === 'snap') {
      title = 'Snapping';
      for (const [key, label] of [
        ['grid', 'Grid'],
        ['objects', 'Objects'],
        ['roads', 'Road ends'],
      ])
        items.push(
          item(label + ': ' + (e.snapConfig[key] ? 'On' : 'Off'), () => {
            e.snapConfig[key] = !e.snapConfig[key];
            e.savedSnapping = null;
            e.previewKey = '';
          }),
        );
      items.push(
        field(
          'Grid size',
          e.snapConfig.gridSize,
          (v) => {
            e.snapConfig.gridSize = v;
          },
          { min: 0.05, max: 10, step: 0.05 },
        ),
        field(
          'Rotation step',
          e.snapConfig.angle,
          (v) => {
            e.snapConfig.angle = v;
          },
          { min: 1, max: 90, step: 1 },
        ),
      );
    } else if (name === 'layers') {
      title = 'Layer locks';
      description = 'Locked objects cannot be selected or edited.';
      for (const [key, v] of Object.entries(e.layerState)) {
        items.push(
          item(
            ({
              terrain: 'Ground',
              build: 'Buildings',
              props: 'Props',
              gameplay: 'Starts & ladders',
              roads: 'Roads',
              flow: 'Bot routes',
            }[key] || key) +
              ': ' +
              (v.locked ? 'Locked' : 'Unlocked'),
            () => {
              v.locked = !v.locked;
              if (key === 'terrain' && v.locked && ['terrain', 'paint'].includes(e.state.tool))
                e.state.tool = 'select';
              e.selected = new Set(e.allSelected().map((o) => o.id));
              e.syncUI();
              e.draw();
            },
          ),
        );
      }
    } else if (name === 'prefabs') {
      title = 'Remove saved group';
      for (const p of e.prefabs)
        items.push(
          item('Remove ' + p.name, () =>
            confirm('Remove saved group', p.name, () => {
              e.prefabs = e.prefabs.filter((x) => x.id !== p.id);
              e.persistPrefabs();
              e.recentItems = e.recentItems?.filter((o) => o.prefabId !== p.id);
              if (e.state.tool === 'place' && e.item?.prefabId === p.id) e.selectTool();
            }),
          ),
        );
    } else if (name === 'settings') {
      title = 'Map settings';
      items = [
        item('Name: ' + e.doc.meta.name, () =>
          editText('Map name', e.doc.meta.name, (v) =>
            changeSetting((a) => {
              a.meta.name = v.trim().slice(0, 64) || 'NEW MAP';
            }),
          ),
        ),
        item('Base: ' + e.doc.theme, () =>
          choice('Base terrain', ['flat', 'highlands', 'depot', 'yard', 'rig'], e.doc.theme, (v) =>
            changeSetting((a) => {
              a.theme = v;
            }),
          ),
        ),
        field(
          'Play area',
          e.doc.arenaLimit,
          (v) =>
            changeSetting((a) => {
              a.arenaLimit = v;
              a.minimapLimit = Math.min(a.minimapLimit, v);
              a.terrain.heightfield = e.doc.terrain.resample(v).serialize();
              a.terrain.materials = e.doc.materials.resample(v).serialize();
            }),
          { min: Math.ceil(e.minimumArena()), max: 300, step: 5 },
        ),
        item('Terrain detail: ' + (e.doc.terrain.size > 129 ? 'Fine' : 'Standard'), () =>
          choice('Terrain detail', ['Standard', 'Fine'], e.doc.terrain.size > 129 ? 'Fine' : 'Standard', (v) =>
            changeSetting((a) => {
              a.terrain.heightfield = e.doc.terrain.resample(a.arenaLimit, v === 'Fine' ? 257 : 129).serialize();
            }),
          ),
        ),
        field(
          'Minimap area',
          e.doc.minimapLimit,
          (v) =>
            changeSetting((a) => {
              a.minimapLimit = v;
            }),
          { min: 20, max: e.doc.arenaLimit, step: 5 },
        ),
      ];
      if (!e.layerLocked('terrain')) {
        if (e.doc.theme !== 'flat')
          items.push(
            item('Flatten entire map', () =>
              confirm('Flatten ground', 'Switch the base to flat and remove all shaping?', () =>
                e.resetTerrainSurface('flat'),
              ),
            ),
          );
        if (data.terrainRevision !== e.terrainRev) {
          data.terrainRevision = e.terrainRev;
          data.shaped = e.doc.terrain.values.some((v) => Math.abs(v) > 0.0001);
        }
        if (data.shaped)
          items.push(
            item('Reset shaping', () =>
              confirm('Reset shaping', 'Clear height edits and keep the current base terrain?', () =>
                e.resetTerrainSurface('base'),
              ),
            ),
          );
      }
    } else if (name === 'generate') {
      title = 'Generate map';
      const d = screen.data;
      if (!d.style)
        Object.assign(d, {
          style: 'urban',
          size: 'medium',
          density: 'normal',
          seed: 'MAP',
        });
      items = [
        item('Style: ' + d.style, () =>
          choice('Style', ['urban', 'mixed', 'depot', 'yard', 'outpost', 'highlands'], d.style, (v) => {
            d.style = v;
          }),
        ),
        item('Size: ' + d.size, () =>
          choice('Size', ['small', 'medium', 'large'], d.size, (v) => {
            d.size = v;
          }),
        ),
        item('Density: ' + d.density, () =>
          choice('Density', ['light', 'normal', 'heavy'], d.density, (v) => {
            d.density = v;
          }),
        ),
        item('Seed: ' + d.seed, () =>
          editText('Seed', d.seed, (v) => {
            d.seed = v;
          }),
        ),
        item('Generate', () =>
          confirm('Replace current map', 'Save first if you need this draft.', () =>
            e.generate(d.style, d.size, d.density, d.seed),
          ),
        ),
      ];
    } else if (name === 'templates') {
      title = 'Starting maps';
      items = ['blank', 'highlands', 'depot', 'yard', 'rig', 'switchback','foundry'].map((k) =>
        item(k === 'blank' ? 'Flat map' : k, () =>
          confirm('Replace current map', 'Save first if you need this draft.', () => e.loadTemplate(k)),
        ),
      );
      items.push(
        item('Collision test map', () =>
          confirm('Replace current map', 'Load all assets on flat ground? Undo can restore your map.', () =>
            e.loadCollisionLab(),
          ),
        ),
        item('Reference map', () =>
          confirm('Replace current map', 'Load the reference map?', () => e.buildShowcase()),
        ),
      );
    } else if (name === 'check') {
      title = 'Map Check';
      if (checkDoc !== e.doc || checkRevision !== e.sceneRev) {
        const doc = e.doc,
          revision = e.sceneRev;
        checkDoc = doc;
        checkRevision = revision;
        checkIssues = [];
        checkError = '';
        checkPending = true;
        e.validate()
          .then((issues) => {
            if (checkDoc === doc && checkRevision === revision) {
              checkIssues = issues;
              checkPending = false;
              e.syncUI();
            }
          })
          .catch((error) => {
            checkError = error.message;
            checkPending = false;
            e.syncUI();
          });
      }
      const issues = checkIssues,
        status = Validator.statusFrom(issues);
      description = checkPending
        ? 'Checking actual runtime collision…'
        : checkError ||
          (status.exportable
            ? status.warnings
              ? 'Ready to publish · warnings are optional reviews'
              : 'Ready to publish'
            : 'Fix blockers before publishing · warnings are optional reviews');
      for (const issue of issues
        .filter((i) => i.tone !== 'good')
        .sort((a, b) => (a.tone === 'bad' ? 0 : 1) - (b.tone === 'bad' ? 0 : 1))) {
        const guide = IssueGuide.describe(issue, e.doc);
        items.push(
          item(
            `${issue.tone === 'bad' ? 'Fix' : 'Review'} · ${IssueGuide.objectLabel(e.doc.get(issue.target))}${e.doc.get(issue.target) ? ` (${Math.round(e.doc.get(issue.target).x)}, ${Math.round(e.doc.get(issue.target).z)})` : ''}`,
            () => show('issue', { issue, guide }),
            {
              subtitle: guide.title,
              aria: `${issue.tone === 'bad' ? 'Publishing blocker' : 'Warning'}. ${guide.where}. ${guide.title}`,
              tone: issue.tone,
            },
          ),
        );
      }
      items.push(item('Collision overlay', () => show('analysis')));
    } else if (name === 'issue') {
      title = data.guide.title;
      description = `${data.issue.tone === 'bad' ? 'Publishing blocker' : 'Warning · publishing allowed'}. ${data.guide.where}. ${data.guide.reason} ${data.guide.fix}`;
      items = [
        item(data.issue.target ? 'Show object' : 'Show map', () => {
          dismiss();
          if (data.issue.target) e.focusTarget(data.issue.target);
          else e.fit();
        }),
      ];
    } else if (name === 'analysis') {
      title = 'Collision overlay';
      description = 'Overlays show the actual compiled runtime collision.';
      items = ['player', 'projectile', 'both', 'off'].map((mode) =>
        item(
          mode === 'off'
            ? 'Hide collision'
            : { player: 'Player', projectile: 'Projectile', both: 'Player and projectile' }[mode] +
                ' collision',
          () => {
            dismiss();
            e.gameRuntime.debugCollision(mode);
          },
        ),
      );
    } else if (name === 'help') {
      title = 'Controls';
      const help = {
        Camera:
          'Drag to orbit. Right-drag or use two fingers to pan. Pinch or scroll to zoom. Fit shows the entire play area. Open the map name for map and snapping settings.',
        Editing:
          'Pick an object and tap to place it. Drag to move. Hold to select several. Tap empty ground to clear. Use Repeat for multiple copies. Tap points and Finish to draw roads. Ground opens shaping and paint.',
        Controller:
          'Left stick moves the cursor and pans at the edges. Click it for tools. Right stick orbits. Click it for multi-select. Triggers zoom. LB / RB rotate or switch tabs. A selects, places or paints. B cancels. X copies. Y opens Objects. D-pad adjusts.',
        Keyboard:
          'Q opens objects. E places. Shift-click adds to selection. F focuses. R rotates. Tab focuses tools. Esc goes back. Ctrl or Cmd with Z undoes, S saves.',
      };
      description = help[data.section];
      items = Object.keys(help).map((section) =>
        item(
          section,
          () => {
            data.section = section;
          },
          { selected: section === data.section },
        ),
      );
    } else if (name === 'exit') {
      title = 'Unsaved map';
      description = 'Save this draft before returning to Maps?';
      items = [
        item('Keep editing', dismiss),
        item('Save & exit', () =>
          task(async () => {
            await save();
            exit();
          }),
        ),
        item('Discard & exit', exit),
      ];
    } else {
      title = 'Map builder';
      items = [
        item('Map Check', () => show('check')),
        item(
          'Publish',
          () =>
            task(async () => {
              await publish();
              if (screen?.name === 'map') dismiss();
            }),
          { accent: true },
        ),

        item('Starting maps', () => show('templates')),
        item('Generate map', () => show('generate')),
        item('Layer locks', () => show('layers')),
        item('Restore autosave', () =>
          confirm(
            'Restore autosave',
            'Replace the current map with the local draft? You can undo this change.',
            restore,
          ),
        ),
        item('Controls', () => show('help')),
        item('Exit builder', () => {
          dismiss();
          e.onUI('exit');
        }),
      ];
    }
    const settings = ['settings', 'snap'].includes(name);
    const tabs = settings
      ? ['settings', 'snap'].map((key, i) =>
          item(['Map', 'Snapping'][i], () => show(key, {}, false), { selected: key === name, disabled: busy }),
        )
      : [];
    if (settings) title = 'Map settings';
    const links = ['map', 'check', 'templates', 'generate'];
    for (const entry of items) {
      entry.link = links.includes(name) && !entry.slider && !['Publish', 'Exit builder'].includes(entry.label);
    }
    if (busy) {
      title = 'Working…';
      items = items.map((i) => ({ ...i, disabled: true }));
    }
    return {
      title,
      description,
      items,
      kind: 'list',
      page: name,
      tabs,
      primaryPair: name === 'map',
      back: history.length > 0,
      scope: screen.scope,
      busy,
    };
  }
  function saveGroup(name) {
    const objects = selection();
    if (!objects.length) return;
    const ids = new Set(objects.map((o) => o.id));
    for (const l of e.doc.ladders) if (ids.has(l.parentId)) ids.add(l.id);
    const all = [...ids].map((id) => clone(e.doc.get(id))),
      center = e.groupCenter(objects);
    for (const o of all) {
      o.x -= center.x;
      o.z -= center.z;
    }
    e.prefabs.push({
      id: uid('prefab'),
      name: name.trim().slice(0, 48) || 'Piece',
      objects: all,
      created: Date.now(),
    });
    e.persistPrefabs();
    e.toast('Group saved');
  }
  function action(id) {
    if (!id) return false;
    if (id.startsWith('value:')) {
      const split = id.lastIndexOf(':'),
        value = Number(id.slice(split + 1));
      const run = actions.get(id.slice(0, split));
      if (run && Number.isFinite(value) && !busy) {
        try {
          run(value);
        } catch (error) {
          show('error', { message: error.message });
        }
        e.syncUI();
      }
      return true;
    }
    if (id === 'close') {
      if (keyboard) {
        keyboard = null;
        if (screen?.name === 'groupName') reset();
        e.syncUI();
      } else close();
      return true;
    }
    if (keyboard && id.startsWith('text:')) {
      const key = id.slice(5);
      keyboard.error = '';
      if (key === 'done') commitText();
      else if (key === 'cancel') {
        keyboard = null;
        if (screen?.name === 'groupName') reset();
      } else if (key === 'back') {
        keyboard.draft = keyboard.selectAll ? '' : Array.from(keyboard.draft).slice(0, -1).join('');
        keyboard.selectAll = false;
      } else if (key === 'digits') keyboard.digits = !keyboard.digits;
      else if (key === 'clear') keyboard.draft = '';
      else if (key === 'caps') keyboard.caps = !keyboard.caps;
      else if (keyboard.draft.length < 64 || keyboard.selectAll) {
        if (keyboard.selectAll) keyboard.draft = '';
        keyboard.selectAll = false;
        keyboard.draft += key === 'space' ? ' ' : key;
      }
      e.syncUI();
      return true;
    }
    const run = actions.get(id);
    if (!run) return false;
    if (!busy) {
      try {
        run();
      } catch (error) {
        show('error', { message: error.message });
      }
    }
    e.syncUI();
    return true;
  }
  function key(ev) {
    if (!keyboard) return false;
    if (ev.ctrlKey || ev.metaKey) {
      if (ev.key.toLowerCase() === 'a') {
        keyboard.selectAll = true;
        return true;
      }
      // Native clipboard events carry text; no hidden input is necessary.
      if (['c', 'v', 'x'].includes(ev.key.toLowerCase())) return false;
      return true;
    }
    ev.preventDefault();
    if (ev.key === 'Enter') commitText();
    else if (ev.key === 'Escape') action('text:cancel');
    else if (ev.key === 'Backspace') action('text:back');
    else if (ev.key.startsWith('Arrow') || ev.key === 'Tab') return false;
    else if (ev.key.length === 1 && (!keyboard.numeric || /[0-9.\-]/.test(ev.key))) action('text:' + ev.key);
    return true;
  }
  function paste(ev) {
    if (!keyboard) return false;
    let value = ev.clipboardData?.getData('text/plain') || '';
    value = keyboard.numeric ? value.replace(/[^0-9.\-]/g, '') : value.replace(/[\r\n\t]+/g, ' ');
    keyboard.draft = ((keyboard.selectAll ? '' : keyboard.draft) + value).slice(0, 64);
    keyboard.selectAll = false;
    keyboard.error = '';
    e.syncUI();
    return true;
  }
  function copy(ev) {
    if (!keyboard || !ev.clipboardData) return false;
    ev.clipboardData.setData('text/plain', keyboard.draft);
    if (ev.type === 'cut') {
      keyboard.draft = '';
      keyboard.selectAll = false;
      e.syncUI();
    }
    return true;
  }
  return {
    show,
    close,
    dismiss,
    reset,
    model,
    properties: () => model(true),
    action,
    key,
    paste,
    copy,
    get active() {
      return !!screen;
    },
    get busy() {
      return busy;
    },
  };
}
