(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const table = $('#canvas');
  const dialog = $('#info-dialog');
  const content = $('#dialog-content');
  const roots = all('.menu-root');
  const buttons = Object.fromEntries(all('[data-action]').map(b => [b.dataset.action, b]));
  const commands = {'new-game': 101, sound: 201, music: 202, 'launch-ball': 401, pause: 402, demo: 404};
  const shortcuts = {F1: 'controls', F2: 'new-game', F3: 'pause', F4: 'fullscreen', F5: 'sound', F6: 'music', F8: 'keys'};
  const defaults = ['KeyZ', 'Slash', 'Space', 'KeyX', 'Period', 'ArrowUp'];
  const keyNames = {
    Space: 'Space', Slash: '/', Period: '.', Comma: ',', Semicolon: ';',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ShiftLeft: '左 Shift', ShiftRight: '右 Shift', Enter: 'Enter'
  };
  for (const key of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    keyNames[(/\d/.test(key) ? 'Digit' : 'Key') + key] = key;
  }
  const labels = ['左挡板', '右挡板', '发射弹球', '晃动左侧', '晃动右侧', '晃动底部'];
  const pressed = new Map();
  const scoreQueue = [];
  const storageKey = 'pinball-xp-v1';
  let pref = {};
  try { pref = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  const channels = ['master', 'effects', 'music'];
  const volume = {};
  for (const channel of channels) {
    const value = pref.volume?.[channel];
    volume[channel] = Number.isInteger(value) ? Math.min(100, Math.max(0, value)) : 100;
  }
  let bindings = Array.isArray(pref.keys) && pref.keys.length === 6 && new Set(pref.keys).size === 6 &&
    pref.keys.every(k => Object.hasOwn(keyNames, k)) ? pref.keys : defaults;
  let ready = false, autoLaunch = false, autoResume = false, resumeOnRestore = false;
  let submit, wasClosed = false, lastState = '', notice = '', noticeUntil = 0;
  let storageFailed = false, fullscreenFallback = false;
  const state = () => ready ? Module._xp_state() : 0;
  const paused = () => Boolean(state() & 1);
  function put(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }
  function notify(text) {
    notice = text;
    noticeUntil = performance.now() + 2200;
    sync();
  }
  function scores() {
    return Array.from({length: 5}, (_, i) => ({
      name: Module.UTF8ToString(Module._xp_name(i)), score: Module._xp_best(i)
    })).filter(row => row.score > 0);
  }
  function save() {
    pref = {volume, keys: bindings, sound: !!(state() & 2), music: !!(state() & 4),
      players: state() >> 8, scores: scores(), scale: pref.scale, pixelated: !!pref.pixelated};
    try { localStorage.setItem(storageKey, JSON.stringify(pref)); }
    catch { storageFailed = true; notify('浏览器未允许保存，仅本次有效'); }
  }
  function addScore(score, name) {
    if (!Number.isInteger(score) || score < 1 || score > 2147483647 || typeof name !== 'string') return;
    const chars = Array.from(name.trim().slice(0, 32));
    while (new TextEncoder().encode(chars.join('')).length > 31) chars.pop();
    Module.ccall('xp_add_score', null, ['number', 'string'], [score, chars.join('') || '玩家']);
  }
  function applyDisplay() {
    if (!['auto', 'original', 'large'].includes(pref.scale)) pref.scale = 'auto';
    document.documentElement.style.setProperty('--scale', {auto: '1050px', original: '614px', large: '100vw'}[pref.scale]);
    document.body.classList.toggle('pixelated', !!pref.pixelated);
  }
  function applyKeys() {
    all('[data-key]').forEach(el => put(el, keyNames[bindings[el.dataset.key]]));
  }
  function sync() {
    if (!ready) return;
    const flags = state(), serving = Module._xp_serving();
    const current = [flags, !!document.fullscreenElement, fullscreenFallback].join(':');
    if (lastState !== current) {
      lastState = current;
      for (const [name, bit] of [['demo', 8], ['music', 4], ['sound', 2]]) {
        buttons[name].setAttribute('aria-pressed', !!(flags & bit));
      }
      buttons.fullscreen.setAttribute('aria-pressed', !!document.fullscreenElement || fullscreenFallback);
      buttons['high-scores'].disabled = !(flags & 32);
      buttons['launch-ball'].disabled = !(flags & 16);
      put($('#pause-label'), flags & 1 ? '继续游戏' : '暂停游戏');
      put($('#player-count'), (flags >> 8) + ' 人');
    }
    const status = (flags & 1) ? '已暂停' :
      (flags & 8) ? '演示中' :
      !(flags & 16) ? '游戏结束' :
      autoLaunch ? '球到位后将自动发射' :
      serving ? '正在准备弹球…' :
      pressedHas(2) ? '正在蓄力…' :
      '游戏中';
    put($('#runtime-status'), performance.now() < noticeUntil ? notice : status);
    put($('#player-status'), '玩家 ' + Module._xp_player() + ' / ' + Module._xp_players());
  }

  function showMenu(root, keyboard = false) {
    roots.forEach(item => {
      item.classList.toggle('open', item === root);
      item.querySelector('.menu-trigger').setAttribute('aria-expanded', item === root);
    });
    if (!root) return;
    sync();
    if (keyboard) root.querySelector('button[data-action]:enabled')?.focus();
  }
  function focusTable() {
    if (!dialog.open && !document.body.classList.contains('minimized')) table.focus({preventScroll: true});
  }
  for (const root of roots) {
    const trigger = root.querySelector('.menu-trigger');
    trigger.onclick = event => {
      const alreadyOpen = root.classList.contains('open');
      showMenu(alreadyOpen ? null : root, event.detail === 0);
      if (alreadyOpen) focusTable();
    };
    root.onpointerenter = e => {
      if (e.pointerType === 'mouse' && $('.menu-root.open') && !root.classList.contains('open')) showMenu(root);
    };
  }
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.menu-root')) showMenu(null);
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.menu-root')) showMenu(null);
  });
  Object.entries(buttons).forEach(([name, button]) => {
    button.disabled = true;
    button.onclick = () => act(name);
  });

  function showDialog(title, html, onSubmit, extra, ok = '确定', previewAudio = false) {
    showMenu(null);
    if (!dialog.open) {
      releaseAll();
      autoResume = !previewAudio && !paused();
      if (autoResume) Module._xp_command(commands.pause);
    }
    put($('#dialog-title'), title);
    content.innerHTML = html; // Static markup only. Player names are assigned via textContent/value.
    submit = onSubmit;
    $('#cancel').hidden = !onSubmit;
    $('#extra').hidden = !extra;
    $('#extra').onclick = extra?.action || null;
    put($('#extra'), extra?.label || '');
    put($('#confirm'), ok);
    if (!dialog.open) dialog.showModal();
    $('#confirm').focus();
    sync();
  }
  $('#dialog-form').onsubmit = event => {
    event.preventDefault();
    if (submit?.() !== false) dialog.close();
  };
  all('[data-close-dialog]').forEach(btn => { btn.onclick = () => dialog.close(); });
  dialog.addEventListener('close', () => {
    if (autoResume && paused()) Module._xp_command(commands.pause);
    autoResume = false;
    sync();
    focusTable();
    promptNextScore();
  });
  function showScores() {
    const rows = scores();
    showDialog('最高分', '<table class="scores"><thead><tr><th>名次</th><th>姓名</th><th>分数</th></tr></thead><tbody></tbody></table><p id="score-note"></p>', null,
      rows.length ? {label: '清除记录…', action() {
        showDialog('清除最高分', '<p>确定要清除本浏览器中的全部最高分记录吗？</p>', () => {
          Module._xp_clear_scores();
          save();
          showScores();
          return false;
        }, null, '清除');
        $('#cancel').focus();
      }} : null);
    for (let i = 0; i < 5; i++) {
      const tr = $('.scores tbody').insertRow();
      for (const value of [i + 1, rows[i]?.name || '—', rows[i]?.score.toLocaleString('zh-CN') || '—']) {
        tr.insertCell().textContent = value;
      }
    }
    put($('#score-note'), storageFailed ? '仅在本次游戏中保留。' :
      rows.length ? '记录保存在此浏览器中。' : '还没有记录。完成一局游戏后，前五名可以留下姓名。');
  }
  document.addEventListener('new-score', event => {
    scoreQueue.push(event.detail);
    promptNextScore();
  });
  function promptNextScore() {
    if (dialog.open || !ready) return;
    while (scoreQueue.length) {
      const {score, name} = scoreQueue.shift();
      const rank = Module._xp_rank(score);
      if (rank < 0) continue;
      showDialog('恭喜，进入前五名！', '<p id="score-summary"></p><label>姓名<input type="text" id="score-name" maxlength="31" autocomplete="off"></label>', () => {
        addScore(score, $('#score-name').value.trim() || name);
        save();
      }, null, '保存');
      put($('#score-summary'), '本局得分 ' + score.toLocaleString('zh-CN') + '，排名第 ' + (rank + 1) + '。');
      $('#score-name').value = name.replace(/^Player\s*/i, '玩家 ');
      $('#score-name').select();
      break;
    }
  }
  function choosePlayers() {
    const count = state() >> 8;
    showDialog('选择玩家人数', '<fieldset><legend>玩家人数</legend>' +
      [1,2,3,4].map(n => '<label><input type="radio" name="players" value="' + n + '"' +
        (n === count ? ' checked' : '') + '>' + n + ' 人</label>').join('') +
      '</fieldset><p>更改人数会开始新游戏。多人游戏共用键盘，轮流操作。</p>', () => {
        const next = Number($('input[name=players]:checked').value);
        if (next !== count) {
          autoLaunch = false;
          Module._xp_command(407 + next);
          save();
        }
      });
  }
  function chooseKeys() {
    showDialog('玩家控制', '<p>为每个动作选择不同的按键。</p><div id="bindings"></div><p id="binding-error" role="alert"></p>', () => {
      const keys = all('#bindings select').map(el => el.value);
      if (new Set(keys).size !== 6) {
        put($('#binding-error'), '有按键重复，请重新选择。');
        return false;
      }
      bindings = keys;
      applyKeys();
      save();
    }, {label: '恢复默认', action() {
      all('#bindings select').forEach((el, i) => { el.value = defaults[i]; });
      put($('#binding-error'), '');
    }});
    labels.forEach((label, i) => {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const select = document.createElement('select');
      for (const [code, name] of Object.entries(keyNames)) select.add(new Option(name, code));
      select.value = bindings[i];
      wrapper.append(select);
      $('#bindings').append(wrapper);
    });
  }
  function applyVolume(levels) {
    Module._xp_set_volume(levels.master, levels.effects, levels.music);
  }
  // Apply saved levels before the first sound and respect both on/off switches.
  document.addEventListener('audio-ready', () => {
    applyVolume({...volume, effects: pref.sound === false ? 0 : volume.effects,
      music: pref.music === false ? 0 : volume.music});
  }, {once: true});

  function chooseVolume() {
    const draft = {...volume};
    const names = {master: '总音量', effects: '音效', music: '音乐'};
    const muted = [];
    if (!(state() & 2)) muted.push('音效');
    if (!(state() & 4)) muted.push('音乐');
    const rows = channels.map(key =>
      '<div class="volume-row"><label for="volume-' + key + '">' + names[key] + '</label>' +
      '<input type="range" id="volume-' + key + '" min="0" max="100" step="1">' +
      '<output for="volume-' + key + '"></output></div>').join('');
    function refresh() {
      for (const key of channels) {
        const slider = $('#volume-' + key);
        slider.value = draft[key];
        slider.nextElementSibling.value = draft[key] + '%';
        slider.setAttribute('aria-valuetext', draft[key] + '%');
      }
      applyVolume(draft);
    }
    showDialog('音量', '<fieldset class="volume-controls"><legend>音量调节</legend>' + rows +
      '</fieldset><div class="volume-preview"><button type="button" class="xp-button" id="preview-sound">试听音效</button>' +
      '<span id="volume-note"></span></div>', () => {
        Object.assign(volume, draft);
        put($('#volume-level'), volume.master + '%');
        save();
      }, {label: '恢复默认', action() {
        for (const key of channels) draft[key] = 100;
        refresh();
      }}, '确定', true);
    Module._xp_volume_dialog(1);
    // Closing via Escape, Cancel or the title bar discards unsaved changes.
    dialog.addEventListener('close', () => {
      applyVolume(volume);
      Module._xp_volume_dialog(0);
    }, {once: true});
    for (const key of channels) {
      const slider = $('#volume-' + key);
      slider.oninput = () => {
        draft[key] = slider.valueAsNumber;
        refresh();
      };
    }
    $('#preview-sound').disabled = !(state() & 2);
    $('#preview-sound').onclick = () => Module._xp_preview_sound();
    put($('#volume-note'), muted.length ? muted.join('和') + '已在选项中关闭。' :
      paused() ? '游戏暂停中，继续后播放音乐。' : '');
    refresh();
    $('#volume-master').focus();
  }
  function chooseDisplay() {
    showDialog('显示设置', '<fieldset><legend>窗口中的球台</legend><label>大小<select id="scale">' +
      '<option value="auto">自动适应</option><option value="original">原始大小 (600 × 416)</option>' +
      '<option value="large">尽量放大</option></select></label><label><input type="checkbox" id="pixelated">保留像素边缘</label></fieldset>' +
      '<p>最大化和全屏时，球台会保持比例并适应屏幕。</p>', () => {
        pref.scale = $('#scale').value;
        pref.pixelated = $('#pixelated').checked;
        applyDisplay();
        save();
      });
    $('#scale').value = pref.scale;
    $('#pixelated').checked = !!pref.pixelated;
  }
  function help() {
    const keys = bindings.map(k => keyNames[k]);
    showDialog('操作说明', '<p>按 F2 新开一局。等弹球进入发射槽后，按住 <b>' + keys[2] +
      '</b> 蓄力，松开发射。也可以在“游戏”菜单中选择“发射弹球”。</p>' +
      '<p><b>' + keys[0] + '</b> 和 <b>' + keys[1] + '</b> 控制左右挡板。' +
      '依次用 <b>' + keys.slice(3).join('、') + '</b> 晃动左侧、右侧和底部。频繁晃动会触发倾斜警告。</p>' +
      '<p>也可以按住鼠标左键或右键操作挡板，用中键发射。触屏可按住球台下方的按钮。</p>' +
      '<p>F3 暂停或继续　F4 全屏　F5 音效<br>F6 音乐　F8 自定义按键</p>');
  }
  function act(action) {
    showMenu(null);
    if (!ready || dialog.open || buttons[action]?.disabled) return;
    focusTable();
    noticeUntil = 0;
    if (action in commands) {
      if (['new-game', 'demo', 'pause'].includes(action)) releaseAll();
      if (action === 'new-game' || action === 'demo') autoLaunch = false;
      if (action === 'launch-ball' && Module._xp_serving()) {
        if (paused()) Module._xp_command(commands.pause);
        autoLaunch = true;
      } else {
        Module._xp_command(commands[action]);
      }
      if (action === 'music' || action === 'sound') {
        save();
        const on = state() & (action === 'music' ? 4 : 2);
        notify((action === 'music' ? '音乐' : '音效') + (on ? '已开启' : '已关闭'));
      }
      sync();
      return;
    }
    switch (action) {
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen().catch(() => notify('无法退出全屏'));
        else if (fullscreenFallback) maximize();
        else if (!document.fullscreenEnabled) fitWindow();
        else document.documentElement.requestFullscreen().catch(fitWindow);
        break;
      case 'high-scores': showScores(); break;
      case 'players': choosePlayers(); break;
      case 'keys': chooseKeys(); break;
      case 'volume': chooseVolume(); break;
      case 'display': chooseDisplay(); break;
      case 'controls': help(); break;
      case 'about':
        showDialog('关于 3D 弹球', '<p><b>3D 弹球 - 太空军校生</b></p><p>原作由 Cinematronics 和 Microsoft 制作。' +
          '本页使用 <a href="https://github.com/k4zmu2a/SpaceCadetPinball" target="_blank" rel="noreferrer">SpaceCadetPinball</a> 引擎和 ' +
          '<a href="https://github.com/alula/SpaceCadetPinball" target="_blank" rel="noreferrer">alula 的 Web 移植</a>。</p>' +
          '<p><a href="third-party/NOTICE.txt" target="_blank" rel="noreferrer">来源与许可说明</a></p>');
        break;
      case 'exit':
        showDialog('退出 3D 弹球', '<p>确定结束当前游戏并关闭窗口吗？</p>', () => {
          autoResume = false;
          hideWindow(true);
        }, null, '退出');
        break;
    }
  }
  function pressedHas(action) { return [...pressed.values()].includes(action); }
  function hold(input, action) {
    if (!ready || dialog.open || paused() || pressed.has(input)) return;
    noticeUntil = 0;
    if (action === 2) autoLaunch = false;
    if (!pressedHas(action)) {
      Module._xp_control(action, 1);
      $('[data-control="' + action + '"]')?.classList.add('pressed');
    }
    pressed.set(input, action);
    sync();
  }
  function release(input) {
    if (!pressed.has(input)) return;
    const action = pressed.get(input);
    pressed.delete(input);
    if (!pressedHas(action)) {
      Module._xp_control(action, 0);
      $('[data-control="' + action + '"]')?.classList.remove('pressed');
    }
  }
  function releaseAll() { for (const input of pressed.keys()) release(input); }
  all('[data-control]').forEach(button => {
    button.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      focusTable();
      hold(e.pointerId, Number(button.dataset.control));
    };
    button.onlostpointercapture = button.onpointerup = button.onpointercancel = e => release(e.pointerId);
    button.oncontextmenu = e => e.preventDefault();
  });
  table.oncontextmenu = e => e.preventDefault();
  // SDL listens on document for mouseup. A menu click must not release a held flipper.
  const mouseButtons = new Set();
  table.addEventListener('mousedown', event => mouseButtons.add(event.button));
  window.addEventListener('mouseup', event => {
    if (!mouseButtons.delete(event.button)) event.stopPropagation();
  }, true);
  window.addEventListener('blur', () => { mouseButtons.clear(); releaseAll(); showMenu(null); });
  document.addEventListener('fullscreenchange', sync);
  function handleKey(e) {
    if (!ready || dialog.open || document.body.classList.contains('minimized') || e.ctrlKey || e.metaKey) return;
    const open = $('.menu-root.open');
    const mnemonic = {KeyG: 'game', KeyO: 'options', KeyH: 'help'}[e.code];
    if (e.altKey && mnemonic) {
      showMenu($('[data-menu="' + mnemonic + '"]'), true);
    } else if (e.altKey) {
      return;
    } else if (fullscreenFallback && !open && e.key === 'Escape') {
      maximize();
    } else if (shortcuts[e.key]) {
      if (!e.repeat) act(shortcuts[e.key]);
    } else if (open) {
      const items = [...open.querySelectorAll('[data-action]:enabled')];
      const index = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        showMenu(null);
        focusTable();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        showMenu(roots[(roots.indexOf(open) + (e.key === 'ArrowRight' ? 1 : 2)) % roots.length], true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const step = e.key === 'ArrowDown' ? 1 : -1;
        items[index < 0 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length]?.focus();
      } else if (e.code === 'KeyN' && open.dataset.menu === 'game') {
        act('new-game');
      } else if (e.key === 'Tab') {
        showMenu(null);
        return;
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (index >= 0) items[index].click();
        else items[0]?.focus();
      } else return;
    } else if (e.target.matches('.menu-trigger') && e.key === 'ArrowDown') {
      showMenu(e.target.parentElement, true);
    } else if (e.target.matches('button') && (e.key === 'Enter' || e.key === ' ')) {
      if (e.target.hasAttribute('data-control')) hold(e.code, Number(e.target.dataset.control));
      else return;
    } else if (bindings.includes(e.code)) {
      if (!e.repeat) hold(e.code, bindings.indexOf(e.code));
    } else {
      // Avoid also invoking SDL shortcuts or the original, now remapped, keys.
      if (e.target === table && (defaults.includes(e.code) || e.key === 'Escape' || /^F\d+$/.test(e.key))) e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
  window.addEventListener('keydown', handleKey, true);
  window.addEventListener('keyup', event => {
    if (pressed.has(event.code)) {
      release(event.code);
      event.preventDefault();
    }
    if (event.target === table && (bindings.includes(event.code) || defaults.includes(event.code))) event.stopPropagation();
  }, true);

  function hideWindow(closing) {
    showMenu(null);
    releaseAll();
    wasClosed = closing;
    resumeOnRestore = !paused();
    if (ready && !paused()) Module._xp_command(commands.pause);
    document.body.classList.add('minimized');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    $('#restore').hidden = false;
    put($('#restore span'), closing ? '重新打开 3D 弹球' : '还原 3D 弹球');
    $('#restore').focus();
  }
  $('.minimize').onclick = () => hideWindow(false);
  $('#app-window .close').onclick = () => act('exit');
  $('#restore').onclick = () => {
    document.body.classList.remove('minimized');
    $('#restore').hidden = true;
    if (wasClosed) act('new-game');
    else if (resumeOnRestore && paused()) Module._xp_command(commands.pause);
    focusTable();
    sync();
  };
  function fitWindow() {
    if (!document.body.classList.contains('maximized')) maximize();
    fullscreenFallback = true;
    notify('浏览器未允许全屏，已最大化游戏窗口');
  }
  function maximize() {
    fullscreenFallback = false;
    const maximized = document.body.classList.toggle('maximized');
    const button = $('#maximize-button');
    button.title = maximized ? '向下还原' : '最大化';
    button.setAttribute('aria-label', button.title);
    focusTable();
  }
  $('#maximize-button').onclick = maximize;
  $('#app-window .xp-titlebar').ondblclick = e => { if (!e.target.closest('button')) maximize(); };

  applyKeys();
  applyDisplay();
  document.addEventListener('table-ready', () => {
    ready = true;
    for (const name of ['music', 'sound']) {
      if (pref[name] === false && state() & (name === 'music' ? 4 : 2)) Module._xp_command(commands[name]);
    }
    applyVolume(volume);
    put($('#volume-level'), volume.master + '%');
    if (Array.isArray(pref.scores)) {
      for (const row of pref.scores.slice(0, 5)) if (row) addScore(row.score, row.name);
    }
    if ([2,3,4].includes(pref.players)) Module._xp_command(407 + pref.players);
    Object.values(buttons).forEach(button => { button.disabled = false; });
    if (document.body.classList.contains('minimized')) Module._xp_command(commands.pause);
    else focusTable();
    sync();
    setInterval(() => {
      if (autoLaunch && !dialog.open && !paused() && !Module._xp_serving()) {
        autoLaunch = false;
        if (state() & 16) Module._xp_command(commands['launch-ball']);
      }
      sync();
    }, 70);
  }, {once: true});
})();
