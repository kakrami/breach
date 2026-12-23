import chatComposer from './screens/chatComposer.js?v=4.14.27';
import gameTextEditor from './screens/gameTextEditor.js?v=4.14.27';
import entryScreen from './screens/entryScreen.js?v=4.14.27';
import menu from './screens/menu.js?v=4.14.27';
import lobbyScreen from './screens/lobbyScreen.js?v=4.14.27';
import lobbyQuitConfirm from './screens/lobbyQuitConfirm.js?v=4.14.27';
import mapDeleteConfirm from './screens/mapDeleteConfirm.js?v=4.14.27';
import pause from './screens/pause.js?v=4.14.27';
import loadoutPanel from './screens/loadoutPanel.js?v=4.14.27';
import settingsPanel from './screens/settingsPanel.js?v=4.14.27';
import adminPanel from './screens/adminPanel.js?v=4.14.27';
import { WEAPON_SPECS } from './game-config.js?v=4.14.27';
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
    entryScreen,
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
  const tree =
    typeof structuredClone === 'function'
      ? structuredClone(NATIVE_SCREEN_TREE)
      : JSON.parse(JSON.stringify(NATIVE_SCREEN_TREE));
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
  'entryScreen',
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
