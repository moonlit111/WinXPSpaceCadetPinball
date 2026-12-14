'use strict';

// Reuse the original package as-is. The offsets come from its original loader.
const pinballBuild = 'xp-volume-1';
const canvas = document.getElementById('canvas');
const loading = document.getElementById('loading-panel');
const message = document.getElementById('loading-message');
const progress = document.getElementById('progress');
function loadingFailed(error) {
  console.error(error);
  loading.hidden = false;
  message.textContent = '游戏启动失败，请检查网络和 WebGL 设置后重试。';
  progress.hidden = true;
  document.getElementById('retry').hidden = false;
}
document.getElementById('retry').onclick = () => location.reload();
canvas.addEventListener('webglcontextlost', () => loadingFailed('WebGL context lost'));
async function download(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  return response;
}
const resources = Promise.all([
  download('scripts/resources.json').then(r => r.json()),
  download('SpaceCadetPinball.data').then(r => r.arrayBuffer())
]);
resources.catch(loadingFailed);
var Module = {
  canvas,
  locateFile: file => file + '?v=' + pinballBuild,
  onAbort: loadingFailed,
  preRun: [function () {
    Module.addRunDependency('table');
    progress.value = 50;
    resources.then(([entries, data]) => {
      const fs = Module.FS;
      fs.mkdir('/game_resources');
      for (const [file, [start, end]] of Object.entries(entries)) {
        fs.writeFile('/game_resources/' + file, new Uint8Array(data, start, end - start));
      }
      progress.value = 90;
      Module.removeRunDependency('table');
    }).catch(loadingFailed);
  }],
  onAudioReady() {
    document.dispatchEvent(new Event('audio-ready'));
  },
  onTableReady() {
    document.title = '3D 弹球 - 太空军校生';
    loading.hidden = true;
    document.dispatchEvent(new Event('table-ready'));
  },
  onNewScore(score, name) {
    queueMicrotask(() => document.dispatchEvent(new CustomEvent('new-score', {detail: {score, name}})));
  }
};
const runtime = document.createElement('script');
runtime.src = 'SpaceCadetPinball.js?v=' + pinballBuild;
runtime.onerror = loadingFailed;
document.head.appendChild(runtime);
