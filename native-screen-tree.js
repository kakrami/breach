import chatComposer from './screens/chatComposer.js?v=4.14.125';
import gameTextEditor from './screens/gameTextEditor.js?v=4.14.125';
import menu from './screens/menu.js?v=4.14.125';
import lobbyScreen from './screens/lobbyScreen.js?v=4.14.125';
import lobbyQuitConfirm from './screens/lobbyQuitConfirm.js?v=4.14.125';
import mapDeleteConfirm from './screens/mapDeleteConfirm.js?v=4.14.125';
import pause from './screens/pause.js?v=4.14.125';
import loadoutPanel from './screens/loadoutPanel.js?v=4.14.125';
import settingsPanel from './screens/settingsPanel.js?v=4.14.125';
import adminPanel from './screens/adminPanel.js?v=4.14.125';
import { WEAPON_SPECS, WEAPON_ORDER, weaponFamily } from './game-config.js?v=4.14.125';
// Native semantic inventory. No browser DOM, markup parser, or CSS layout is used.
// Geometry and visual hierarchy are owned by native-layout.js; classes/data are
// stable behavioral hooks for the game client and are not a styling source.
export const NATIVE_SCREEN_TREE = {
  type: 'main',
  id: 'appRoot',
  classes: ['app-root'],
  children: [
    chatComposer,
    gameTextEditor,
    {
      type: 'section',
      id: 'rotateGate',
      classes: ['rotate-gate', 'hide'],
      attrs: { 'aria-label': 'Rotate to landscape' },
      children: [
        {
          type: 'div',
          classes: ['rotate-card'],
          children: [
            {
              type: 'div',
              classes: ['rotate-phone'],
              attrs: { 'aria-hidden': 'true' },
              children: [{ type: 'span' }],
            },
            {
              type: 'div',
              classes: ['rotate-copy'],
              children: [
                { type: 'h1', children: [{ type: '#text', text: 'Rotate to landscape' }] },
                {
                  type: 'button',
                  id: 'rotateFullscreenBtn',
                  classes: ['secondary-btn', 'rotate-exit'],
                  attrs: { type: 'button' },
                  children: [{ type: '#text', text: 'ENTER FULLSCREEN' }],
                },
                { type: 'div', id: 'rotateStatus', attrs: {'aria-live':'polite'} },
              ],
            },
          ],
        },
      ],
    },
    menu,
    lobbyScreen,
    lobbyQuitConfirm,
    mapDeleteConfirm,
    {
      type: 'section',
      id: 'connectionOverlay',
      classes: ['connection-overlay', 'hide'],
      attrs: { 'aria-label': 'Connecting', 'aria-live': 'polite' },
      children: [
        {
          type: 'div',
          classes: ['connection-card'],
          children: [
            { type: 'div', classes: ['spinner'], attrs: { 'aria-hidden': 'true' } },
            {
              type: 'div',
              classes: ['connection-copy'],
              children: [
                {
                  type: 'p',
                  id: 'connectionText',
                  classes: ['connection-status'],
                  children: [{ type: '#text', text: 'Connecting\u2026' }],
                },
                {
                  type: 'button',
                  id: 'connectionCancelBtn',
                  classes: ['secondary-btn', 'connection-cancel'],
                  attrs: { type: 'button' },
                  children: [{ type: '#text', text: 'CANCEL' }],
                },
              ],
            },
          ],
        },
      ],
    },
    pause,
    loadoutPanel,
    settingsPanel,
    adminPanel,
    {
      type: 'section',
      id: 'mapBuilderScreen',
      classes: ['map-builder-screen', 'hide'],
      attrs: { 'aria-label': 'Map Builder' },
      children: [{ type: 'div', id: 'mapBuilderHost' }],
    },
  ],
};

export function createNativeScreenTree() {
  const clone = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const tree = clone(NATIVE_SCREEN_TREE);
  // The host tuning controls must match the live arsenal. Build every
  // variant from its established family template before binding any controls.
  const find = (node, predicate) => predicate(node) ? node :
    (node.children || []).map(child => find(child, predicate)).find(Boolean);
  const grid = find(tree, node => node.classes?.includes('weapon-settings-grid'));
  if (!grid) throw new Error('Missing host weapon settings grid');
  const templates = new Map(grid.children.filter(node => node.attrs?.['data-admin-weapon-editor'])
    .map(node => [node.attrs['data-admin-weapon-editor'], node]));
  const cap = id => id[0].toUpperCase() + id.slice(1);
  grid.children = WEAPON_ORDER.map(id => {
    const family = id==='soccerBall'?'rpg':weaponFamily(id), template = templates.get(id) || templates.get(family);
    if (!template) throw new Error('Missing host weapon template for ' + id);
    if (templates.has(id)) return template;
    const node = clone(template);
    node.attrs['data-admin-weapon-editor'] = id;
    const rename = item => {
      if (item.id?.startsWith('set' + cap(family)))
        item.id = 'set' + cap(id) + item.id.slice(('set' + cap(family)).length);
      for (const child of item.children || []) rename(child);
    };
    rename(node);
    return node;
  });
  const visit = (node) => {
    const id = node.attrs?.['data-admin-weapon-editor'],
      overview = node.attrs?.['data-loadout-overview-weapon'];
    if (id && WEAPON_SPECS[id]) {
      const title = node.children?.find((child) => child.type === 'strong');
      if (title) title.children = [{ type: '#text', text: WEAPON_SPECS[id].name }];
    }
    if (overview)
      node.children = [
        { type: '#text', text: WEAPON_SPECS[overview.endsWith('primary') ? 'assault' : 'pistol'].name },
      ];
    for (const child of node.children || []) visit(child);
  };
  visit(tree);
  return tree;
}
export const NATIVE_SCREEN_IDS = Object.freeze([
  'rotateGate',
  'menu',
  'lobbyScreen',
  'pause',
  'loadoutPanel',
  'settingsPanel',
  'adminPanel',
  'lobbyQuitConfirm',
  'mapDeleteConfirm',
  'connectionOverlay',
  'chatComposer',
  'gameTextEditor',
]);
export default createNativeScreenTree;
