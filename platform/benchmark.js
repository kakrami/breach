import { createBenchmark } from '../benchmark.js?v=4.14.100';
import { APP_VERSION, BUILD_ID } from '../game-config.js?v=4.14.100';
export function installBenchmarkSystem({
  widgetsSystem,
  preferencesSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  identitySystem,
  settingsSystem,
  feedbackSystem,
  diagnosticsSystem,
  actorsSystem,
  benchmarkSystem,
}) {
  function benchmarkMetadata() {
    return {
      version: APP_VERSION,
      build: BUILD_ID,
      graphics: settingsSystem.playerSettings.graphics,
      effectiveQuality: graphicsSystem.graphicsPresentation().name,
      renderScale: graphicsSystem.targetPixelRatio(),
      width: graphicsSystem.renderer.domElement.width,
      height: graphicsSystem.renderer.domElement.height,
      map: mapsSystem.currentMapId,
      mode: rulesSystem.currentGameMode(),
      playersAtStart: 1 + actorsSystem.remotes.size,
      touch: identitySystem.isTouch,
      diagnostics: diagnosticsSystem.diagnosticsRecordingEnabled(),
    };
  }
  function exportBenchmark() {
    const blob = new Blob([JSON.stringify(benchmarkSystem.benchmark.report(), null, 2)], {
      type: 'application/json',
    });
    const a = widgetsSystem.browserDocument.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Breach-' + APP_VERSION + '-benchmark.json';
    widgetsSystem.browserDocument.body.append(a);
    try {
      a.click();
    } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
  }
  function registerBenchmark() {
    benchmarkSystem.benchmark = createBenchmark(preferencesSystem.preferences, (result, reason) => {
      if (reason === 'complete')
        feedbackSystem.showToast('RUN COMPLETE · ' + result.fps + ' FPS', {
          duration: 2200,
          key: 'benchmark',
        });
      if (reason === 'resolution changed' || reason === 'graphics changed')
        feedbackSystem.showToast(result ? 'BENCHMARK · PARTIAL RUN SAVED' : 'BENCHMARK STOPPED', {
          key: 'benchmark',
        });
    });
    widgetsSystem.browserDocument.addEventListener('visibilitychange', benchmarkSystem.benchmark.suspend);
    window.addEventListener('pagehide', benchmarkSystem.benchmark.suspend);
    window.addEventListener('blur', benchmarkSystem.benchmark.suspend);
  }
  Object.assign(benchmarkSystem, { benchmarkMetadata, exportBenchmark, registerBenchmark });
}
