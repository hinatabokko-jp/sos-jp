(() => {
  const STORAGE_KEY = 'zasekihyou_state_v1';
  const BASE_DESK_W = 88;
  const BASE_DESK_H = 50;
  const BASE_PODIUM_W = BASE_DESK_W * 2;
  const BASE_PODIUM_H = BASE_DESK_H;
  const STUDENT_COUNT = 29;
  const BASE_STAGE_W = 1120;
  const BASE_STAGE_H = 720;

  const state = {
    mode: 'sort', // 'sort' | 'edit' | 'view'
    selectedId: null,
    items: []
  };

  const stageWrap = document.getElementById('stageWrap');
  const stage = document.getElementById('stage');
  const desksLayer = document.getElementById('desksLayer');
  const modeBadge = document.getElementById('modeBadge');
  const toastEl = document.getElementById('toast');

  const modeButtons = {
    sort: document.getElementById('modeSortBtn'),
    edit: document.getElementById('modeEditBtn'),
    view: document.getElementById('modeViewBtn')
  };

  function normalizeAngle(deg) {
    let a = Math.round(deg) % 360;
    if (a > 180) a -= 360;
    if (a < -180) a += 360;
    return a;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  function getLayoutMetrics() {
    const wrapH = Math.max(360, stageWrap.clientHeight || window.innerHeight - 108);
    const wrapW = Math.max(320, stageWrap.clientWidth || window.innerWidth);
    const isMobile = wrapW < 768;

    // 縦幅に必ず収めるスケール係数（スマホは横スワイプ前提で横幅を広めに確保）
    const scaleY = wrapH / BASE_STAGE_H;
    const stageWidth = isMobile ? Math.max(960, Math.round(BASE_STAGE_W * scaleY)) : wrapW;

    const deskW = Math.max(66, Math.round(BASE_DESK_W * Math.min(1.15, Math.max(0.72, scaleY))));
    const deskH = Math.max(40, Math.round(BASE_DESK_H * Math.min(1.15, Math.max(0.72, scaleY))));
    const podiumW = deskW * 2;
    const podiumH = deskH;

    return { wrapW, wrapH, stageWidth, scaleY, deskW, deskH, podiumW, podiumH };
  }

  // 先生から見た見え方：黒板＆教壇を画面下中央に配置し、29席は横6列×縦5列（傾きなし・整列）で配置
  function createArchLayout(metrics = getLayoutMetrics()) {
    const items = [];
    const { stageWidth, wrapH, deskW, deskH, podiumW, podiumH } = metrics;
    const centerX = stageWidth / 2;
    const blackboardReserve = 42;
    const podiumGap = 14;
    const podiumY = Math.max(220, wrapH - blackboardReserve - podiumH);

    // 教壇（机2つ分・黒板の前＝下中央）
    items.push({
      id: 'podium-1',
      type: 'podium',
      name: '教 壇',
      memo: '先生の場所',
      color: '#d6b47c',
      x: Math.round(centerX - podiumW / 2),
      y: Math.round(podiumY),
      w: podiumW,
      h: podiumH,
      angle: 0
    });

    // 日本のふつうの教室：横6列 × 縦5列（29席、傾き0°、教壇側へ整列）
    const cols = 6;
    const rows = 5;
    const colGap = Math.max(10, Math.min(28, Math.round((stageWidth - cols * deskW) / (cols + 1.5))));
    const gridW = cols * deskW + (cols - 1) * colGap;
    const startX = Math.round(centerX - gridW / 2);

    const topMargin = 18;
    const areaBottom = podiumY - podiumGap;
    const availH = Math.max(rows * deskH, areaBottom - topMargin);
    const rowStep = availH / rows;
    const rowGap = Math.max(6, Math.min(18, Math.round((availH - rows * deskH) / Math.max(1, rows - 1))));
    const actualRowH = deskH + rowGap;
    const totalGridH = rows * deskH + (rows - 1) * rowGap;
    const startY = Math.max(topMargin, Math.round(areaBottom - totalGridH));

    let num = 1;
    // 手前（教壇に近い側）から奥へ、または奥から手前へ整列（横6列×縦5列）
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (num > STUDENT_COUNT) break;
        const x = Math.round(startX + c * (deskW + colGap));
        const y = Math.round(startY + r * Math.min(actualRowH, rowStep));

        items.push({
          id: 'desk-' + num,
          type: 'desk',
          name: String(num),
          memo: '',
          color: '#e8dec8',
          x,
          y,
          w: deskW,
          h: deskH,
          angle: 0
        });
        num++;
      }
    }

    return items;
  }

  function applyStageSize() {
    const metrics = getLayoutMetrics();
    stage.style.width = metrics.stageWidth + 'px';
    stage.style.height = metrics.wrapH + 'px';
    return metrics;
  }

  function rescaleExistingItems(prevMetrics, nextMetrics) {
    const sx = nextMetrics.stageWidth / (prevMetrics.stageWidth || nextMetrics.stageWidth);
    const sy = nextMetrics.wrapH / (prevMetrics.wrapH || nextMetrics.wrapH);
    state.items.forEach((item) => {
      const isPodium = item.type === 'podium';
      const nw = isPodium ? nextMetrics.podiumW : nextMetrics.deskW;
      const nh = isPodium ? nextMetrics.podiumH : nextMetrics.deskH;
      const cx = (item.x + item.w / 2) * sx;
      const cy = (item.y + item.h / 2) * sy;
      item.w = nw;
      item.h = nh;
      item.x = Math.max(0, Math.min(nextMetrics.stageWidth - nw, Math.round(cx - nw / 2)));
      item.y = Math.max(6, Math.min(nextMetrics.wrapH - nh - 38, Math.round(cy - nh / 2)));
    });
  }

  function saveToLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: state.mode,
        stageWidth: stage.clientWidth,
        stageHeight: stage.clientHeight,
        items: state.items
      }));
    } catch (e) {
      console.warn(e);
    }
  }

  function loadFromLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.items) || parsed.items.length === 0) return false;
      state.items = parsed.items;
      if (['sort', 'edit', 'view'].includes(parsed.mode)) {
        state.mode = parsed.mode;
      }
      const nextMetrics = applyStageSize();
      const prevMetrics = {
        stageWidth: parsed.stageWidth || nextMetrics.stageWidth,
        wrapH: parsed.stageHeight || nextMetrics.wrapH
      };
      if (parsed.stageHeight && Math.abs(parsed.stageHeight - nextMetrics.wrapH) > 4) {
        rescaleExistingItems(prevMetrics, nextMetrics);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function setMode(newMode) {
    state.mode = newMode;
    document.body.classList.remove('mode-sort', 'mode-edit', 'mode-view');
    document.body.classList.add('mode-' + newMode);

    Object.entries(modeButtons).forEach(([key, btn]) => {
      btn.classList.toggle('active', key === newMode);
    });

    const labels = {
      sort: '並び替えモード',
      edit: '編集モード',
      view: '閲覧モード'
    };
    modeBadge.textContent = labels[newMode];
    saveToLocal();
  }

  function render() {
    desksLayer.innerHTML = '';
    state.items.forEach((item) => {
      const el = document.createElement('div');
      el.className = 'desk-item' + (item.type === 'podium' ? ' podium' : '');
      if (item.id === state.selectedId) el.classList.add('selected');
      el.dataset.id = item.id;
      el.style.width = item.w + 'px';
      el.style.height = item.h + 'px';
      el.style.left = item.x + 'px';
      el.style.top = item.y + 'px';
      el.style.backgroundColor = item.color || '#e8dec8';
      el.style.transform = `rotate(${item.angle || 0}deg)`;

      const label = document.createElement('span');
      label.className = 'desk-label';
      label.textContent = item.name || '';
      el.appendChild(label);

      if (item.type === 'desk' && item.memo && item.memo.trim()) {
        const dot = document.createElement('span');
        dot.className = 'memo-dot';
        el.appendChild(dot);
      }

      const handle = document.createElement('div');
      handle.className = 'rotate-handle';
      handle.title = 'ドラッグで回転';
      handle.textContent = '↻';
      el.appendChild(handle);

      const angleBadge = document.createElement('div');
      angleBadge.className = 'angle-badge';
      angleBadge.textContent = `${item.angle || 0}°`;
      el.appendChild(angleBadge);

      attachItemEvents(el, item, handle, angleBadge);
      desksLayer.appendChild(el);
    });
  }

  function attachItemEvents(el, item, handle, angleBadge) {
    // 並び替えモード：回転つまみドラッグで角度変更
    handle.addEventListener('pointerdown', (e) => {
      if (state.mode !== 'sort') return;
      e.stopPropagation();
      e.preventDefault();

      state.selectedId = item.id;
      document.querySelectorAll('.desk-item.selected').forEach(n => n.classList.remove('selected'));
      el.classList.add('selected');
      el.classList.add('rotating');

      const rect = stage.getBoundingClientRect();
      const cx = rect.left + item.x + item.w / 2;
      const cy = rect.top + item.y + item.h / 2;
      const startPointerAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
      const startAngle = item.angle || 0;

      const onMove = (ev) => {
        const curAngle = Math.atan2(ev.clientY - cy, ev.clientX - cx) * (180 / Math.PI);
        let nextAngle = normalizeAngle(startAngle + (curAngle - startPointerAngle));
        if (ev.shiftKey) {
          nextAngle = Math.round(nextAngle / 15) * 15;
        }
        item.angle = nextAngle;
        el.style.transform = `rotate(${item.angle}deg)`;
        angleBadge.textContent = `${item.angle}°`;
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        el.classList.remove('rotating');
        saveToLocal();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    // 並び替えモード：ドラッグ移動（タップしてもモーダルは開かない）
    el.addEventListener('pointerdown', (e) => {
      if (e.target === handle) return;
      if (state.mode !== 'sort') return;

      e.preventDefault();
      state.selectedId = item.id;
      document.querySelectorAll('.desk-item.selected').forEach(n => n.classList.remove('selected'));
      el.classList.add('selected');

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = item.x;
      const origY = item.y;
      let moved = false;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        item.x = Math.max(0, Math.min(stage.clientWidth - item.w, Math.round(origX + dx)));
        item.y = Math.max(6, Math.min(stage.clientHeight - item.h - 38, Math.round(origY + dy)));
        el.style.left = item.x + 'px';
        el.style.top = item.y + 'px';
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (moved) saveToLocal();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    // 編集・閲覧モードのクリック処理
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.mode === 'edit') {
        openEditModal(item);
      } else if (state.mode === 'view') {
        openViewModal(item);
      }
    });
  }

  function applyModalTheme(cardEl, color) {
    const c = color || '#e8dec8';
    cardEl.classList.add('themed');
    cardEl.style.backgroundColor = c;
    cardEl.style.borderColor = c;
  }

  // 編集モーダル
  const editModal = document.getElementById('editModal');
  const editModalCard = document.getElementById('editModalCard');
  const editModalTitle = document.getElementById('editModalTitle');
  const editNameInput = document.getElementById('editNameInput');
  const editMemoInput = document.getElementById('editMemoInput');
  const editColorInput = document.getElementById('editColorInput');
  const editAngleInput = document.getElementById('editAngleInput');
  const editAngleValue = document.getElementById('editAngleValue');
  let editingItem = null;

  function openEditModal(item) {
    editingItem = item;
    editModalTitle.textContent = item.type === 'podium' ? '教壇の設定' : '机の設定';
    editNameInput.value = item.name || '';
    editMemoInput.value = item.memo || '';
    const color = item.color || '#e8dec8';
    editColorInput.value = color;
    applyModalTheme(editModalCard, color);
    const angle = normalizeAngle(item.angle || 0);
    editAngleInput.value = angle;
    editAngleValue.textContent = `${angle}°`;
    editModal.classList.add('open');
  }

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = btn.dataset.color;
      editColorInput.value = c;
      applyModalTheme(editModalCard, c);
    });
  });

  editColorInput.addEventListener('input', () => {
    applyModalTheme(editModalCard, editColorInput.value);
  });

  editAngleInput.addEventListener('input', () => {
    editAngleValue.textContent = `${editAngleInput.value}°`;
  });

  document.getElementById('editCancelBtn').addEventListener('click', () => {
    editModal.classList.remove('open');
    editingItem = null;
  });

  document.getElementById('editSaveBtn').addEventListener('click', () => {
    if (!editingItem) return;
    editingItem.name = editNameInput.value.trim();
    editingItem.memo = editMemoInput.value;
    editingItem.color = editColorInput.value;
    editingItem.angle = normalizeAngle(Number(editAngleInput.value) || 0);
    editModal.classList.remove('open');
    editingItem = null;
    saveToLocal();
    render();
    showToast('机の設定を保存しました');
  });

  // 閲覧モーダル
  const viewModal = document.getElementById('viewModal');
  const viewModalCard = document.getElementById('viewModalCard');
  const viewModalTitle = document.getElementById('viewModalTitle');
  const viewMemoBody = document.getElementById('viewMemoBody');

  function openViewModal(item) {
    viewModalTitle.textContent = item.name || '席メモ';
    viewMemoBody.textContent = (item.memo && item.memo.trim()) ? item.memo : 'メモは登録されていません。';
    applyModalTheme(viewModalCard, item.color || '#e8dec8');
    viewModal.classList.add('open');
  }

  document.getElementById('viewCloseBtn').addEventListener('click', () => {
    viewModal.classList.remove('open');
  });

  // JSON保存・読込
  document.getElementById('saveJsonBtn').addEventListener('click', () => {
    const payload = {
      app: 'zasekihyou',
      version: 1,
      savedAt: new Date().toISOString(),
      stageWidth: stage.clientWidth,
      stageHeight: stage.clientHeight,
      items: state.items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zasekihyou.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSONを保存しました');
  });

  const jsonFileInput = document.getElementById('jsonFileInput');
  document.getElementById('loadJsonBtn').addEventListener('click', () => {
    jsonFileInput.click();
  });

  jsonFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : data.items;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('invalid');
      }
      state.items = list;
      const nextMetrics = applyStageSize();
      if (!Array.isArray(data) && data.stageHeight && Math.abs(data.stageHeight - nextMetrics.wrapH) > 4) {
        rescaleExistingItems(
          { stageWidth: data.stageWidth || nextMetrics.stageWidth, wrapH: data.stageHeight },
          nextMetrics
        );
      }
      saveToLocal();
      render();
      showToast('JSONから復元しました');
    } catch {
      showToast('JSONの読み込みに失敗しました');
    } finally {
      jsonFileInput.value = '';
    }
  });

  // モード切替ボタン
  modeButtons.sort.addEventListener('click', () => setMode('sort'));
  modeButtons.edit.addEventListener('click', () => setMode('edit'));
  modeButtons.view.addEventListener('click', () => setMode('view'));

  // 弓形整列＆初期化
  document.getElementById('archBtn').addEventListener('click', () => {
    const metrics = applyStageSize();
    const podium = state.items.find(i => i.type === 'podium');
    const fresh = createArchLayout(metrics);
    const desks = fresh.filter(i => i.type === 'desk');
    const oldDesks = state.items.filter(i => i.type === 'desk');

    state.items = fresh.map((f) => {
      if (f.type === 'podium') {
        return podium ? { ...podium, x: f.x, y: f.y, w: f.w, h: f.h, angle: f.angle } : f;
      }
      const idx = desks.findIndex(d => d.id === f.id);
      const old = oldDesks[idx];
      if (!old) return f;
      return { ...old, x: f.x, y: f.y, w: f.w, h: f.h, angle: f.angle };
    });
    saveToLocal();
    render();
    showToast('弓形に整列しました');
  });

  document.getElementById('resetDefaultBtn').addEventListener('click', () => {
    if (!confirm('初期配置（生徒29席＋教壇1）に戻しますか？')) return;
    const metrics = applyStageSize();
    state.items = createArchLayout(metrics);
    state.selectedId = null;
    saveToLocal();
    render();
    showToast('初期配置に戻しました');
  });

  // リサイズ時に縦幅へ追従
  let lastMetrics = applyStageSize();
  window.addEventListener('resize', () => {
    const nextMetrics = applyStageSize();
    if (state.items.length > 0 && (
      Math.abs(nextMetrics.wrapH - lastMetrics.wrapH) > 2 ||
      Math.abs(nextMetrics.stageWidth - lastMetrics.stageWidth) > 2
    )) {
      rescaleExistingItems(lastMetrics, nextMetrics);
      lastMetrics = nextMetrics;
      saveToLocal();
      render();
    }
  });

  // 初期化
  if (!loadFromLocal()) {
    const metrics = applyStageSize();
    state.items = createArchLayout(metrics);
  }
  lastMetrics = applyStageSize();
  setMode(state.mode);
  render();
})();
