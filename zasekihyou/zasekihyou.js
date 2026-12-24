(() => {
  const STORAGE_KEY = 'zasekihyou_state_v8';
  const STUDENT_COUNT = 29;
  const MIN_DESK_W = 54;
  const MAX_DESK_W = 190;
  const MIN_DESK_H = 30;
  const MAX_DESK_H = 115;
  const MIN_VIEW_ZOOM = 0.5;
  const MAX_VIEW_ZOOM = 3.0;
  const ZERO_EDGE_THRESHOLD = 2;

  const state = {
    mode: 'view', // 'sort' | 'edit' | 'view'
    displayMode: 'image', // 'image' | 'desk'
    alignTargetAngle: 0, // 0 | 90
    multiSelect: false,
    selectedId: null,
    selectedIds: [],
    scaleFactor: 1,
    deskImageDataUrl: '',
    items: [],
    multiBox: {
      active: false,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      angle: 0
    },
    viewTransform: {
      scale: 1,
      panX: 0,
      panY: 0
    }
  };

  const stageWrap = document.getElementById('stageWrap');
  const stage = document.getElementById('stage');
  const stageTransform = document.getElementById('stageTransform');
  const desksLayer = document.getElementById('desksLayer');
  const viewZoomResetBtn = document.getElementById('viewZoomResetBtn');
  const multiBoxEl = document.getElementById('multiBox');
  const multiRotateHandle = document.getElementById('multiRotateHandle');
  const multiAngleBadge = document.getElementById('multiAngleBadge');
  const modeBadge = document.getElementById('modeBadge');
  const selectionCountEl = document.getElementById('selectionCount');
  const inspectorMount = document.getElementById('inspectorMount');
  const inspectorHint = document.getElementById('inspectorHint');
  const saveJsonModal = document.getElementById('saveJsonModal');
  const jsonFilenameInput = document.getElementById('jsonFilenameInput');
  const saveJsonCancelBtn = document.getElementById('saveJsonCancelBtn');
  const saveJsonConfirmBtn = document.getElementById('saveJsonConfirmBtn');
  const alignModal = document.getElementById('alignModal');
  const alignModalTitle = document.getElementById('alignModalTitle');
  const alignModalText = document.getElementById('alignModalText');
  const editModal = document.getElementById('editModal');
  const editModalCard = document.getElementById('editModalCard');
  const editModalTitle = document.getElementById('editModalTitle');
  const editModalMount = document.getElementById('editModalMount');
  const viewModal = document.getElementById('viewModal');
  const viewModalCard = document.getElementById('viewModalCard');
  const viewModalTitle = document.getElementById('viewModalTitle');
  const viewMemoBody = document.getElementById('viewMemoBody');
  const toastEl = document.getElementById('toast');
  const editorTemplate = document.getElementById('deskEditorTemplate');

  const displayImageBtn = document.getElementById('displayImageBtn');
  const displayDeskBtn = document.getElementById('displayDeskBtn');

  const modeButtons = {
    sort: document.getElementById('modeSortBtn'),
    edit: document.getElementById('modeEditBtn'),
    view: document.getElementById('modeViewBtn')
  };
  const multiSelectBtn = document.getElementById('multiSelectBtn');

  function isDesktop() {
    return window.innerWidth >= 900;
  }

  function normalizeAngle(deg) {
    let a = Math.round(Number(deg) || 0) % 360;
    if (a > 180) a -= 360;
    if (a < -180) a += 360;
    return a;
  }

  function computeAverageAngleMagnitude(items) {
    if (!Array.isArray(items) || items.length === 0) return 0;
    const sum = items.reduce((acc, item) => acc + Math.abs(normalizeAngle(item.angle || 0)), 0);
    return sum / items.length;
  }

  function getRotatedBounds(w, h, angleDeg) {
    const rad = (normalizeAngle(angleDeg) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    return {
      bw: w * cos + h * sin,
      bh: w * sin + h * cos
    };
  }

  function getItemImage(item) {
    if (state.displayMode === 'desk') return '';
    return (item && item.imageDataUrl) ? item.imageDataUrl : state.deskImageDataUrl;
  }

  function syncDisplayToggleUI() {
    const isImage = state.displayMode !== 'desk';
    displayImageBtn.classList.toggle('active', isImage);
    displayDeskBtn.classList.toggle('active', !isImage);
  }

  function setDisplayMode(nextMode, options = {}) {
    state.displayMode = nextMode === 'desk' ? 'desk' : 'image';
    syncDisplayToggleUI();
    if (!options.silent) {
      saveToLocal();
      render();
      renderInspector();
      showToast(state.displayMode === 'desk' ? '机図形表示に切り替えました' : '画像表示に切り替えました');
    }
  }

  function applyViewTransform() {
    const vt = state.viewTransform;
    stageTransform.style.transform = `translate3d(${vt.panX}px, ${vt.panY}px, 0) scale(${vt.scale})`;
    const isDefault = Math.abs(vt.scale - 1) < 0.02 && Math.abs(vt.panX) < 1 && Math.abs(vt.panY) < 1;
    viewZoomResetBtn.hidden = isDefault;
    viewZoomResetBtn.textContent = `${Math.round(vt.scale * 100)}%`;
  }

  function resetViewTransform(toast = false) {
    state.viewTransform = { scale: 1, panX: 0, panY: 0 };
    applyViewTransform();
    if (toast) showToast('表示倍率を100%に戻しました');
  }

  function clientToStage(clientX, clientY) {
    const rect = stageWrap.getBoundingClientRect();
    const vt = state.viewTransform;
    return {
      x: (clientX - rect.left - vt.panX) / vt.scale,
      y: (clientY - rect.top - vt.panY) / vt.scale
    };
  }

  viewZoomResetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    resetViewTransform(true);
  });

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  function getStageBounds() {
    const w = Math.max(320, stageWrap.clientWidth || stage.clientWidth || 360);
    const h = Math.max(260, stageWrap.clientHeight || stage.clientHeight || 420);
    return { w, h };
  }

  function clampItemToStage(item, options = {}) {
    const { allowOverflow = true } = options;
    item.w = Math.max(MIN_DESK_W, Math.min(MAX_DESK_W, Math.round(item.w)));
    item.h = Math.max(MIN_DESK_H, Math.min(MAX_DESK_H, Math.round(item.h)));
    const pad = 10;
    if (allowOverflow) {
      item.x = Math.max(pad, Math.round(item.x));
      item.y = Math.max(pad, Math.round(item.y));
      return;
    }
    const { w: sw, h: sh } = getStageBounds();
    const maxX = Math.max(pad, sw - item.w - pad);
    const maxY = Math.max(pad, sh - item.h - pad);
    item.x = Math.max(pad, Math.min(maxX, Math.round(item.x)));
    item.y = Math.max(pad, Math.min(maxY, Math.round(item.y)));
  }

  function syncStageCanvasSize() {
    stage.style.width = '100%';
    stage.style.height = '100%';
  }

  function createGridLayout(count = STUDENT_COUNT, orientation = 'horizontal') {
    const { w: sw, h: sh } = getStageBounds();
    const isVertical = orientation === 'vertical';
    const cols = isVertical ? (sw < 560 ? 6 : 8) : (sw < 560 ? 5 : 6);
    const rows = Math.max(1, Math.ceil(count / cols));
    const padX = 16;
    const padY = 18;
    const gapX = isVertical ? 12 : 10;
    const gapY = isVertical ? 10 : 12;

    const availW = Math.max(180, sw - padX * 2 - gapX * (cols - 1));
    const availH = Math.max(150, sh - padY * 2 - gapY * (rows - 1));

    let deskW;
    let deskH;
    if (isVertical) {
      const slotW = Math.max(MIN_DESK_H, Math.floor(availW / cols));
      const slotH = Math.max(MIN_DESK_W, Math.floor(availH / rows));
      deskH = Math.max(MIN_DESK_W, Math.min(132, slotH));
      deskW = Math.max(MIN_DESK_H, Math.min(Math.round(deskH * 0.62), slotW));
    } else {
      deskW = Math.max(MIN_DESK_W, Math.min(132, Math.floor(availW / cols)));
      deskH = Math.max(MIN_DESK_H, Math.min(Math.round(deskW * 0.62), Math.floor(availH / rows)));
    }

    const totalW = cols * deskW + (cols - 1) * gapX;
    const totalH = rows * deskH + (rows - 1) * gapY;
    const startX = Math.max(padX, Math.round((sw - totalW) / 2));
    const startY = Math.max(padY, Math.round((sh - totalH) / 2));

    const items = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const item = {
        id: 'desk-' + (i + 1) + '-' + Date.now().toString(36).slice(-3),
        type: 'desk',
        name: String(i + 1),
        memo: '',
        color: '#e8dec8',
        imageDataUrl: '',
        x: startX + c * (deskW + gapX),
        y: startY + r * (deskH + gapY),
        w: deskW,
        h: deskH,
        angle: isVertical ? 90 : 0
      };
      clampItemToStage(item, { allowOverflow: false });
      items.push(item);
    }
    return items;
  }

  // 重なりなし＆縦横「完全同一」の等間隔グリッド整列（上下左右中央寄せ）
  function alignItemsUniformGrid(items, targetAngle) {
    if (!Array.isArray(items) || items.length === 0) return;
    const { w: sw, h: sh } = getStageBounds();
    const outerPad = 18;
    const minGap = 14;
    const maxGap = 36;

    const boundsList = items.map((it) => getRotatedBounds(it.w, it.h, targetAngle));
    const maxBw = Math.max(...boundsList.map((b) => b.bw));
    const maxBh = Math.max(...boundsList.map((b) => b.bh));

    const usableW = Math.max(maxBw, sw - outerPad * 2);
    const cols = Math.max(1, Math.min(items.length, Math.floor((usableW + minGap) / (maxBw + minGap))));
    const rows = Math.max(1, Math.ceil(items.length / cols));

    let uniformGap = minGap;
    if (cols > 1 || rows > 1) {
      const freeW = cols > 1 ? (usableW - cols * maxBw) / (cols - 1) : maxGap;
      const usableH = Math.max(maxBh, sh - outerPad * 2);
      const freeH = rows > 1 ? (usableH - rows * maxBh) / (rows - 1) : maxGap;
      const candidate = Math.min(freeW, freeH);
      uniformGap = Math.round(Math.max(minGap, Math.min(maxGap, candidate)));
    }

    const stepX = maxBw + uniformGap;
    const stepY = maxBh + uniformGap;
    const totalGridW = cols * maxBw + Math.max(0, cols - 1) * uniformGap;
    const totalGridH = rows * maxBh + Math.max(0, rows - 1) * uniformGap;

    const startX = Math.max(outerPad, Math.round((sw - totalGridW) / 2));
    const startY = Math.max(outerPad, Math.round((sh - totalGridH) / 2));

    items.forEach((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cellCenterX = startX + c * stepX + maxBw / 2;
      const cellCenterY = startY + r * stepY + maxBh / 2;

      item.angle = targetAngle;
      item.x = Math.round(cellCenterX - item.w / 2);
      item.y = Math.round(cellCenterY - item.h / 2);
    });
  }

  function saveToLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: state.mode,
        displayMode: state.displayMode,
        scaleFactor: state.scaleFactor,
        deskImageDataUrl: state.deskImageDataUrl,
        items: state.items
      }));
    } catch (e) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          mode: state.mode,
          displayMode: state.displayMode,
          scaleFactor: state.scaleFactor,
          deskImageDataUrl: '',
          items: state.items.map((it) => ({ ...it, imageDataUrl: '' }))
        }));
      } catch (_) {}
    }
  }

  function loadFromLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.items) || parsed.items.length === 0) return false;
      state.items = parsed.items.filter((i) => i && i.type !== 'podium');
      if (state.items.length === 0) return false;
      if (['sort', 'edit', 'view'].includes(parsed.mode)) state.mode = parsed.mode;
      if (['image', 'desk'].includes(parsed.displayMode)) state.displayMode = parsed.displayMode;
      if (typeof parsed.scaleFactor === 'number') state.scaleFactor = parsed.scaleFactor;
      if (typeof parsed.deskImageDataUrl === 'string') state.deskImageDataUrl = parsed.deskImageDataUrl;
      state.items.forEach((it) => clampItemToStage(it, { allowOverflow: true }));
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
    applyViewTransform();
    saveToLocal();
    renderInspector();
  }

  function toggleMultiSelect() {
    state.multiSelect = !state.multiSelect;
    document.body.classList.toggle('multi-select', state.multiSelect);
    multiSelectBtn.classList.toggle('multi-active', state.multiSelect);
    if (state.multiSelect) {
      if (state.selectedId && !state.selectedIds.includes(state.selectedId)) {
        state.selectedIds = [state.selectedId];
      }
      syncMultiBoxFromSelection();
      showToast('複数選択モード：座席をタップして選択');
    } else {
      state.selectedIds = [];
      state.multiBox.active = false;
      showToast('複数選択モードを解除しました');
    }
    render();
    renderInspector();
  }

  function syncMultiBoxFromSelection() {
    const selectedItems = state.items.filter((i) => state.selectedIds.includes(i.id));
    if (selectedItems.length < 2) {
      state.multiBox.active = false;
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    selectedItems.forEach((item) => {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.w);
      maxY = Math.max(maxY, item.y + item.h);
    });
    const visualFirst = selectedItems.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x))[0];
    state.multiBox = {
      active: true,
      x: minX,
      y: minY,
      w: Math.max(0, maxX - minX),
      h: Math.max(0, maxY - minY),
      angle: normalizeAngle(visualFirst ? (visualFirst.angle || 0) : 0)
    };
  }

  // 複数選択枠の変形に合わせて座席を配置
  // ・縦(h)が0 → 横一列に等間隔
  // ・横(w)が0 → 縦一列に等間隔
  // ・それ以外 → 斜め対角線には乗せず、枠の中心を基準に相対位置・回転・拡縮を維持
  function applyMultiBoxTransformToItems(origBox, origItems, orderedIds = null, deltaAngle = 0) {
    const mb = state.multiBox;
    if (!mb.active || !Array.isArray(origItems) || origItems.length < 2) return;

    const isHeightZero = mb.h <= ZERO_EDGE_THRESHOLD;
    const isWidthZero = mb.w <= ZERO_EDGE_THRESHOLD;

    const byId = new Map(origItems.map((o) => [o.id, o]));
    const orderedOrig = Array.isArray(orderedIds) && orderedIds.length === origItems.length
      ? orderedIds.map((id) => byId.get(id)).filter(Boolean)
      : origItems.slice();

    const n = orderedOrig.length;

    if (isHeightZero && !isWidthZero) {
      // 縦0 → 横方向にまっすぐ等間隔
      const sorted = orderedOrig.slice().sort((a, b) => (a.cx - b.cx) || (a.cy - b.cy));
      const centerY = mb.y + mb.h / 2;
      const startX = mb.x;
      const spanW = Math.max(0, mb.w);
      sorted.forEach((o, idx) => {
        const target = state.items.find((i) => i.id === o.id);
        if (!target) return;
        const ratio = n > 1 ? idx / (n - 1) : 0.5;
        const cx = n > 1 ? startX + spanW * ratio : startX + spanW / 2;
        target.x = Math.round(cx - target.w / 2);
        target.y = Math.round(centerY - target.h / 2);
        target.angle = normalizeAngle(o.angle + deltaAngle);
        clampItemToStage(target, { allowOverflow: true });
      });
      return;
    }

    if (isWidthZero && !isHeightZero) {
      // 横0 → 縦方向にまっすぐ等間隔
      const sorted = orderedOrig.slice().sort((a, b) => (a.cy - b.cy) || (a.cx - b.cx));
      const centerX = mb.x + mb.w / 2;
      const startY = mb.y;
      const spanH = Math.max(0, mb.h);
      sorted.forEach((o, idx) => {
        const target = state.items.find((i) => i.id === o.id);
        if (!target) return;
        const ratio = n > 1 ? idx / (n - 1) : 0.5;
        const cy = n > 1 ? startY + spanH * ratio : startY + spanH / 2;
        target.x = Math.round(centerX - target.w / 2);
        target.y = Math.round(cy - target.h / 2);
        target.angle = normalizeAngle(o.angle + deltaAngle);
        clampItemToStage(target, { allowOverflow: true });
      });
      return;
    }

    if (isWidthZero && isHeightZero) {
      const centerX = mb.x + mb.w / 2;
      const centerY = mb.y + mb.h / 2;
      orderedOrig.forEach((o) => {
        const target = state.items.find((i) => i.id === o.id);
        if (!target) return;
        target.x = Math.round(centerX - target.w / 2);
        target.y = Math.round(centerY - target.h / 2);
        target.angle = normalizeAngle(o.angle + deltaAngle);
        clampItemToStage(target, { allowOverflow: true });
      });
      return;
    }

    // 通常時：斜め線には乗せず、枠の中心を基準に相対位置＆回転を反映
    const origCx = origBox.x + origBox.w / 2;
    const origCy = origBox.y + origBox.h / 2;
    const newCx = mb.x + mb.w / 2;
    const newCy = mb.y + mb.h / 2;
    const scaleX = origBox.w > 1 ? mb.w / origBox.w : 1;
    const scaleY = origBox.h > 1 ? mb.h / origBox.h : 1;

    const rad = (deltaAngle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    orderedOrig.forEach((o) => {
      const target = state.items.find((i) => i.id === o.id);
      if (!target) return;
      const dx = (o.cx - origCx) * scaleX;
      const dy = (o.cy - origCy) * scaleY;
      const rdx = dx * cos - dy * sin;
      const rdy = dx * sin + dy * cos;
      target.x = Math.round(newCx + rdx - target.w / 2);
      target.y = Math.round(newCy + rdy - target.h / 2);
      target.angle = normalizeAngle(o.angle + deltaAngle);
      clampItemToStage(target, { allowOverflow: true });
    });
  }

  function renderMultiBox() {
    const mb = state.multiBox;
    if (state.mode === 'view' || !state.multiSelect || !mb.active || state.selectedIds.length < 2) {
      multiBoxEl.hidden = true;
      return;
    }
    const w = Math.max(0, mb.w);
    const h = Math.max(0, mb.h);
    multiBoxEl.hidden = false;
    multiBoxEl.style.left = mb.x + 'px';
    multiBoxEl.style.top = mb.y + 'px';
    multiBoxEl.style.width = w + 'px';
    multiBoxEl.style.height = h + 'px';
    multiBoxEl.style.borderStyle = (w <= ZERO_EDGE_THRESHOLD || h <= ZERO_EDGE_THRESHOLD) ? 'solid' : 'dashed';
    multiBoxEl.style.transform = `rotate(${mb.angle}deg)`;
    multiAngleBadge.textContent = `${normalizeAngle(mb.angle)}°`;
  }

  function renderSelectionBadge() {
    const count = state.multiSelect ? state.selectedIds.length : (state.selectedId ? 1 : 0);
    selectionCountEl.hidden = count === 0;
    selectionCountEl.textContent = `${count}件選択中`;
  }

  function getSelectedItem() {
    return state.items.find((i) => i.id === state.selectedId) || null;
  }

  function buildEditorForm(item, options = {}) {
    const frag = editorTemplate.content.cloneNode(true);
    const nameInput = frag.querySelector('[data-role="nameInput"]');
    const memoInput = frag.querySelector('[data-role="memoInput"]');
    const colorInput = frag.querySelector('[data-role="colorInput"]');
    const angleInput = frag.querySelector('[data-role="angleInput"]');
    const angleValue = frag.querySelector('[data-role="angleValue"]');
    const angleMinus45Btn = frag.querySelector('[data-role="angleMinus45Btn"]');
    const anglePlus45Btn = frag.querySelector('[data-role="anglePlus45Btn"]');
    const previewDesk = frag.querySelector('[data-role="previewDesk"]');
    const previewImg = frag.querySelector('[data-role="previewImg"]');
    const previewLabel = frag.querySelector('[data-role="previewLabel"]');
    const pickImageBtn = frag.querySelector('[data-role="pickImageBtn"]');
    const clearItemImageBtn = frag.querySelector('[data-role="clearItemImageBtn"]');
    const sizeUpBtn = frag.querySelector('[data-role="sizeUpBtn"]');
    const sizeDownBtn = frag.querySelector('[data-role="sizeDownBtn"]');
    const itemImageInput = frag.querySelector('[data-role="itemImageInput"]');
    const deleteBtn = frag.querySelector('[data-role="deleteBtn"]');
    const footer = frag.querySelector('[data-role="footer"]');
    const cancelBtn = frag.querySelector('[data-role="cancelBtn"]');
    const saveBtn = frag.querySelector('[data-role="saveBtn"]');

    let draftImageDataUrl = item.imageDataUrl || '';
    let draftW = item.w || 88;
    let draftH = item.h || 52;

    nameInput.value = item.name || '';
    memoInput.value = item.memo || '';
    const color = item.color || '#e8dec8';
    colorInput.value = color;
    const angle = normalizeAngle(item.angle || 0);
    angleInput.value = angle;
    angleValue.textContent = `${angle}°`;

    function updatePreview() {
      const a = normalizeAngle(Number(angleInput.value) || 0);
      const imgUrl = state.displayMode === 'desk' ? '' : (draftImageDataUrl || state.deskImageDataUrl);
      const ratio = (draftW && draftH) ? (draftH / draftW) : 0.62;
      const baseScale = Math.sqrt((draftW * draftH) / (88 * 52));
      const maxW = Math.max(44, Math.min(104, 78 * Math.min(1.35, Math.max(0.75, baseScale))));
      const maxH = Math.max(30, Math.min(78, 54 * Math.min(1.35, Math.max(0.75, baseScale))));
      let pw = maxW;
      let ph = Math.round(maxW * ratio);
      if (ph > maxH) {
        ph = maxH;
        pw = Math.round(maxH / ratio);
      }

      previewDesk.style.width = Math.max(36, Math.round(pw)) + 'px';
      previewDesk.style.height = Math.max(22, Math.round(ph)) + 'px';
      previewDesk.style.fontSize = Math.max(9, Math.min(14, Math.round(ph * 0.34))) + 'px';
      previewDesk.style.transform = `rotate(${a}deg)`;
      previewDesk.style.backgroundColor = colorInput.value || '#e8dec8';
      previewLabel.textContent = nameInput.value.trim();

      if (imgUrl) {
        previewDesk.classList.add('has-image');
        previewImg.hidden = false;
        previewImg.src = imgUrl;
      } else {
        previewDesk.classList.remove('has-image');
        previewImg.hidden = true;
        previewImg.removeAttribute('src');
      }
      clearItemImageBtn.disabled = !draftImageDataUrl;
      sizeUpBtn.disabled = draftW >= MAX_DESK_W && draftH >= MAX_DESK_H;
      sizeDownBtn.disabled = draftW <= MIN_DESK_W && draftH <= MIN_DESK_H;
    }

    function applyItemScale(factor) {
      const cx = item.x + item.w / 2;
      const cy = item.y + item.h / 2;
      draftW = Math.max(MIN_DESK_W, Math.min(MAX_DESK_W, Math.round(draftW * factor)));
      draftH = Math.max(MIN_DESK_H, Math.min(MAX_DESK_H, Math.round(draftH * factor)));
      updatePreview();
      if (options.instantSave) {
        item.w = draftW;
        item.h = draftH;
        item.x = cx - item.w / 2;
        item.y = cy - item.h / 2;
        clampItemToStage(item, { allowOverflow: true });
        syncMultiBoxFromSelection();
        saveToLocal();
        render();
      }
    }

    updatePreview();

    sizeUpBtn.addEventListener('click', () => {
      applyItemScale(1.12);
      showToast('座席を拡大しました');
    });

    sizeDownBtn.addEventListener('click', () => {
      applyItemScale(0.89);
      showToast('座席を縮小しました');
    });

    function applyAngleDelta(delta) {
      const next = normalizeAngle((Number(angleInput.value) || 0) + delta);
      angleInput.value = next;
      angleValue.textContent = `${next}°`;
      updatePreview();
      if (options.instantSave) {
        item.angle = next;
        saveToLocal();
        render();
      }
    }

    angleMinus45Btn.addEventListener('click', () => applyAngleDelta(-45));
    anglePlus45Btn.addEventListener('click', () => applyAngleDelta(45));

    frag.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        colorInput.value = btn.dataset.color;
        if (options.onColorChange) options.onColorChange(btn.dataset.color);
        updatePreview();
        if (options.instantSave) {
          item.color = btn.dataset.color;
          saveToLocal();
          render();
        }
      });
    });

    colorInput.addEventListener('input', () => {
      if (options.onColorChange) options.onColorChange(colorInput.value);
      updatePreview();
      if (options.instantSave) {
        item.color = colorInput.value;
        saveToLocal();
        render();
      }
    });

    angleInput.addEventListener('input', () => {
      const a = normalizeAngle(Number(angleInput.value) || 0);
      angleValue.textContent = `${a}°`;
      updatePreview();
      if (options.instantSave) {
        item.angle = a;
        saveToLocal();
        render();
      }
    });

    nameInput.addEventListener('input', () => {
      updatePreview();
      if (options.instantSave) {
        item.name = nameInput.value.trim();
        saveToLocal();
        render();
      }
    });

    memoInput.addEventListener('input', () => {
      if (options.instantSave) {
        item.memo = memoInput.value;
        saveToLocal();
        render();
      }
    });

    pickImageBtn.addEventListener('click', () => itemImageInput.click());
    itemImageInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        draftImageDataUrl = String(reader.result || '');
        if (state.displayMode === 'desk') {
          state.displayMode = 'image';
          syncDisplayToggleUI();
        }
        updatePreview();
        if (options.instantSave) {
          item.imageDataUrl = draftImageDataUrl;
          saveToLocal();
          render();
        }
        showToast('この座席の画像を設定しました');
      };
      reader.readAsDataURL(file);
      itemImageInput.value = '';
    });

    clearItemImageBtn.addEventListener('click', () => {
      if (!draftImageDataUrl) return;
      draftImageDataUrl = '';
      updatePreview();
      if (options.instantSave) {
        item.imageDataUrl = '';
        saveToLocal();
        render();
      }
      showToast('個別画像を解除しました');
    });

    deleteBtn.addEventListener('click', () => {
      deleteItemById(item.id);
      if (options.onClose) options.onClose();
    });

    if (options.showFooter) {
      cancelBtn.addEventListener('click', () => {
        if (options.onClose) options.onClose();
      });
      saveBtn.addEventListener('click', () => {
        const cx = item.x + item.w / 2;
        const cy = item.y + item.h / 2;
        item.name = nameInput.value.trim();
        item.memo = memoInput.value;
        item.color = colorInput.value;
        item.angle = normalizeAngle(Number(angleInput.value) || 0);
        item.imageDataUrl = draftImageDataUrl;
        item.w = draftW;
        item.h = draftH;
        item.x = cx - item.w / 2;
        item.y = cy - item.h / 2;
        clampItemToStage(item, { allowOverflow: true });
        syncMultiBoxFromSelection();
        saveToLocal();
        render();
        renderInspector();
        if (options.onClose) options.onClose();
        showToast('座席の設定を保存しました');
      });
    } else {
      footer.remove();
    }

    return frag;
  }

  function renderInspector() {
    inspectorMount.innerHTML = '';
    const item = getSelectedItem();
    if (!item) {
      inspectorHint.textContent = state.multiSelect
        ? `${state.selectedIds.length}件選択中`
        : '座席を選択してください';
      inspectorMount.innerHTML =
        '<div class="inspector-empty">座席をタップすると、並び替え・編集・閲覧のどのモードでもここで設定変更できます。</div>';
      return;
    }
    inspectorHint.textContent = `${state.mode === 'view' ? '閲覧中（編集可）' : '編集中'}`;
    inspectorMount.appendChild(buildEditorForm(item, { instantSave: true }));
  }

  function openEditModal(item) {
    state.selectedId = item.id;
    renderSelectionBadge();
    renderInspector();
    render();
    if (isDesktop()) return;

    editModalTitle.textContent = `座席「${item.name || '無題'}」の設定`;
    editModalMount.innerHTML = '';
    const color = item.color || '#e8dec8';
    editModalCard.classList.add('themed');
    editModalCard.style.backgroundColor = color;
    editModalCard.style.borderColor = color;

    editModalMount.appendChild(buildEditorForm(item, {
      showFooter: true,
      instantSave: false,
      onColorChange: (c) => {
        editModalCard.style.backgroundColor = c;
        editModalCard.style.borderColor = c;
      },
      onClose: () => editModal.classList.remove('open')
    }));
    editModal.classList.add('open');
  }

  function openViewModal(item) {
    state.selectedId = item.id;
    renderSelectionBadge();
    renderInspector();
    render();

    viewModalTitle.textContent = item.name || '席メモ';
    viewMemoBody.textContent = (item.memo && item.memo.trim()) ? item.memo : 'メモは登録されていません。';
    const color = item.color || '#e8dec8';
    viewModalCard.classList.add('themed');
    viewModalCard.style.backgroundColor = color;
    viewModalCard.style.borderColor = color;
    viewModal.classList.add('open');
  }

  document.getElementById('viewCloseBtn').addEventListener('click', () => {
    viewModal.classList.remove('open');
  });

  function deleteItemById(id) {
    state.items = state.items.filter((i) => i.id !== id);
    state.selectedIds = state.selectedIds.filter((x) => x !== id);
    if (state.selectedId === id) {
      state.selectedId = state.items[0] ? state.items[0].id : null;
    }
    syncMultiBoxFromSelection();
    saveToLocal();
    render();
    renderInspector();
    showToast('座席を削除しました');
  }

  function render() {
    syncStageCanvasSize();
    desksLayer.innerHTML = '';
    state.items.forEach((item) => {
      clampItemToStage(item, { allowOverflow: true });
      const itemImgUrl = getItemImage(item);
      const el = document.createElement('div');
      el.className = 'desk-item';
      if (itemImgUrl) el.classList.add('has-image');
      if (item.id === state.selectedId) el.classList.add('selected');
      if (state.multiSelect && state.selectedIds.includes(item.id)) {
        el.classList.add('multi-selected');
      }
      el.dataset.id = item.id;
      el.style.width = item.w + 'px';
      el.style.height = item.h + 'px';
      el.style.left = item.x + 'px';
      el.style.top = item.y + 'px';
      el.style.backgroundColor = item.color || '#e8dec8';
      el.style.fontSize = Math.max(11, Math.min(17, Math.round(item.h * 0.34))) + 'px';
      el.style.transform = `rotate(${item.angle || 0}deg)`;

      if (itemImgUrl) {
        const img = document.createElement('img');
        img.className = 'desk-bg-img';
        img.src = itemImgUrl;
        img.alt = '';
        img.draggable = false;
        el.appendChild(img);
      }

      const frontBar = document.createElement('span');
      frontBar.className = 'desk-front-bar';
      el.appendChild(frontBar);

      const label = document.createElement('span');
      label.className = 'desk-label';
      label.textContent = item.name || '';
      el.appendChild(label);

      if (item.memo && item.memo.trim()) {
        const dot = document.createElement('span');
        dot.className = 'memo-dot';
        el.appendChild(dot);
      }

      const handle = document.createElement('div');
      handle.className = 'rotate-handle';
      handle.textContent = '↻';
      el.appendChild(handle);

      const angleBadge = document.createElement('div');
      angleBadge.className = 'angle-badge';
      angleBadge.textContent = `${item.angle || 0}°`;
      el.appendChild(angleBadge);

      attachItemEvents(el, item, handle, angleBadge);
      desksLayer.appendChild(el);
    });

    renderMultiBox();
    renderSelectionBadge();
    applyViewTransform();
  }

  // 全モード共通のピンチズーム＆スワイプ（パン）管理
  const activePointers = new Map();
  let pinchState = null;
  let panState = null;

  function getPointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function getPointerMidpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  function beginPinchIfNeeded() {
    if (activePointers.size < 2) {
      pinchState = null;
      return;
    }
    panState = null;
    stageWrap.classList.remove('panning');
    const pts = Array.from(activePointers.values());
    const dist = Math.max(10, getPointerDistance(pts[0], pts[1]));
    const mid = getPointerMidpoint(pts[0], pts[1]);
    const rect = stageWrap.getBoundingClientRect();
    const localMidX = mid.x - rect.left;
    const localMidY = mid.y - rect.top;
    const vt = state.viewTransform;
    pinchState = {
      startDist: dist,
      startScale: vt.scale,
      worldX: (localMidX - vt.panX) / vt.scale,
      worldY: (localMidY - vt.panY) / vt.scale
    };
  }

  function startStagePan(pointerId, clientX, clientY) {
    panState = {
      pointerId,
      lastX: clientX,
      lastY: clientY,
      startX: clientX,
      startY: clientY,
      moved: false
    };
    stageWrap.classList.add('panning');
  }

  stageWrap.addEventListener('pointerdown', (e) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size >= 2) {
      beginPinchIfNeeded();
      return;
    }
    if (e.target === stageWrap || e.target === stage || e.target === stageTransform || e.target === desksLayer) {
      startStagePan(e.pointerId, e.clientX, e.clientY);
    }
  });

  stageWrap.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2 && pinchState) {
      const pts = Array.from(activePointers.values());
      const dist = Math.max(10, getPointerDistance(pts[0], pts[1]));
      const mid = getPointerMidpoint(pts[0], pts[1]);
      const rect = stageWrap.getBoundingClientRect();
      const localMidX = mid.x - rect.left;
      const localMidY = mid.y - rect.top;

      const nextScale = Math.max(
        MIN_VIEW_ZOOM,
        Math.min(MAX_VIEW_ZOOM, pinchState.startScale * (dist / pinchState.startDist))
      );
      state.viewTransform.scale = nextScale;
      state.viewTransform.panX = localMidX - pinchState.worldX * nextScale;
      state.viewTransform.panY = localMidY - pinchState.worldY * nextScale;
      applyViewTransform();
      return;
    }

    if (panState && panState.pointerId === e.pointerId && !pinchState) {
      const dx = e.clientX - panState.lastX;
      const dy = e.clientY - panState.lastY;
      if (Math.hypot(e.clientX - panState.startX, e.clientY - panState.startY) > 6) {
        panState.moved = true;
      }
      panState.lastX = e.clientX;
      panState.lastY = e.clientY;
      state.viewTransform.panX += dx;
      state.viewTransform.panY += dy;
      applyViewTransform();
    }
  });

  function onStagePointerEnd(e) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      pinchState = null;
    }
    if (panState && panState.pointerId === e.pointerId) {
      panState = null;
      stageWrap.classList.remove('panning');
    }
  }

  stageWrap.addEventListener('pointerup', onStagePointerEnd);
  stageWrap.addEventListener('pointercancel', onStagePointerEnd);

  stageWrap.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey && !isDesktop()) return;
    e.preventDefault();
    const rect = stageWrap.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const vt = state.viewTransform;
    const worldX = (localX - vt.panX) / vt.scale;
    const worldY = (localY - vt.panY) / vt.scale;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextScale = Math.max(MIN_VIEW_ZOOM, Math.min(MAX_VIEW_ZOOM, vt.scale * factor));
    vt.scale = nextScale;
    vt.panX = localX - worldX * nextScale;
    vt.panY = localY - worldY * nextScale;
    applyViewTransform();
  }, { passive: false });

  function attachItemEvents(el, item, handle, angleBadge) {
    handle.addEventListener('pointerdown', (e) => {
      if (state.mode !== 'sort' || state.multiSelect) return;
      e.stopPropagation();
      e.preventDefault();
      state.selectedId = item.id;
      el.classList.add('rotating');

      const pointerId = e.pointerId;
      handle.setPointerCapture?.(pointerId);

      const cx = item.x + item.w / 2;
      const cy = item.y + item.h / 2;
      const startPt = clientToStage(e.clientX, e.clientY);
      const startPointerAngle = Math.atan2(startPt.y - cy, startPt.x - cx) * (180 / Math.PI);
      const startAngle = item.angle || 0;

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId || activePointers.size >= 2) return;
        const curPt = clientToStage(ev.clientX, ev.clientY);
        const curAngle = Math.atan2(curPt.y - cy, curPt.x - cx) * (180 / Math.PI);
        item.angle = normalizeAngle(startAngle + (curAngle - startPointerAngle));
        el.style.transform = `rotate(${item.angle}deg)`;
        angleBadge.textContent = `${item.angle}°`;
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        el.classList.remove('rotating');
        saveToLocal();
        renderInspector();
      };

      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });

    el.addEventListener('pointerdown', (e) => {
      if (e.target === handle) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size >= 2) {
        beginPinchIfNeeded();
        return;
      }

      if (state.mode === 'view') {
        startStagePan(e.pointerId, e.clientX, e.clientY);
        el._viewMoved = false;
        const sx = e.clientX;
        const sy = e.clientY;
        const onTrack = (ev) => {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 7) {
            el._viewMoved = true;
          }
        };
        const onEnd = () => {
          window.removeEventListener('pointermove', onTrack);
          window.removeEventListener('pointerup', onEnd);
          window.removeEventListener('pointercancel', onEnd);
        };
        window.addEventListener('pointermove', onTrack);
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
        return;
      }

      e.stopPropagation();

      if (state.multiSelect) {
        e.preventDefault();
        const idx = state.selectedIds.indexOf(item.id);
        if (idx >= 0) {
          state.selectedIds.splice(idx, 1);
        } else {
          state.selectedIds.push(item.id);
          state.selectedId = item.id;
        }
        syncMultiBoxFromSelection();
        saveToLocal();
        render();
        renderInspector();
        return;
      }

      const prevSelected = state.selectedId;
      state.selectedId = item.id;
      renderSelectionBadge();
      renderInspector();
      if (prevSelected !== item.id) {
        document.querySelectorAll('.desk-item.selected').forEach((n) => n.classList.remove('selected'));
        el.classList.add('selected');
      }

      if (state.mode !== 'sort') {
        startStagePan(e.pointerId, e.clientX, e.clientY);
        return;
      }
      e.preventDefault();

      const pointerId = e.pointerId;
      el.setPointerCapture?.(pointerId);
      el.classList.add('dragging');

      const startPt = clientToStage(e.clientX, e.clientY);
      const origX = item.x;
      const origY = item.y;
      let moved = false;

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId || activePointers.size >= 2) return;
        const curPt = clientToStage(ev.clientX, ev.clientY);
        const dx = curPt.x - startPt.x;
        const dy = curPt.y - startPt.y;
        if (Math.hypot(dx, dy) > 4) moved = true;
        item.x = origX + dx;
        item.y = origY + dy;
        clampItemToStage(item, { allowOverflow: true });
        el.style.left = item.x + 'px';
        el.style.top = item.y + 'px';
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        el.classList.remove('dragging');
        if (moved) {
          saveToLocal();
          syncStageCanvasSize();
        }
      };

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.multiSelect) return;
      if (state.mode === 'edit') {
        openEditModal(item);
      } else if (state.mode === 'view') {
        if (el._viewMoved) return;
        openViewModal(item);
      }
    });
  }

  // 複数選択枠の移動
  multiBoxEl.addEventListener('pointerdown', (e) => {
    if (!state.multiSelect || !state.multiBox.active) return;
    if (e.target === multiRotateHandle || e.target.classList.contains('multi-resize-handle')) return;
    e.stopPropagation();
    e.preventDefault();

    const pointerId = e.pointerId;
    multiBoxEl.setPointerCapture?.(pointerId);

    const targets = state.items.filter((i) => state.selectedIds.includes(i.id));
    const startPt = clientToStage(e.clientX, e.clientY);
    const origBox = { ...state.multiBox };
    const origItems = targets.map((t) => ({ id: t.id, x: t.x, y: t.y }));

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId || activePointers.size >= 2) return;
      const curPt = clientToStage(ev.clientX, ev.clientY);
      const dx = curPt.x - startPt.x;
      const dy = curPt.y - startPt.y;
      state.multiBox.x = origBox.x + dx;
      state.multiBox.y = origBox.y + dy;
      origItems.forEach((o) => {
        const t = targets.find((x) => x.id === o.id);
        if (!t) return;
        t.x = o.x + dx;
        t.y = o.y + dy;
        clampItemToStage(t, { allowOverflow: true });
      });
      render();
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      multiBoxEl.removeEventListener('pointermove', onMove);
      multiBoxEl.removeEventListener('pointerup', onUp);
      multiBoxEl.removeEventListener('pointercancel', onUp);
      saveToLocal();
    };

    multiBoxEl.addEventListener('pointermove', onMove);
    multiBoxEl.addEventListener('pointerup', onUp);
    multiBoxEl.addEventListener('pointercancel', onUp);
  });

  // 複数選択枠の回転（枠の中心を軸に相対回転）
  multiRotateHandle.addEventListener('pointerdown', (e) => {
    if (!state.multiSelect || !state.multiBox.active) return;
    e.stopPropagation();
    e.preventDefault();

    const pointerId = e.pointerId;
    multiRotateHandle.setPointerCapture?.(pointerId);

    const mb = state.multiBox;
    const origBox = { ...mb };
    const cx = origBox.x + origBox.w / 2;
    const cy = origBox.y + origBox.h / 2;
    const startPt = clientToStage(e.clientX, e.clientY);
    const startPtr = Math.atan2(startPt.y - cy, startPt.x - cx) * (180 / Math.PI);
    const startAngle = origBox.angle || 0;

    const origItems = state.items
      .filter((i) => state.selectedIds.includes(i.id))
      .map((t) => ({
        id: t.id,
        cx: t.x + t.w / 2,
        cy: t.y + t.h / 2,
        angle: normalizeAngle(t.angle || 0)
      }));

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId || activePointers.size >= 2) return;
      const curPt = clientToStage(ev.clientX, ev.clientY);
      const curPtr = Math.atan2(curPt.y - cy, curPt.x - cx) * (180 / Math.PI);
      const delta = normalizeAngle(curPtr - startPtr);

      mb.angle = normalizeAngle(startAngle + delta);
      applyMultiBoxTransformToItems(origBox, origItems, null, delta);
      render();
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      multiRotateHandle.removeEventListener('pointermove', onMove);
      multiRotateHandle.removeEventListener('pointerup', onUp);
      multiRotateHandle.removeEventListener('pointercancel', onUp);
      saveToLocal();
      renderInspector();
    };

    multiRotateHandle.addEventListener('pointermove', onMove);
    multiRotateHandle.addEventListener('pointerup', onUp);
    multiRotateHandle.addEventListener('pointercancel', onUp);
  });

  // 複数選択枠のリサイズ（縦0→横一列等間隔 / 横0→縦一列等間隔）
  document.querySelectorAll('.multi-resize-handle').forEach((handle) => {
    handle.addEventListener('pointerdown', (e) => {
      if (!state.multiSelect || !state.multiBox.active) return;
      e.stopPropagation();
      e.preventDefault();

      const pointerId = e.pointerId;
      handle.setPointerCapture?.(pointerId);

      const dir = handle.dataset.dir;
      const startPt = clientToStage(e.clientX, e.clientY);
      const origBox = { ...state.multiBox };

      const origItems = state.items
        .filter((i) => state.selectedIds.includes(i.id))
        .map((t) => ({
          id: t.id,
          cx: t.x + t.w / 2,
          cy: t.y + t.h / 2,
          angle: normalizeAngle(t.angle || 0)
        }));

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId || activePointers.size >= 2) return;
        const curPt = clientToStage(ev.clientX, ev.clientY);
        const dx = curPt.x - startPt.x;
        const dy = curPt.y - startPt.y;
        let nx = origBox.x, ny = origBox.y, nw = origBox.w, nh = origBox.h;

        if (dir.includes('e')) nw = Math.max(0, origBox.w + dx);
        if (dir.includes('s')) nh = Math.max(0, origBox.h + dy);
        if (dir.includes('w')) {
          const nextW = Math.max(0, origBox.w - dx);
          nx = origBox.x + (origBox.w - nextW);
          nw = nextW;
        }
        if (dir.includes('n')) {
          const nextH = Math.max(0, origBox.h - dy);
          ny = origBox.y + (origBox.h - nextH);
          nh = nextH;
        }

        state.multiBox.x = nx;
        state.multiBox.y = ny;
        state.multiBox.w = nw;
        state.multiBox.h = nh;

        applyMultiBoxTransformToItems(origBox, origItems, null, 0);
        render();
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        saveToLocal();
        renderInspector();
      };

      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  });

  // ヘッダー「画像 / 机」トグル
  displayImageBtn.addEventListener('click', () => setDisplayMode('image'));
  displayDeskBtn.addEventListener('click', () => setDisplayMode('desk'));

  // ボトムメニュー操作
  multiSelectBtn.addEventListener('click', toggleMultiSelect);

  function openAlignModal() {
    const avgMag = computeAverageAngleMagnitude(state.items);
    const targetAngle = avgMag >= 45 ? 90 : 0;
    state.alignTargetAngle = targetAngle;

    alignModalTitle.textContent = '座席の整列';
    alignModalText.textContent = targetAngle === 90
      ? `現在の角度平均が${Math.round(avgMag)}°（45°以上）のため、全座席を90°にして縦横均等に整列します。`
      : `現在の角度平均が${Math.round(avgMag)}°（45°未満）のため、全座席を0°にして縦横均等に整列します。`;
    alignModal.classList.add('open');
  }

  document.getElementById('alignBtn').addEventListener('click', openAlignModal);

  document.getElementById('alignCancelBtn').addEventListener('click', () => {
    alignModal.classList.remove('open');
  });

  document.getElementById('alignConfirmBtn').addEventListener('click', () => {
    alignModal.classList.remove('open');
    const targetAngle = state.alignTargetAngle === 90 ? 90 : 0;
    alignItemsUniformGrid(state.items, targetAngle);
    syncMultiBoxFromSelection();
    saveToLocal();
    render();
    renderInspector();
    showToast(targetAngle === 90 ? '全座席を90°にして均等整列しました' : '全座席を0°にして均等整列しました');
  });

  document.getElementById('addDeskBtn').addEventListener('click', () => {
    const { w: sw, h: sh } = getStageBounds();
    const nextNum = state.items.length + 1;
    const baseItem = state.items[0] || { w: 88, h: 52, color: '#e8dec8' };
    const item = {
      id: 'desk-' + Date.now().toString(36),
      type: 'desk',
      name: String(nextNum),
      memo: '',
      color: baseItem.color || '#e8dec8',
      imageDataUrl: '',
      x: Math.round(sw / 2 - baseItem.w / 2),
      y: Math.round(sh / 2 - baseItem.h / 2),
      w: baseItem.w,
      h: baseItem.h,
      angle: 0
    };
    clampItemToStage(item, { allowOverflow: true });
    state.items.push(item);
    state.selectedId = item.id;
    saveToLocal();
    render();
    renderInspector();
    showToast('座席を追加しました');
  });

  document.getElementById('rotateAll90Btn').addEventListener('click', () => {
    state.items.forEach((item) => {
      item.angle = normalizeAngle((item.angle || 0) + 90);
    });
    saveToLocal();
    render();
    renderInspector();
    showToast('全座席を90°回転しました');
  });

  function scaleAllDesks(factor) {
    state.scaleFactor = Math.max(0.6, Math.min(1.8, state.scaleFactor * factor));
    state.items.forEach((item) => {
      const cx = item.x + item.w / 2;
      const cy = item.y + item.h / 2;
      item.w = Math.max(MIN_DESK_W, Math.min(MAX_DESK_W, Math.round(item.w * factor)));
      item.h = Math.max(MIN_DESK_H, Math.min(MAX_DESK_H, Math.round(item.h * factor)));
      item.x = cx - item.w / 2;
      item.y = cy - item.h / 2;
      clampItemToStage(item, { allowOverflow: true });
    });
    syncMultiBoxFromSelection();
    saveToLocal();
    render();
    renderInspector();
  }

  document.getElementById('scaleUpBtn').addEventListener('click', () => {
    scaleAllDesks(1.12);
    showToast('全座席を拡大しました');
  });

  document.getElementById('scaleDownBtn').addEventListener('click', () => {
    scaleAllDesks(0.89);
    showToast('全座席を縮小しました');
  });

  // JSON保存モーダル＆読込
  function sanitizeJsonFilename(raw) {
    const trimmed = String(raw || '').trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\.json$/i, '');
    return (trimmed || 'zasekihyou') + '.json';
  }

  function openSaveJsonModal() {
    jsonFilenameInput.value = 'zasekihyou';
    saveJsonModal.classList.add('open');
    requestAnimationFrame(() => {
      jsonFilenameInput.focus();
      jsonFilenameInput.select();
    });
  }

  function closeSaveJsonModal() {
    saveJsonModal.classList.remove('open');
  }

  function executeSaveJson(filename) {
    const payload = {
      app: 'zasekihyou',
      version: 8,
      savedAt: new Date().toISOString(),
      displayMode: state.displayMode,
      deskImageDataUrl: state.deskImageDataUrl,
      items: state.items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeJsonFilename(filename);
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${a.download} を保存しました`);
  }

  document.getElementById('saveJsonBtn').addEventListener('click', openSaveJsonModal);
  saveJsonCancelBtn.addEventListener('click', closeSaveJsonModal);
  saveJsonConfirmBtn.addEventListener('click', () => {
    const name = jsonFilenameInput.value;
    closeSaveJsonModal();
    executeSaveJson(name);
  });

  jsonFilenameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveJsonConfirmBtn.click();
    } else if (e.key === 'Escape') {
      closeSaveJsonModal();
    }
  });

  saveJsonModal.addEventListener('click', (e) => {
    if (e.target === saveJsonModal) closeSaveJsonModal();
  });

  const jsonFileInput = document.getElementById('jsonFileInput');
  document.getElementById('loadJsonBtn').addEventListener('click', () => jsonFileInput.click());
  jsonFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const list = (Array.isArray(data) ? data : data.items).filter((i) => i && i.type !== 'podium');
      if (!list.length) throw new Error('invalid');
      if (!Array.isArray(data)) {
        if (typeof data.deskImageDataUrl === 'string') {
          state.deskImageDataUrl = data.deskImageDataUrl;
        }
        if (['image', 'desk'].includes(data.displayMode)) {
          state.displayMode = data.displayMode;
          syncDisplayToggleUI();
        }
      }
      state.items = list;
      state.items.forEach((it) => clampItemToStage(it, { allowOverflow: true }));
      state.selectedId = state.items[0].id;
      state.selectedIds = [];
      state.multiBox.active = false;
      resetViewTransform(false);
      saveToLocal();
      render();
      renderInspector();
      showToast('JSONから復元しました');
    } catch {
      showToast('JSONの読み込みに失敗しました');
    } finally {
      jsonFileInput.value = '';
    }
  });

  // モード切替
  modeButtons.sort.addEventListener('click', () => setMode('sort'));
  modeButtons.edit.addEventListener('click', () => setMode('edit'));
  modeButtons.view.addEventListener('click', () => setMode('view'));

  // 初期化
  document.getElementById('resetDefaultBtn').addEventListener('click', () => {
    if (!confirm('初期配置（生徒29席）に戻しますか？')) return;
    state.items = createGridLayout(STUDENT_COUNT, 'horizontal');
    state.selectedId = state.items[0] ? state.items[0].id : null;
    state.selectedIds = [];
    state.multiBox.active = false;
    resetViewTransform(false);
    saveToLocal();
    render();
    renderInspector();
    showToast('初期配置に戻しました');
  });

  window.addEventListener('resize', () => {
    render();
  });

  // 初期化
  if (!loadFromLocal()) {
    state.items = createGridLayout(STUDENT_COUNT, 'horizontal');
  }
  state.selectedId = state.items[0] ? state.items[0].id : null;
  syncDisplayToggleUI();
  setMode(state.mode);
  render();
  renderInspector();
})();
