import { createGameMenu } from '../game-menu.js?v=3.0.0';
import { createMenuScene } from '../menu-scene.js?v=3.0.0';
import { createNativeRenderer } from '../native-layout.js?v=3.0.0';
import { installCanvasInteractionGuards } from '../canvas-input.js?v=3.0.0';
import { createUiFocusScope } from '../ui-focus.js?v=3.0.0';
export function installFrameSystem({
  widgetsSystem,
  graphicsSystem,
  controlsSystem,
  hudSystem,
  feedbackSystem,
  devicesSystem,
  controllerNavigationSystem,
  lifecycleSystem,
  menuSystem,
  frameSystem,
  roomsSystem,
  previewSystem,
}) {
  let controllerUiFrameLast;
  function drawNativeUiFrame() {
    frameSystem.nativeRenderer.tick();
    requestAnimationFrame(drawNativeUiFrame);
  }
  function resizeNativeUi() {
    frameSystem.nativeRenderer.resize({
      width: globalThis.visualViewport?.width || innerWidth,
      height: globalThis.visualViewport?.height || innerHeight,
      dpr: devicePixelRatio,
      safeArea: hudSystem.safeInsets(),
    });
  }
  function runPreEngineControllerFrame(now) {
    if (graphicsSystem.engineInitialized) return;
    requestAnimationFrame(runPreEngineControllerFrame);
    const dt = Math.min(0.1, Math.max(0, (now - controllerUiFrameLast) / 1000));
    controllerUiFrameLast = now;
    devicesSystem.updateGamepadInput(dt);
  }
  function startInterface() {
    frameSystem.integratedMenuAdapter = menuSystem.createIntegratedMenuAdapter();
    frameSystem.integratedMenuScene = createMenuScene({
      ready: async () => ((await graphicsSystem.ensureThreeEngine()) ? graphicsSystem.THREE : null),
      weaponModel: previewSystem.buildLoadoutPreviewModel,
      partModel: menuSystem.buildMenuPartModel,
    });
    frameSystem.integratedMenu = createGameMenu({
      ui: widgetsSystem.tree,
      adapter: frameSystem.integratedMenuAdapter,
      preview: frameSystem.integratedMenuScene,
    });
    frameSystem.nativeRenderer = createNativeRenderer({
      canvas: widgetsSystem.nativeCanvas,
      ui: widgetsSystem.tree,
      inputOwner: widgetsSystem.inputOwner,
      safeArea: hudSystem.safeInsets(),
      menuScene: frameSystem.integratedMenu,
      getNotice: () => feedbackSystem.activeToast(performance.now()),
      onAfterAction: () => {
        widgetsSystem.inputOwner.sync('native-action');
      },
    });
    requestAnimationFrame(drawNativeUiFrame);
    window.addEventListener('resize', resizeNativeUi);
    globalThis.visualViewport?.addEventListener('resize', resizeNativeUi);
    installCanvasInteractionGuards({
      canvases: [widgetsSystem.canvas, widgetsSystem.nativeCanvas],
      ownerDocument: widgetsSystem.browserDocument,
      inputOwner: widgetsSystem.inputOwner,
      onCancel: () => {
        widgetsSystem.uiGestures.cancel?.();
        devicesSystem.suspendGameplayInput('canvas-interruption', lifecycleSystem.shell.snapshot());
      },
    });
    window.__breachModuleBooted = true;
    createUiFocusScope({
      root: widgetsSystem.appRoot,
      ownerDocument: widgetsSystem.tree,
      inputOwner: widgetsSystem.inputOwner,
      surfaces: [
        widgetsSystem.entryScreen,
        widgetsSystem.rotateGate,
        widgetsSystem.menu,
        widgetsSystem.lobbyScreen,
        widgetsSystem.connectionOverlay,
        widgetsSystem.pause,
        controlsSystem.$('loadoutPanel'),
        controlsSystem.$('settingsPanel'),
        controlsSystem.$('adminPanel'),
        widgetsSystem.lobbyQuitConfirm,
        widgetsSystem.mapDeleteConfirm,
        widgetsSystem.chatComposer,
        widgetsSystem.gameTextEditor,
      ],
      getSurface: controllerNavigationSystem.controllerUiSurface,
      onNavigate: (dx, dy) => {
        const active = widgetsSystem.tree.activeElement;
        if (
          active &&
          controllerNavigationSystem.controllerElementVisible(
            active,
            controllerNavigationSystem.controllerUiSurface(),
          )
        )
          controllerNavigationSystem.setControllerUiFocus(active);
        return controllerNavigationSystem.moveControllerUiFocus(dx, dy);
      },
      onKeyboard: () =>
        devicesSystem.setActiveInputMode(devicesSystem.INPUT_MODE.KEYBOARD_MOUSE, {
          quiet: true,
        }),
    });
    controllerUiFrameLast = performance.now();
    requestAnimationFrame(runPreEngineControllerFrame);
    if (
      lifecycleSystem.shell.location === 'menu' &&
      controlsSystem.$('menuShell')?.dataset.deployMode === 'play'
    )
      queueMicrotask(() => void roomsSystem.refreshMatches());
    setInterval(() => {
      if (
        lifecycleSystem.shell.location === 'menu' &&
        controlsSystem.$('menuShell')?.dataset.deployMode === 'play'
      )
        queueMicrotask(() => void roomsSystem.refreshMatches());
    }, 7000);
    // Full-library audio preloading intentionally disabled; gameplay warms only essential cues.
  }
  Object.assign(frameSystem, { startInterface });
}
