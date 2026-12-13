(function () {
  'use strict';

  const canvas = document.getElementById('canvas');
  const dialog = document.getElementById('info-dialog');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogContent = document.getElementById('dialog-content');
  const statusCopy = document.getElementById('status-copy');

  const content = {
    about: {
      title: '关于 3D 弹球',
      html: '<p><strong>3D 弹球 - 太空军校生</strong></p><p>网页版运行 SpaceCadetPinball WebAssembly 引擎，保留原版球台、碰撞、计分、声音和键盘控制。</p><p>页面外壳使用 Windows XP Luna 风格重制，源码和资产来源见页底链接。</p>'
    },
    controls: {
      title: '操作说明',
      html: '<p><strong>键盘</strong></p><p><b>Z</b> 左挡板　<b>/</b> 右挡板　<b>Space</b> 发射弹球</p><p><b>X</b> 左侧倾斜　<b>.</b> 右侧倾斜　<b>↑</b> 向上倾斜</p><p><b>F2</b> 新游戏　<b>F3</b> 暂停/继续　<b>F4</b> 全屏　<b>F5/F6</b> 声音/音乐</p>'
    },
    'high-scores': {
      title: '最高分',
      html: '<p>最高分表由原版球台引擎保存。</p><p>打开弹球桌面内的 <strong>Game</strong> 菜单即可查看。</p>'
    }
  };

  function closeMenus() {
    document.querySelectorAll('.menu-root.open').forEach(function (root) {
      root.classList.remove('open');
    });
  }

  document.querySelectorAll('.menu-root').forEach(function (root) {
    const trigger = root.querySelector('.menu-trigger');
    trigger.addEventListener('click', function (event) {
      event.stopPropagation();
      const wasOpen = root.classList.contains('open');
      closeMenus();
      if (!wasOpen) root.classList.add('open');
    });
  });

  document.addEventListener('click', closeMenus);

  function focusGame() {
    if (canvas) canvas.focus();
  }

  function sendKey(key, keyCode) {
    focusGame();
    ['keydown', 'keyup'].forEach(function (type) {
      const event = new KeyboardEvent(type, {
        key: key,
        code: key,
        bubbles: true,
        cancelable: true
      });
      try {
        Object.defineProperties(event, {
          keyCode: { value: keyCode || 0 },
          which: { value: keyCode || 0 }
        });
      } catch (error) {}
      if (canvas) canvas.dispatchEvent(event);
    });
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }
  }

  function showDialog(kind) {
    const item = content[kind] || content.about;
    dialogTitle.textContent = item.title;
    dialogContent.innerHTML = item.html;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function runAction(action) {
    closeMenus();
    switch (action) {
      case 'new-game': sendKey('F2', 113); break;
      case 'launch-ball': sendKey(' ', 32); break;
      case 'pause': sendKey('F3', 114); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'sound': sendKey('F5', 116); break;
      case 'music': sendKey('F6', 117); break;
      case 'high-scores': showDialog('high-scores'); break;
      case 'controls': showDialog('controls'); break;
      case 'about': showDialog('about'); break;
      default: break;
    }
  }

  document.querySelectorAll('[data-action]').forEach(function (button) {
    button.addEventListener('click', function () { runAction(button.dataset.action); });
  });
  document.querySelectorAll('[data-close-dialog]').forEach(function (button) {
    button.addEventListener('click', function () { dialog.close(); });
  });
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });

  document.querySelector('.minimize').addEventListener('click', function () {
    document.body.classList.toggle('minimized');
  });
  document.querySelector('.close').addEventListener('click', function () {
    document.body.classList.toggle('minimized');
    statusCopy.textContent = document.body.classList.contains('minimized') ? '窗口已最小化，点击浏览器刷新可恢复' : '按 F2 开始新游戏 · F3 暂停/继续';
  });
  document.getElementById('maximize-button').addEventListener('click', function () {
    document.body.classList.toggle('maximized');
    this.title = document.body.classList.contains('maximized') ? '还原' : '最大化';
    this.setAttribute('aria-label', this.title);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeMenus();
    if (event.key === 'F1') { event.preventDefault(); showDialog('controls'); }
  });
})();
