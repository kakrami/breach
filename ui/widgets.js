import { createNativeUi, nativeStyle, isWidget } from '../native-ui.js?v=4.14.14';
import { createNativeScreenTree } from '../native-screen-tree.js?v=4.14.14';
import { createCanvasInputOwner } from '../canvas-input.js?v=4.14.14';
import { APP_VERSION, gameModSpec, GAME_MOD_ORDER } from '../game-config.js?v=4.14.14';
import { createUiGestures } from '../ui-gestures.js?v=4.14.14';
export function installWidgetsSystem({
  widgetsSystem,
  controlsSystem,
  loadoutSystem,
  controllerNavigationSystem,
}) {
  let chatPlaceholder;
  // Native scene-graph construction. Text is never interpreted as markup or browser UI.
  function uiNode(type, text = '', classes = '', attrs = {}, children = []) {
    const node = widgetsSystem.tree.createElement(type);
    if (classes) node.className = classes;
    for (const [key, value] of Object.entries(attrs)) {
      if (value !== false && value !== null && value !== undefined)
        node.setAttribute(key, value === true ? '' : String(value));
    }
    if (text !== null && text !== '') node.textContent = String(text);
    node.append(...children.filter(Boolean));
    return node;
  }
  function createWidgetTree() {
    widgetsSystem.browserDocument = globalThis.document;
    widgetsSystem.nativeCanvas = widgetsSystem.browserDocument.getElementById('uiCanvas');
    widgetsSystem.tree = createNativeUi({
      canvas: widgetsSystem.nativeCanvas,
      tree: createNativeScreenTree(),
      realElements: {
        game: widgetsSystem.browserDocument.getElementById('game'),
        gameStage: widgetsSystem.browserDocument.getElementById('game'),
        uiCanvas: widgetsSystem.nativeCanvas,
      },
    });
    widgetsSystem.getComputedStyle = (el) => (isWidget(el) ? nativeStyle(el) : globalThis.getComputedStyle(el));
    widgetsSystem.uiCopy = (title, detail = '') => [
      uiNode('strong', title),
      ...(detail ? [uiNode('small', detail)] : []),
    ];
  }
  function bindScreenReferences() {
    widgetsSystem.appRoot = controlsSystem.$('appRoot');
    widgetsSystem.gameStage = controlsSystem.$('gameStage');
    widgetsSystem.entryScreen = controlsSystem.$('entryScreen');
    widgetsSystem.rotateGate = controlsSystem.$('rotateGate');
    widgetsSystem.menu = controlsSystem.$('menu');
    widgetsSystem.lobbyScreen = controlsSystem.$('lobbyScreen');
    widgetsSystem.pause = controlsSystem.$('pause');
    widgetsSystem.lobbyQuitConfirm = controlsSystem.$('lobbyQuitConfirm');
    widgetsSystem.mapDeleteConfirm = controlsSystem.$('mapDeleteConfirm');
    widgetsSystem.nameInput = controlsSystem.$('nameInput');
    widgetsSystem.codeInput = controlsSystem.$('codeInput');
    widgetsSystem.menuStatus = controlsSystem.$('menuStatus');
    widgetsSystem.deployTabs = [...widgetsSystem.tree.querySelectorAll('[data-deploy-tab]')];
    widgetsSystem.deployViews = [...widgetsSystem.tree.querySelectorAll('[data-deploy-view]')];
    widgetsSystem.lobbyModeButtons = [...widgetsSystem.tree.querySelectorAll('[data-lobby-mode-choice]')];
    widgetsSystem.lobbyPrimaryButtons = [...widgetsSystem.tree.querySelectorAll('[data-lobby-primary-choice]')];
    widgetsSystem.lobbySecondaryButtons = [
      ...widgetsSystem.tree.querySelectorAll('[data-lobby-secondary-choice]'),
    ];
    widgetsSystem.lobbyTacticalButtons = [
      ...widgetsSystem.tree.querySelectorAll('[data-lobby-tactical-choice]'),
    ];
    widgetsSystem.lobbyLethalButtons = [...widgetsSystem.tree.querySelectorAll('[data-lobby-lethal-choice]')];
    widgetsSystem.lobbyMapButtons = [...widgetsSystem.tree.querySelectorAll('[data-lobby-map-choice]')];
    widgetsSystem.lobbySideTabs = [...widgetsSystem.tree.querySelectorAll('[data-lobby-side-tab]')];
    widgetsSystem.lobbySideViews = [...widgetsSystem.tree.querySelectorAll('[data-lobby-side-view]')];
    widgetsSystem.matchPrimaryButtons = [...widgetsSystem.tree.querySelectorAll('[data-match-primary-choice]')];
    widgetsSystem.matchSecondaryButtons = [
      ...widgetsSystem.tree.querySelectorAll('[data-match-secondary-choice]'),
    ];
    widgetsSystem.matchTacticalButtons = [
      ...widgetsSystem.tree.querySelectorAll('[data-match-tactical-choice]'),
    ];
    widgetsSystem.matchLethalButtons = [...widgetsSystem.tree.querySelectorAll('[data-match-lethal-choice]')];
    widgetsSystem.lobbyRoster = controlsSystem.$('lobbyRoster');
    widgetsSystem.lobbyBotDifficulty = controlsSystem.$('lobbyBotDifficulty');
    widgetsSystem.lobbyMapPreview = controlsSystem.$('lobbyMapPreview');
    widgetsSystem.lobbyMinimapMode = controlsSystem.$('lobbyMinimapMode');
    widgetsSystem.lobbyMod = controlsSystem.$('lobbyMod');
    widgetsSystem.lobbyScoreLimit = controlsSystem.$('lobbyScoreLimit');
    widgetsSystem.lobbyTimeLimit = controlsSystem.$('lobbyTimeLimit');
    widgetsSystem.matchList = controlsSystem.$('matchList');
    widgetsSystem.matchCount = controlsSystem.$('matchCount');
    widgetsSystem.canvas = controlsSystem.$('game');
    widgetsSystem.connectionOverlay = controlsSystem.$('connectionOverlay');
    widgetsSystem.connectionText = controlsSystem.$('connectionText');
    widgetsSystem.chatComposer = controlsSystem.$('chatComposer');
    widgetsSystem.chatInput = controlsSystem.$('chatInput');
    widgetsSystem.chatInputText = controlsSystem.$('chatInputText');
    chatPlaceholder = controlsSystem.$('chatPlaceholder');
    widgetsSystem.chatKeyboard = controlsSystem.$('chatKeyboard');
    widgetsSystem.chatSendBtn = controlsSystem.$('chatSendBtn');
    widgetsSystem.chatShiftBtn = controlsSystem.$('chatShiftBtn');
    widgetsSystem.gameTextEditor = controlsSystem.$('gameTextEditor');
    widgetsSystem.gameTextEditorTitle = controlsSystem.$('gameTextEditorTitle');
    widgetsSystem.gameTextEditorValue = controlsSystem.$('gameTextEditorValue');
    widgetsSystem.gameTextEditorPlaceholder = controlsSystem.$('gameTextEditorPlaceholder');
    widgetsSystem.gameTextKeyboard = controlsSystem.$('gameTextKeyboard');
    widgetsSystem.gameTextShiftBtn = controlsSystem.$('gameTextShiftBtn');
    widgetsSystem.inputOwner = createCanvasInputOwner({
      getContext: () => {
        try {
          return (
            controllerNavigationSystem.controllerInputContext() +
            ':' +
            controllerNavigationSystem.controllerUiScopeId()
          );
        } catch {
          return 'boot';
        }
      },
    });
    widgetsSystem.uiGestures = createUiGestures({
      root: widgetsSystem.appRoot,
      getScope: controllerNavigationSystem.controllerInputContext,
      ownerDocument: widgetsSystem.tree,
      inputOwner: widgetsSystem.inputOwner,
    });
    widgetsSystem.lobbyMod.dataset.options = JSON.stringify(
      GAME_MOD_ORDER.map((id) => ({
        value: id,
        label: gameModSpec(id).name,
      })),
    );
    controlsSystem.initGameControls();
    loadoutSystem.bindLoadoutWorkspaceTabs();
    widgetsSystem.tree.querySelectorAll('[data-app-version]').forEach((el) => {
      el.textContent = `Version ${APP_VERSION}`;
    });
  }
  Object.assign(widgetsSystem, { uiNode, createWidgetTree, bindScreenReferences });
}
