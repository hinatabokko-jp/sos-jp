// ===== COLLECTA - app.js =====

const STORAGE_KEY = 'oshi_altar_slots';
const STORAGE_CURRENT = 'oshi_altar_current';

let slots = [];
let currentSlotId = null;
let zIndexCounter = 10;
let selectedIds = new Set();
let isPinching = false;
let pinchState = null;
let stageScale = 1;
let stagePanX = 0;
let stagePanY = 0;
let isEditMode = false; // 編集モード/true、鑑賞モード/false
let isSpacePanReady = false;

let itemIdToFile = {};
let bgImageBase64 = '';
let gradSettings = { color1: '#f5f5fa', color2: '#e8e8f0', color3: '#d4d4e0', angle: 135, midPos: 50 };

const appRoot = document.getElementById('appRoot');
const sidebar = document.getElementById('sidebar');
const fullscreenToggle = document.getElementById('fullscreenToggle');
const altarStage = document.getElementById('altarStage');
const itemsLayer = document.getElementById('itemsLayer');
const bgImageLayer = document.getElementById('bgImageLayer');
const selectionSection = document.getElementById('selectionSection');
const selCount = document.getElementById('selCount');

/* ========== ボトムナビ ========== */
const bottomNav = document.getElementById('bottomNav');
const bottomSheet = document.getElementById('bottomSheet');
const bottomSheetOverlay = document.getElementById('bottomSheetOverlay');
const bottomSheetTitle = document.getElementById('bottomSheetTitle');
const bottomSheetBody = document.getElementById('bottomSheetBody');
const bottomSheetClose = document.getElementById('bottomSheetClose');

const sectionTitles = {
  altar: 'FILE',
  grad: '背景グラデーションを編集',
  bg: '背景画像',
  add: '画像を挿入'
};

function openBottomSheet(targetKey) {
  const isMobile = window.innerWidth <= 768;
  if (!isMobile) return;

  const sec = sidebar.querySelector(`[data-section="${targetKey}"]`);
  if (sec) {
    bottomSheetBody.innerHTML = sec.outerHTML;
    bottomSheetTitle.textContent = sectionTitles[targetKey] || 'メニュー';
  }

  rebindMobileInputs();
  bottomSheetOverlay.classList.add('active');
  bottomSheet.classList.add('active');

  document.querySelectorAll('.bottom-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.target === targetKey);
  });
}

function closeBottomSheet() {
  bottomSheetOverlay.classList.remove('active');
  bottomSheet.classList.remove('active');
  document.querySelectorAll('.bottom-nav-item').forEach(btn => btn.classList.remove('active'));
}

function rebindMobileInputs() {
  const bgUp = bottomSheetBody.querySelector('#bgImageUpload');
  if (bgUp) bgUp.addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    bgImageBase64 = await fileToBase64(file);
    bgImageLayer.style.backgroundImage = `url(${bgImageBase64})`;
    bgImageLayer.classList.add('active');
    document.getElementById('bgImageToggle').checked = true;
    autoSave(); e.target.value = '';
  });

  const bgToggle = bottomSheetBody.querySelector('#bgImageToggle');
  if (bgToggle) bgToggle.addEventListener('change', (e) => {
    if (bgImageBase64) { bgImageLayer.classList.toggle('active', e.target.checked); autoSave(); }
    else e.target.checked = false;
  });

  const clearBg = bottomSheetBody.querySelector('#clearBgBtn');
  if (clearBg) clearBg.addEventListener('click', () => {
    bgImageBase64 = ''; bgImageLayer.style.backgroundImage = ''; bgImageLayer.classList.remove('active');
    document.getElementById('bgImageToggle').checked = false; autoSave();
  });

  const imgUp = bottomSheetBody.querySelector('#imageUpload');
  if (imgUp) imgUp.addEventListener('change', handleImageUpload);

  const mobileGradBtn = bottomSheetBody.querySelector('#gradEditBtn');
  if (mobileGradBtn) {
    mobileGradBtn.addEventListener('click', () => {
      updateGradModalInputs();
      gradModal.classList.add('active');
    });
  }

  const newSlot = bottomSheetBody.querySelector('#newSlotName');
  const addSlot = bottomSheetBody.querySelector('#addSlotBtn');
  if (addSlot) {
    addSlot.addEventListener('click', () => {
      const name = newSlot.value.trim();
      if (!name) { alert('ファイルの名前を入力してください'); return; }
      saveCurrentSlot();
      const newS = createSlot(name); slots.push(newS); currentSlotId = newS.id;
      newSlot.value = ''; saveSlots(); renderSlotList(); loadSlot(newS.id);
    });
  }

  const saveJson = bottomSheetBody.querySelector('#saveJsonBtn');
  if (saveJson) {
    saveJson.addEventListener('click', async () => {
      const data = await buildFullSaveData(); if (!data) return;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.download = (data.slotName || 'collecta') + '_' + new Date().toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/[/\s:]/g, '') + '.json';
      link.href = URL.createObjectURL(blob); link.click();
    });
  }

  const loadJson = bottomSheetBody.querySelector('#loadJsonInput');
  if (loadJson) {
    loadJson.addEventListener('change', handleJsonLoad);
  }

  const clearBtn = bottomSheetBody.querySelector('#clearBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', clearAltar);
  }

  renderSlotList();
}

document.querySelectorAll('.bottom-nav-item').forEach(btn => {
  btn.addEventListener('click', () => openBottomSheet(btn.dataset.target));
});

bottomSheetClose.addEventListener('click', closeBottomSheet);
bottomSheetOverlay.addEventListener('click', closeBottomSheet);

/* ========== 全画面ボタン（□ / ✕） ========== */
fullscreenToggle.addEventListener('click', () => {
  const isFullscreen = !document.body.classList.contains('fs-mode');
  if (isFullscreen) {
    sidebar.classList.add('hidden');
    appRoot.classList.add('fullscreen');
    document.body.classList.add('fs-mode');
    bottomNav.classList.add('hidden');
    closeBottomSheet();
    fullscreenToggle.textContent = '✕';
  } else {
    sidebar.classList.remove('hidden');
    appRoot.classList.remove('fullscreen');
    document.body.classList.remove('fs-mode');
    bottomNav.classList.remove('hidden');
    fullscreenToggle.textContent = '□';
  }
});

/* ========== トリミング（Excel風） ========== */
let cropTargetItem = null;
let cropTargetMedia = null;
let cropOriginalSrc = '';
let cropArea = { x: 0, y: 0, w: 0, h: 0 };
let cropImgOffset = { x: 0, y: 0 };
let cropImgNatural = { w: 0, h: 0 };
let cropDisplay = { w: 0, h: 0 };
let cropDragging = null;
let cropStart = { x: 0, y: 0 };
let cropStartArea = { x: 0, y: 0, w: 0, h: 0 };
let cropStartOffset = { x: 0, y: 0 };

const cropOverlay = document.getElementById('cropOverlay');
const cropImage = document.getElementById('cropImage');
const cropPreviewWrap = document.getElementById('cropPreviewWrap');
const cropMaskTop = document.getElementById('cropMaskTop');
const cropMaskRight = document.getElementById('cropMaskRight');
const cropMaskBottom = document.getElementById('cropMaskBottom');
const cropMaskLeft = document.getElementById('cropMaskLeft');

document.getElementById('cropStartBtn').addEventListener('click', startCrop);
document.getElementById('cropCancel').addEventListener('click', cancelCrop);
document.getElementById('cropApply').addEventListener('click', applyCrop);

function startCrop() {
  if (selectedIds.size !== 1) { alert('画像を1枚だけ選択してください'); return; }
  const id = Array.from(selectedIds)[0];
  const item = document.querySelector(`.altar-item[data-id="${id}"]`);
  if (!item) return;
  const media = item.querySelector('img');
  if (!media) { alert('動画のトリミングには対応していません'); return; }

  const src = itemIdToFile[id] || media.src;
  if (!src) { alert('画像を読み込めませんでした'); return; }

  cropTargetItem = item;
  cropTargetMedia = media;
  cropOriginalSrc = src;

  cropImgOffset.x = 0;
  cropImgOffset.y = 0;
  cropImage.style.transform = 'translate(0px, 0px)';
  cropOverlay.classList.add('active');

  cropImage.onload = () => {
    cropImgNatural.w = cropImage.naturalWidth || 1;
    cropImgNatural.h = cropImage.naturalHeight || 1;

    requestAnimationFrame(() => {
      const imgRect = cropImage.getBoundingClientRect();
      const wrapRect = cropPreviewWrap.getBoundingClientRect();
      cropDisplay.w = Math.max(1, imgRect.width || cropImage.offsetWidth || wrapRect.width || 100);
      cropDisplay.h = Math.max(1, imgRect.height || cropImage.offsetHeight || wrapRect.height || 100);

      cropArea.w = Math.max(30, Math.round(cropDisplay.w * 0.8));
      cropArea.h = Math.max(30, Math.round(cropDisplay.h * 0.8));
      cropArea.x = Math.max(0, Math.round((cropDisplay.w - cropArea.w) / 2));
      cropArea.y = Math.max(0, Math.round((cropDisplay.h - cropArea.h) / 2));

      updateCropUI();
    });
  };

  cropImage.src = '';
  cropImage.src = cropOriginalSrc;
}

function updateCropUI() {
  const maxW = Math.max(1, cropDisplay.w);
  const maxH = Math.max(1, cropDisplay.h);

  cropMaskTop.style.left = '0px';
  cropMaskTop.style.top = '0px';
  cropMaskTop.style.width = maxW + 'px';
  cropMaskTop.style.height = Math.max(0, cropArea.y) + 'px';

  cropMaskRight.style.left = Math.min(maxW, cropArea.x + cropArea.w) + 'px';
  cropMaskRight.style.top = Math.max(0, cropArea.y) + 'px';
  cropMaskRight.style.width = Math.max(0, maxW - (cropArea.x + cropArea.w)) + 'px';
  cropMaskRight.style.height = Math.max(0, cropArea.h) + 'px';

  cropMaskBottom.style.left = '0px';
  cropMaskBottom.style.top = Math.min(maxH, cropArea.y + cropArea.h) + 'px';
  cropMaskBottom.style.width = maxW + 'px';
  cropMaskBottom.style.height = Math.max(0, maxH - (cropArea.y + cropArea.h)) + 'px';

  cropMaskLeft.style.left = '0px';
  cropMaskLeft.style.top = Math.max(0, cropArea.y) + 'px';
  cropMaskLeft.style.width = Math.max(0, cropArea.x) + 'px';
  cropMaskLeft.style.height = Math.max(0, cropArea.h) + 'px';

  cropImage.style.transform = `translate(${cropImgOffset.x}px, ${cropImgOffset.y}px)`;

  const handles = {
    cropHandleNw: { x: cropArea.x - 7, y: cropArea.y - 7 },
    cropHandleN:  { x: cropArea.x + cropArea.w / 2 - 7, y: cropArea.y - 7 },
    cropHandleNe: { x: cropArea.x + cropArea.w - 7, y: cropArea.y - 7 },
    cropHandleW:  { x: cropArea.x - 7, y: cropArea.y + cropArea.h / 2 - 7 },
    cropHandleE:  { x: cropArea.x + cropArea.w - 7, y: cropArea.y + cropArea.h / 2 - 7 },
    cropHandleSw: { x: cropArea.x - 7, y: cropArea.y + cropArea.h - 7 },
    cropHandleS:  { x: cropArea.x + cropArea.w / 2 - 7, y: cropArea.y + cropArea.h - 7 },
    cropHandleSe: { x: cropArea.x + cropArea.w - 7, y: cropArea.y + cropArea.h - 7 },
  };
  for (const [id, pos] of Object.entries(handles)) {
    const el = document.getElementById(id);
    if (el) { el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px'; }
  }
}

function cancelCrop() {
  cropOverlay.classList.remove('active');
  cropImage.style.transform = '';
  cropTargetItem = null; cropTargetMedia = null;
}

async function applyCrop() {
  if (!cropTargetMedia || !cropTargetItem) return;

  const dispW = Math.max(1, cropDisplay.w || cropImage.offsetWidth || 1);
  const dispH = Math.max(1, cropDisplay.h || cropImage.offsetHeight || 1);
  const natW = Math.max(1, cropImage.naturalWidth || cropImgNatural.w || 1);
  const natH = Math.max(1, cropImage.naturalHeight || cropImgNatural.h || 1);

  const scaleX = natW / dispW;
  const scaleY = natH / dispH;

  const rawSx = (cropArea.x - cropImgOffset.x) * scaleX;
  const rawSy = (cropArea.y - cropImgOffset.y) * scaleY;
  const rawSw = cropArea.w * scaleX;
  const rawSh = cropArea.h * scaleY;

  const sx = Math.max(0, Math.min(natW, rawSx));
  const sy = Math.max(0, Math.min(natH, rawSy));
  const ex = Math.max(sx + 1, Math.min(natW, rawSx + rawSw));
  const ey = Math.max(sy + 1, Math.min(natH, rawSy + rawSh));

  const outW = Math.max(1, Math.round(ex - sx));
  const outH = Math.max(1, Math.round(ey - sy));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(cropImage, sx, sy, ex - sx, ey - sy, 0, 0, outW, outH);

  const newSrc = canvas.toDataURL('image/png');
  cropTargetMedia.style.width = '';
  cropTargetMedia.style.height = '';
  cropTargetMedia.style.maxWidth = '';
  cropTargetMedia.style.maxHeight = '';
  cropTargetMedia.src = newSrc;
  itemIdToFile[cropTargetItem.dataset.id] = newSrc;

  cropOverlay.classList.remove('active');
  cropImage.style.transform = '';
  cropTargetItem = null; cropTargetMedia = null;
  updateSelectionUI();
  autoSave();
}

function setupCropDrag() {
  const wrap = cropPreviewWrap;

  const onDown = (e) => {
    if (!cropOverlay.classList.contains('active')) return;
    const target = e.target;
    const isHandle = target.classList.contains('crop-handle');
    const isImage = target === cropImage || target === wrap || target.classList.contains('crop-mask');

    if (!isHandle && !isImage) return;
    e.preventDefault();

    const evt = e.touches ? e.touches[0] : e;
    cropStart.x = evt.clientX; cropStart.y = evt.clientY;
    cropStartArea = { ...cropArea };
    cropStartOffset = { ...cropImgOffset };

    if (isHandle) {
      cropDragging = target.id.replace('cropHandle', '').toLowerCase();
    } else {
      cropDragging = 'move';
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
  };

  const onMove = (e) => {
    if (!cropDragging) return;
    e.preventDefault();
    const evt = e.touches ? e.touches[0] : e;
    const dx = evt.clientX - cropStart.x;
    const dy = evt.clientY - cropStart.y;

    if (cropDragging === 'move') {
      cropImgOffset.x = cropStartOffset.x + dx;
      cropImgOffset.y = cropStartOffset.y + dy;
    } else {
      const dir = cropDragging;
      let { x, y, w, h } = cropStartArea;
      const maxW = Math.max(30, cropDisplay.w);
      const maxH = Math.max(30, cropDisplay.h);

      if (dir.includes('e')) {
        w = Math.max(30, Math.min(maxW - x, cropStartArea.w + dx));
      }
      if (dir.includes('w')) {
        const maxLeft = x + cropStartArea.w - 30;
        const nextX = Math.max(0, Math.min(maxLeft, cropStartArea.x + dx));
        w = cropStartArea.w + (cropStartArea.x - nextX);
        x = nextX;
      }
      if (dir.includes('s')) {
        h = Math.max(30, Math.min(maxH - y, cropStartArea.h + dy));
      }
      if (dir.includes('n')) {
        const maxTop = y + cropStartArea.h - 30;
        const nextY = Math.max(0, Math.min(maxTop, cropStartArea.y + dy));
        h = cropStartArea.h + (cropStartArea.y - nextY);
        y = nextY;
      }

      cropArea = { x, y, w, h };
    }
    updateCropUI();
  };

  const onUp = () => {
    cropDragging = null;
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onUp);
  };

  wrap.addEventListener('mousedown', onDown);
  wrap.addEventListener('touchstart', onDown, { passive: false });
}
setupCropDrag();

function updateStageTransform() {
  const t = `translate(${stagePanX}px, ${stagePanY}px) scale(${stageScale})`;
  itemsLayer.style.transform = t;
  itemsLayer.style.transformOrigin = '0 0';
  bgImageLayer.style.transform = t;
  bgImageLayer.style.transformOrigin = '0 0';
}

/* ========== キャンバス ピンチズーム・パン ========== */
function initStageGesture() {
  let isPanning = false;
  let panStartX = 0, panStartY = 0;
  let panStageStartX = 0, panStageStartY = 0;

  function canPanInEditMode(e) {
    return isEditMode && (isSpacePanReady || e.button === 1);
  }

  altarStage.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      isPinching = true;
      isPanning = false;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dx = t0.clientX - t1.clientX;
      const dy = t0.clientY - t1.clientY;
      pinchState = {
        startDist: Math.hypot(dx, dy) || 1,
        startScale: stageScale,
        startPanX: stagePanX,
        startPanY: stagePanY,
        startCenterX: (t0.clientX + t1.clientX) / 2,
        startCenterY: (t0.clientY + t1.clientY) / 2
      };
    } else if (e.touches.length === 1 && !isEditMode) {
      isPanning = true;
      panStartX = e.touches[0].clientX;
      panStartY = e.touches[0].clientY;
      panStageStartX = stagePanX;
      panStageStartY = stagePanY;
    }
  }, { passive: false });

  altarStage.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchState) {
      e.preventDefault();
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dx = t0.clientX - t1.clientX;
      const dy = t0.clientY - t1.clientY;
      const dist = Math.hypot(dx, dy) || 1;
      const centerX = (t0.clientX + t1.clientX) / 2;
      const centerY = (t0.clientY + t1.clientY) / 2;

      const newScale = Math.min(Math.max(0.5, pinchState.startScale * (dist / pinchState.startDist)), 5);
      const rect = altarStage.getBoundingClientRect();
      const originX = pinchState.startCenterX - rect.left;
      const originY = pinchState.startCenterY - rect.top;

      const scaleRatio = newScale / pinchState.startScale;
      stageScale = newScale;
      stagePanX = originX - (originX - pinchState.startPanX) * scaleRatio + (centerX - pinchState.startCenterX);
      stagePanY = originY - (originY - pinchState.startPanY) * scaleRatio + (centerY - pinchState.startCenterY);
      updateStageTransform();
    } else if (e.touches.length === 1 && isPanning && !isEditMode) {
      e.preventDefault();
      const dx = e.touches[0].clientX - panStartX;
      const dy = e.touches[0].clientY - panStartY;
      stagePanX = panStageStartX + dx;
      stagePanY = panStageStartY + dy;
      updateStageTransform();
    }
  }, { passive: false });

  const onTouchEnd = (e) => {
    if (isPinching && e.touches.length < 2) {
      isPinching = false;
      pinchState = null;
    }
    if (e.touches.length === 0) {
      isPanning = false;
    }
  };
  altarStage.addEventListener('touchend', onTouchEnd);
  altarStage.addEventListener('touchcancel', onTouchEnd);

  altarStage.addEventListener('mousedown', (e) => {
    if (e.target.closest('.float-panel, .modal-overlay, .bottom-sheet, .fullscreen-toggle, .mode-toggle, .crop-overlay')) return;

    const shouldPan = (!isEditMode && e.button === 0) || canPanInEditMode(e);
    if (shouldPan) {
      isPanning = true;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panStageStartX = stagePanX;
      panStageStartY = stagePanY;
      document.body.classList.add('pan-dragging');
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('mousemove', (e) => {
    if (!isPanning) return;
    const dx = e.clientX - panStartX;
    const dy = e.clientY - panStartY;
    stagePanX = panStageStartX + dx;
    stagePanY = panStageStartY + dy;
    updateStageTransform();
  });

  document.addEventListener('mouseup', () => {
    if (isPanning) {
      isPanning = false;
      document.body.classList.remove('pan-dragging');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && isEditMode && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      isSpacePanReady = true;
      document.body.classList.add('pan-ready');
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      isSpacePanReady = false;
      document.body.classList.remove('pan-ready', 'pan-dragging');
    }
  });

  altarStage.addEventListener('wheel', (e) => {
    if (e.target.closest('.float-panel, .modal-overlay, .bottom-sheet, .sidebar, .crop-overlay')) return;

    const shouldZoom = (!isEditMode) || e.ctrlKey || e.metaKey;
    if (shouldZoom) {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      const prevScale = stageScale;
      const nextScale = Math.min(Math.max(0.5, prevScale * factor), 5);
      const rect = altarStage.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const ratio = nextScale / prevScale;
      stageScale = nextScale;
      stagePanX = cx - (cx - stagePanX) * ratio;
      stagePanY = cy - (cy - stagePanY) * ratio;
      updateStageTransform();
    }
  }, { passive: false });
}

/* ========== 初期化 ========== */
function initStorage() {
  try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) slots = JSON.parse(saved); }
  catch (e) { slots = []; }
  if (!slots || slots.length === 0) slots = [createSlot('collecta-01')];
  const savedCurrent = localStorage.getItem(STORAGE_CURRENT);
  currentSlotId = savedCurrent && slots.find(s => s.id === savedCurrent) ? savedCurrent : slots[0].id;
  renderSlotList();
  loadSlot(currentSlotId);
}

function createSlot(name) {
  return {
    id: 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    name: name || '無名のファイル',
    data: {
      version: 10,
      bgImage: '', bgImageEnabled: false,
      gradSettings: { color1: '#f5f5fa', color2: '#e8e8f0', color3: '#d4d4e0', angle: 135, midPos: 50 },
      items: []
    }
  };
}

function saveSlots() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(slots)); localStorage.setItem(STORAGE_CURRENT, currentSlotId); }
  catch (e) { console.warn('localStorage save failed:', e); }
}

function getCurrentSlot() { return slots.find(s => s.id === currentSlotId); }

function saveCurrentSlot() {
  const slot = getCurrentSlot(); if (!slot) return;
  const items = [];
  for (const item of itemsLayer.querySelectorAll('.altar-item')) {
    const media = item.querySelector('img, video');
    const isVideo = media.tagName === 'VIDEO';
    const wrap = item.querySelector('.media-wrap');
    const frameMatch = item.className.match(/frame-(\w+)/);
    items.push({
      id: item.dataset.id, type: isVideo ? 'video' : 'image',
      src: itemIdToFile[item.dataset.id] || '',
      x: item.style.left, y: item.style.top,
      width: media.style.width || media.offsetWidth + 'px',
      height: media.style.height || media.offsetHeight + 'px',
      zIndex: parseInt(item.style.zIndex) || 1,
      frame: frameMatch ? frameMatch[1] : 'none',
      frameColor: wrap ? wrap.style.borderColor || '' : '',
      frameWidth: wrap ? parseInt(wrap.style.borderWidth) || 0 : 0,
      muted: isVideo ? media.muted : true,
      shadowColor: item.dataset.shadowColor || '',
      shadowSize: item.dataset.shadowSize || '0'
    });
  }
  slot.data = {
    version: 10,
    bgImage: bgImageBase64, bgImageEnabled: bgImageLayer.classList.contains('active'),
    gradSettings: { ...gradSettings }, items
  };
  saveSlots();
}

function renderSlotList() {
  const list = document.getElementById('slotList'); if (!list) return;
  list.innerHTML = '';
  slots.forEach(slot => {
    const div = document.createElement('div');
    div.className = 'slot-item' + (slot.id === currentSlotId ? ' active' : '');
    div.innerHTML = `
      <span class="slot-name">${escapeHtml(slot.name)}</span>
      <button class="slot-btn" data-action="rename" title="名前変更">✏️</button>
      <button class="slot-btn" data-action="duplicate" title="複製">📑</button>
      <button class="slot-btn" data-action="delete" title="削除">🗑️</button>`;
    div.querySelector('.slot-name').addEventListener('click', () => {
      if (slot.id !== currentSlotId) {
        saveCurrentSlot(); currentSlotId = slot.id;
        renderSlotList(); loadSlot(slot.id);
      }
    });
    div.querySelectorAll('.slot-btn').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); handleSlotAction(btn.dataset.action, slot.id); });
    });
    list.appendChild(div);
  });
}

function handleSlotAction(action, slotId) {
  const slot = slots.find(s => s.id === slotId); if (!slot) return;
  switch (action) {
    case 'rename':
      const newName = prompt('ファイルの名前を入力してください:', slot.name);
      if (newName && newName.trim()) { slot.name = newName.trim(); saveSlots(); renderSlotList(); }
      break;
    case 'duplicate':
      const copy = JSON.parse(JSON.stringify(slot));
      copy.id = 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      copy.name = slot.name + ' のコピー'; slots.push(copy); saveSlots(); renderSlotList();
      break;
    case 'delete':
      if (slots.length <= 1) { alert('最後のファイルは削除できません'); return; }
      if (confirm(`「${slot.name}」を削除しますか？`)) {
        slots = slots.filter(s => s.id !== slotId);
        if (currentSlotId === slotId) { currentSlotId = slots[0].id; loadSlot(currentSlotId); }
        saveSlots(); renderSlotList();
      }
      break;
  }
}

document.getElementById('addSlotBtn').addEventListener('click', () => {
  const name = document.getElementById('newSlotName').value.trim();
  if (!name) { alert('ファイルの名前を入力してください'); return; }
  saveCurrentSlot();
  const newSlot = createSlot(name); slots.push(newSlot); currentSlotId = newSlot.id;
  document.getElementById('newSlotName').value = ''; saveSlots(); renderSlotList(); loadSlot(newSlot.id);
});

/* ========== スロット読み込み ========== */
async function loadSlot(slotId, onItemProgress = null) {
  const slot = slots.find(s => s.id === slotId); if (!slot) return;
  const data = slot.data || {};
  itemsLayer.innerHTML = '';
  itemIdToFile = {}; selectedIds.clear(); updateSelectionUI();

  const items = Array.isArray(data.items) ? data.items : [];
  for (const item of items) {
    if (item && item.id && item.src) itemIdToFile[item.id] = item.src;
  }

  gradSettings = data.gradSettings || { color1: '#f5f5fa', color2: '#e8e8f0', color3: '#d4d4e0', angle: 135, midPos: 50 };
  updateModernGradient(); updateGradModalInputs();

  bgImageBase64 = data.bgImage || '';
  if (bgImageBase64) {
    bgImageLayer.style.backgroundImage = `url(${bgImageBase64})`;
    bgImageLayer.classList.toggle('active', data.bgImageEnabled !== false);
    document.getElementById('bgImageToggle').checked = data.bgImageEnabled !== false;
  } else {
    bgImageLayer.style.backgroundImage = '';
    bgImageLayer.classList.remove('active');
    document.getElementById('bgImageToggle').checked = false;
  }

  const maxZ = Math.max(0, ...items.map(i => i.zIndex || 0));
  zIndexCounter = maxZ + 1;

  for (let i = 0; i < items.length; i++) {
    await restoreItem(items[i]);
    if (onItemProgress) {
      onItemProgress(i + 1, items.length);
    }
    if (i % 15 === 14) {
      await new Promise(r => requestAnimationFrame(r));
    }
  }
}

async function restoreItem(itemData) {
  if (itemData.src) itemIdToFile[itemData.id] = itemData.src;
  const item = document.createElement('div');
  item.className = 'altar-item frame-' + (itemData.frame || 'none');
  item.dataset.id = itemData.id;
  item.style.left = itemData.x; item.style.top = itemData.y;
  item.style.zIndex = itemData.zIndex;
  if (itemData.shadowColor) item.dataset.shadowColor = itemData.shadowColor;
  if (itemData.shadowSize !== undefined) item.dataset.shadowSize = itemData.shadowSize;

  const wrap = document.createElement('div'); wrap.className = 'media-wrap';
  if (itemData.frameColor) wrap.style.borderColor = itemData.frameColor;
  if (itemData.frameWidth !== undefined && itemData.frameWidth > 0) wrap.style.borderWidth = itemData.frameWidth + 'px';
  let media;
  if (itemData.type === 'video') {
    media = document.createElement('video'); media.autoplay = true;
    media.muted = itemData.muted !== false; media.loop = true; media.playsInline = true;
    media.dataset.muted = media.muted ? 'true' : 'false';
  } else { media = document.createElement('img'); }
  if (itemData.src) media.src = itemData.src;
  media.draggable = false;
  if (itemData.width) { media.style.maxWidth = 'none'; media.style.maxHeight = 'none'; media.style.width = itemData.width; media.style.height = itemData.height; }
  if (itemData.frameColor) item.dataset.frameColor = itemData.frameColor;
  if (itemData.frameWidth) item.dataset.frameWidth = itemData.frameWidth;
  applyItemFrameStyle(item);
  if (itemData.shadowColor && itemData.shadowSize) {
    const r = parseInt(itemData.shadowColor.slice(1,3), 16);
    const g = parseInt(itemData.shadowColor.slice(3,5), 16);
    const b = parseInt(itemData.shadowColor.slice(5,7), 16);
    const shadowRGBA = `rgba(${r}, ${g}, ${b}, 0.4)`;
    media.style.filter = `drop-shadow(${itemData.shadowSize}px ${itemData.shadowSize}px ${itemData.shadowSize * 1.5}px ${shadowRGBA})`;
  }

  wrap.appendChild(media); item.appendChild(wrap);

  ['nw','ne','sw','se'].forEach(dir => {
    const h = document.createElement('div'); h.className = 'resize-handle ' + dir;
    item.appendChild(h); setupResize(h, item, media, dir);
  });
  itemsLayer.appendChild(item); setupDrag(item);
}

function escapeHtml(text) { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }

/* ========== 選択管理 ========== */
function selectItem(id, toggle = false) {
  if (!isEditMode) return;
  if (!toggle) {
    selectedIds.forEach(sid => {
      const el = document.querySelector(`.altar-item[data-id="${sid}"]`);
      if (el) { el.classList.remove('selected', 'multi-selected'); }
    });
    selectedIds.clear();
  }
  if (id) {
    if (toggle && selectedIds.has(id)) {
      selectedIds.delete(id);
      const el = document.querySelector(`.altar-item[data-id="${id}"]`);
      if (el) el.classList.remove('selected', 'multi-selected');
    } else {
      selectedIds.add(id);
      const el = document.querySelector(`.altar-item[data-id="${id}"]`);
      if (el) {
        if (selectedIds.size === 1) el.classList.add('selected');
        else el.classList.add('multi-selected');
      }
    }
  }
  updateSelectionUI();
}

function updateSelectionUI() {
  const count = selectedIds.size;
  selCount.textContent = count;
  selectionSection.classList.toggle('active', count > 0);

  const muteBtn = document.getElementById('floatMuteBtn');
  if (count >= 1) {
    const id = Array.from(selectedIds)[0];
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (item) {
      const media = item.querySelector('img, video');
      const isVideo = media.tagName === 'VIDEO';
      muteBtn.classList.toggle('hidden', !isVideo);
      if (isVideo) {
        muteBtn.textContent = media.muted ? '🔇' : '🔊';
      }

      document.getElementById('selWidth').value = parseInt(media.style.width || media.offsetWidth) || '';
      document.getElementById('selHeight').value = parseInt(media.style.height || media.offsetHeight) || '';
      const frameMatch = item.className.match(/frame-(\w+)/);
      const currentItemFrame = frameMatch ? frameMatch[1] : 'none';
      document.querySelectorAll('#selFrameList .frame-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.frame === currentItemFrame);
      });
      if (item.dataset.frameColor) {
        document.getElementById('selFrameColor').value = item.dataset.frameColor;
      }
      if (item.dataset.frameWidth) {
        document.getElementById('selFrameWidth').value = item.dataset.frameWidth;
        document.getElementById('selFrameWidthVal').textContent = item.dataset.frameWidth + 'px';
      } else {
        document.getElementById('selFrameWidth').value = 2;
        document.getElementById('selFrameWidthVal').textContent = '2px';
      }
      if (item.dataset.shadowColor) {
        document.getElementById('selShadowColor').value = item.dataset.shadowColor;
      }
      if (item.dataset.shadowSize !== undefined) {
        document.getElementById('selShadowSize').value = item.dataset.shadowSize;
        document.getElementById('selShadowSizeVal').textContent = item.dataset.shadowSize + 'px';
      } else {
        document.getElementById('selShadowSize').value = 0;
        document.getElementById('selShadowSizeVal').textContent = '0px';
      }
    }
  } else {
    document.getElementById('selWidth').value = '';
    document.getElementById('selHeight').value = '';
    muteBtn.classList.add('hidden');
  }
}

altarStage.addEventListener('click', (e) => {
  if (e.target === altarStage || e.target === itemsLayer || e.target.id === 'bgImageLayer') {
    selectedIds.clear();
    document.querySelectorAll('.altar-item.selected, .altar-item.multi-selected').forEach(el => {
      el.classList.remove('selected', 'multi-selected');
    });
    updateSelectionUI();
  }
});

/* ========== フローティングパネル ツールバー ========== */
document.querySelectorAll('.float-tb-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const action = btn.dataset.action;
    if (action === 'deselect') {
      selectedIds.clear();
      document.querySelectorAll('.altar-item.selected, .altar-item.multi-selected').forEach(el => {
        el.classList.remove('selected', 'multi-selected');
      });
      updateSelectionUI();
      return;
    }
    if (action === 'delete') {
      selectedIds.forEach(id => {
        const item = document.querySelector(`.altar-item[data-id="${id}"]`);
        if (item) { item.remove(); delete itemIdToFile[id]; }
      });
      selectedIds.clear(); updateSelectionUI(); autoSave();
      return;
    }
    selectedIds.forEach(id => {
      const item = document.querySelector(`.altar-item[data-id="${id}"]`); if (!item) return;
      const media = item.querySelector('img, video');
      switch (action) {
        case 'front': item.style.zIndex = zIndexCounter++; break;
        case 'back': item.style.zIndex = 1; break;
        case 'mute':
          if (media.tagName === 'VIDEO') {
            media.muted = !media.muted; media.dataset.muted = media.muted ? 'true' : 'false';
            if (!media.muted) media.play().catch(() => {});
          }
          break;
      }
    });
    if (action === 'mute') updateSelectionUI();
    autoSave();
  });
});

/* ========== 配置 ========== */
document.querySelectorAll('.align-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const align = btn.dataset.align;
    if (selectedIds.size < 1) return;
    const items = Array.from(selectedIds).map(id => document.querySelector(`.altar-item[data-id="${id}"]`)).filter(Boolean);
    if (items.length === 0) return;

    switch (align) {
      case 'left': {
        const minLeft = Math.min(...items.map(item => item.offsetLeft));
        items.forEach(item => { item.style.left = minLeft + 'px'; });
        break;
      }
      case 'centerH': {
        const centers = items.map(item => item.offsetLeft + item.offsetWidth / 2);
        const avgCenter = centers.reduce((a, b) => a + b, 0) / centers.length;
        items.forEach(item => { item.style.left = (avgCenter - item.offsetWidth / 2) + 'px'; });
        break;
      }
      case 'right': {
        const maxRight = Math.max(...items.map(item => item.offsetLeft + item.offsetWidth));
        items.forEach(item => { item.style.left = (maxRight - item.offsetWidth) + 'px'; });
        break;
      }
      case 'top': {
        const minTop = Math.min(...items.map(item => item.offsetTop));
        items.forEach(item => { item.style.top = minTop + 'px'; });
        break;
      }
      case 'centerV': {
        const centers = items.map(item => item.offsetTop + item.offsetHeight / 2);
        const avgCenter = centers.reduce((a, b) => a + b, 0) / centers.length;
        items.forEach(item => { item.style.top = (avgCenter - item.offsetHeight / 2) + 'px'; });
        break;
      }
      case 'bottom': {
        const maxBottom = Math.max(...items.map(item => item.offsetTop + item.offsetHeight));
        items.forEach(item => { item.style.top = (maxBottom - item.offsetHeight) + 'px'; });
        break;
      }
      case 'distributeH': {
        if (items.length < 3) break;
        const sorted = [...items].sort((a, b) => a.offsetLeft - b.offsetLeft);
        const first = sorted[0].offsetLeft;
        const last = sorted[sorted.length - 1].offsetLeft;
        const step = (last - first) / (sorted.length - 1);
        sorted.forEach((item, i) => { item.style.left = (first + step * i) + 'px'; });
        break;
      }
      case 'distributeV': {
        if (items.length < 3) break;
        const sorted = [...items].sort((a, b) => a.offsetTop - b.offsetTop);
        const first = sorted[0].offsetTop;
        const last = sorted[sorted.length - 1].offsetTop;
        const step = (last - first) / (sorted.length - 1);
        sorted.forEach((item, i) => { item.style.top = (first + step * i) + 'px'; });
        break;
      }
    }
    autoSave();
  });
});

/* ========== フレーム ========== */
function applyFrameToSelection(frameName) {
  selectedIds.forEach(id => {
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (!item) return;
    item.className = item.className.replace(/frame-\w+/, 'frame-' + frameName);
    item.dataset.frame = frameName;
    applyItemFrameStyle(item);
  });
  autoSave();
}

document.querySelectorAll('#selFrameList .frame-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#selFrameList .frame-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyFrameToSelection(btn.dataset.frame);
  });
});

document.getElementById('selFrameColor').addEventListener('input', () => {
  selectedIds.forEach(id => {
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (!item) return;
    item.dataset.frameColor = document.getElementById('selFrameColor').value;
    applyItemFrameStyle(item);
  });
  autoSave();
});

document.getElementById('selFrameWidth').addEventListener('input', () => {
  document.getElementById('selFrameWidthVal').textContent = document.getElementById('selFrameWidth').value + 'px';
  selectedIds.forEach(id => {
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (!item) return;
    item.dataset.frameWidth = document.getElementById('selFrameWidth').value;
    applyItemFrameStyle(item);
  });
  autoSave();
});

/* ========== サイズ ========== */
function applySizeToSelection() {
  const w = parseInt(document.getElementById('selWidth').value);
  const h = parseInt(document.getElementById('selHeight').value);
  selectedIds.forEach(id => {
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (!item) return;
    const media = item.querySelector('img, video');
    const ratio = media.naturalWidth ? media.naturalWidth / media.naturalHeight : (media.videoWidth ? media.videoWidth / media.videoHeight : 1);
    if (!isNaN(w) && w > 0) {
      media.style.maxWidth = 'none'; media.style.maxHeight = 'none';
      media.style.width = w + 'px';
      if (isNaN(h) || h <= 0) media.style.height = (w / ratio) + 'px';
    }
    if (!isNaN(h) && h > 0) {
      media.style.maxWidth = 'none'; media.style.maxHeight = 'none';
      media.style.height = h + 'px';
      if (isNaN(w) || w <= 0) media.style.width = (h * ratio) + 'px';
    }
  });
  autoSave();
}
document.getElementById('selWidth').addEventListener('change', applySizeToSelection);
document.getElementById('selHeight').addEventListener('change', applySizeToSelection);

/* ========== 背景画像 ========== */
document.getElementById('bgImageUpload').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  bgImageBase64 = await fileToBase64(file);
  bgImageLayer.style.backgroundImage = `url(${bgImageBase64})`;
  bgImageLayer.classList.add('active');
  document.getElementById('bgImageToggle').checked = true;
  autoSave(); e.target.value = '';
});
document.getElementById('bgImageToggle').addEventListener('change', (e) => {
  if (bgImageBase64) { bgImageLayer.classList.toggle('active', e.target.checked); autoSave(); }
  else e.target.checked = false;
});
document.getElementById('clearBgBtn').addEventListener('click', () => {
  bgImageBase64 = ''; bgImageLayer.style.backgroundImage = ''; bgImageLayer.classList.remove('active');
  document.getElementById('bgImageToggle').checked = false; autoSave();
});

/* ========== アイテム追加 ========== */
async function handleImageUpload(e) {
  const files = Array.from(e.target.files);
  for (const file of files) {
    const base64 = await fileToBase64(file);
    const id = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    itemIdToFile[id] = base64;
    const item = document.createElement('div');
    item.className = 'altar-item frame-none';
    item.dataset.id = id;
    item.dataset.frame = 'none';
    item.style.left = (15 + Math.random() * 50) + '%';
    item.style.top = (15 + Math.random() * 50) + '%';
    item.style.zIndex = zIndexCounter++;
    const wrap = document.createElement('div'); wrap.className = 'media-wrap';
    const isVideo = file.type.startsWith('video');
    let media;
    if (isVideo) {
      media = document.createElement('video'); media.src = base64; media.autoplay = true;
      media.muted = true; media.loop = true; media.playsInline = true; media.dataset.muted = 'true';
    } else { media = document.createElement('img'); media.src = base64; }
    media.draggable = false;
    wrap.appendChild(media); item.appendChild(wrap);

    ['nw','ne','sw','se'].forEach(dir => {
      const h = document.createElement('div'); h.className = 'resize-handle ' + dir;
      item.appendChild(h); setupResize(h, item, media, dir);
    });
    itemsLayer.appendChild(item); setupDrag(item);
  }
  autoSave(); e.target.value = '';
}
document.getElementById('imageUpload').addEventListener('change', handleImageUpload);

/* ========== ドラッグ ========== */
function setupDrag(el) {
  let startX, startY, initLeft, initTop; let isDragging = false;
  const onDown = (e) => {
    if (!isEditMode || isSpacePanReady) return;
    if (isPinching) return;
    if (e.touches && e.touches.length >= 2) return;
    if (e.target.closest('.item-toolbar')) return;
    if (e.target.classList.contains('resize-handle')) return;

    const isShift = e.shiftKey;
    if (!isShift && !selectedIds.has(el.dataset.id)) {
      selectItem(el.dataset.id, false);
    } else if (isShift) {
      selectItem(el.dataset.id, true);
    }

    const evt = e.touches ? e.touches[0] : e;
    startX = evt.clientX; startY = evt.clientY;
    initLeft = el.offsetLeft; initTop = el.offsetTop;
    isDragging = true; el.style.cursor = 'grabbing';

    const onMove = (ev) => {
      if (!isDragging || isPinching) return;
      if (ev.touches && ev.touches.length >= 2) {
        isDragging = false;
        return;
      }
      ev.preventDefault();
      const evtt = ev.touches ? ev.touches[0] : ev;
      const dx = (evtt.clientX - startX) / stageScale;
      const dy = (evtt.clientY - startY) / stageScale;
      if (selectedIds.size > 1 && selectedIds.has(el.dataset.id)) {
        selectedIds.forEach(sid => {
          const sItem = document.querySelector(`.altar-item[data-id="${sid}"]`);
          if (sItem && sItem !== el) {
            sItem.style.left = (parseFloat(sItem.dataset.dragStartLeft || sItem.offsetLeft) + dx) + 'px';
            sItem.style.top = (parseFloat(sItem.dataset.dragStartTop || sItem.offsetTop) + dy) + 'px';
          }
        });
      }
      el.style.left = (initLeft + dx) + 'px';
      el.style.top = (initTop + dy) + 'px';
    };
    const onUp = () => {
      isDragging = false;
      document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove); document.removeEventListener('touchend', onUp);
      el.style.cursor = 'grab';
      selectedIds.forEach(sid => {
        const sItem = document.querySelector(`.altar-item[data-id="${sid}"]`);
        if (sItem) { delete sItem.dataset.dragStartLeft; delete sItem.dataset.dragStartTop; }
      });
      autoSave();
    };
    selectedIds.forEach(sid => {
      const sItem = document.querySelector(`.altar-item[data-id="${sid}"]`);
      if (sItem) { sItem.dataset.dragStartLeft = sItem.offsetLeft; sItem.dataset.dragStartTop = sItem.offsetTop; }
    });
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false }); document.addEventListener('touchend', onUp);
  };
  el.addEventListener('mousedown', onDown); el.addEventListener('touchstart', onDown, { passive: false });
}

/* ========== リサイズ ========== */
function setupResize(handle, item, media, dir) {
  let startX, startY, startW, startH, startL, startT, ratio;
  const onDown = (e) => {
    if (!isEditMode) return;
    if (isPinching) return;
    e.preventDefault(); e.stopPropagation();
    const evt = e.touches ? e.touches[0] : e;
    startX = evt.clientX; startY = evt.clientY;
    startW = media.offsetWidth; startH = media.offsetHeight;
    startL = item.offsetLeft; startT = item.offsetTop;
    ratio = startW / startH; selectItem(item.dataset.id, false);
    const onMove = (ev) => {
      if (isPinching) return;
      const evtt = ev.touches ? ev.touches[0] : ev;
      const dx = (evtt.clientX - startX) / stageScale;
      const dy = (evtt.clientY - startY) / stageScale;
      let newW = startW, newH = startH, newL = startL, newT = startT;
      if (dir.includes('e')) newW = Math.max(50, startW + dx);
      if (dir.includes('w')) { newW = Math.max(50, startW - dx); newL = startL + (startW - newW); }
      if (dir.includes('s')) newH = Math.max(50, startH + dy);
      if (dir.includes('n')) { newH = Math.max(50, startH - dy); newT = startT + (startH - newH); }
      newH = newW / ratio;
      if (dir.includes('n')) newT = startT + startH - newH;
      media.style.maxWidth = 'none'; media.style.maxHeight = 'none';
      media.style.width = newW + 'px'; media.style.height = newH + 'px';
      item.style.left = newL + 'px'; item.style.top = newT + 'px';
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove); document.removeEventListener('touchend', onUp);
      autoSave();
    };
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false }); document.addEventListener('touchend', onUp);
  };
  handle.addEventListener('mousedown', onDown); handle.addEventListener('touchstart', onDown, { passive: false });
}

/* ========== クリア ========== */
function clearAltar() {
  if (!confirm('このファイルの内容をすべて消去しますか？')) return;
  itemsLayer.innerHTML = ''; itemIdToFile = {};
  selectedIds.clear(); updateSelectionUI();
  autoSave();
}
document.getElementById('clearBtn').addEventListener('click', clearAltar);

/* ========== 自動保存 ========== */
let saveTimeout = null;
function autoSave() {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => saveCurrentSlot(), 500);
}

/* ========== JSON ========== */
const jsonLoadingOverlay = document.getElementById('jsonLoadingOverlay');
const jsonLoadingTitle = document.getElementById('jsonLoadingTitle');
const jsonLoadingSub = document.getElementById('jsonLoadingSub');
const jsonProgressFill = document.getElementById('jsonProgressFill');
const jsonProgressPercent = document.getElementById('jsonProgressPercent');

function setJsonLoading(visible, { title = 'JSONを読み込み中...', sub = '', percent = 0 } = {}) {
  if (!jsonLoadingOverlay) return;
  jsonLoadingOverlay.classList.toggle('active', visible);
  if (visible) {
    if (jsonLoadingTitle) jsonLoadingTitle.textContent = title;
    if (jsonLoadingSub) jsonLoadingSub.textContent = sub;
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (jsonProgressFill) jsonProgressFill.style.width = clamped + '%';
    if (jsonProgressPercent) jsonProgressPercent.textContent = clamped + '%';
  }
}

function readFileAsTextWithProgress(file, onProgress) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      file.text().then(resolve, reject);
      return;
    }
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0 && typeof onProgress === 'function') {
        onProgress((ev.loaded / ev.total) * 100);
      }
    };
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('ファイルの読み込みに失敗しました'));
    reader.readAsText(file);
  });
}

async function fileToBase64(file) {
  return new Promise((resolve) => { const reader = new FileReader(); reader.onloadend = () => resolve(reader.result); reader.readAsDataURL(file); });
}

async function buildFullSaveData() {
  const slot = getCurrentSlot(); if (!slot) return null;
  const items = [];
  for (const item of itemsLayer.querySelectorAll('.altar-item')) {
    const media = item.querySelector('img, video');
    const isVideo = media.tagName === 'VIDEO';
    const id = item.dataset.id;
    const wrap = item.querySelector('.media-wrap');
    const frameMatch = item.className.match(/frame-(\w+)/);
    items.push({
      id, type: isVideo ? 'video' : 'image',
      src: itemIdToFile[id] || '',
      x: item.style.left, y: item.style.top,
      width: media.style.width || media.offsetWidth + 'px',
      height: media.style.height || media.offsetHeight + 'px',
      zIndex: parseInt(item.style.zIndex) || 1,
      frame: frameMatch ? frameMatch[1] : 'none',
      frameColor: wrap ? wrap.style.borderColor || '' : '',
      frameWidth: wrap ? parseInt(wrap.style.borderWidth) || 0 : 0,
      muted: isVideo ? media.muted : true,
      shadowColor: item.dataset.shadowColor || '',
      shadowSize: item.dataset.shadowSize || '0'
    });
  }
  return {
    version: 10,
    exportDate: new Date().toISOString(),
    slotName: slot.name,
    bgImage: bgImageBase64,
    bgImageEnabled: bgImageLayer.classList.contains('active'),
    gradSettings: { ...gradSettings },
    items
  };
}

document.getElementById('saveJsonBtn').addEventListener('click', async () => {
  const data = await buildFullSaveData(); if (!data) return;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.download = (data.slotName || 'collecta') + '_' + new Date().toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/[/\s:]/g, '') + '.json';
  link.href = URL.createObjectURL(blob); link.click();
});

async function handleJsonLoad(e) {
  const input = e.target;
  const file = input && input.files && input.files[0];
  if (!file) return;

  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  setJsonLoading(true, {
    title: 'JSONを読み込み中...',
    sub: `${file.name} (${sizeMB} MB)`,
    percent: 2
  });

  try {
    let text = await readFileAsTextWithProgress(file, (pct) => {
      setJsonLoading(true, {
        title: 'JSONを読み込み中...',
        sub: `${file.name} (${sizeMB} MB)`,
        percent: pct * 0.55
      });
    });

    if (text.charCodeAt(0) === 0xFEFF) {
      text = text.slice(1);
    }

    setJsonLoading(true, {
      title: 'JSONを解析中...',
      sub: 'データを展開しています',
      percent: 60
    });
    await new Promise((r) => setTimeout(r, 0));

    const parsed = JSON.parse(text);
    const data = parsed && parsed.data && !parsed.items ? parsed.data : parsed;

    const slot = getCurrentSlot() || slots[0];
    if (!slot) throw new Error('保存先スロットが見つかりません');

    const items = Array.isArray(data.items) ? data.items : [];
    itemIdToFile = {};
    for (const item of items) {
      if (item && item.id && item.src) {
        itemIdToFile[item.id] = item.src;
      }
    }

    slot.data = {
      version: data.version || 10,
      bgImage: data.bgImage || '',
      bgImageEnabled: Boolean(data.bgImageEnabled),
      gradSettings: data.gradSettings || {
        color1: '#f5f5fa',
        color2: '#e8e8f0',
        color3: '#d4d4e0',
        angle: 135,
        midPos: 50
      },
      items
    };

    try {
      saveSlots();
    } catch (storageErr) {
      console.warn('localStorage保存上限のためメモリ上のみ反映:', storageErr);
    }

    await loadSlot(slot.id, (done, total) => {
      const ratio = total > 0 ? done / total : 1;
      setJsonLoading(true, {
        title: 'アイテムを配置中...',
        sub: `${done} / ${total} 件`,
        percent: 65 + ratio * 35
      });
    });

    setJsonLoading(true, {
      title: '読み込み完了',
      sub: `${items.length} 件を復元しました`,
      percent: 100
    });
    await new Promise((r) => setTimeout(r, 250));
  } catch (err) {
    console.error('JSON load failed:', err);
    alert('読み込みに失敗しました: ' + (err && err.message ? err.message : err));
  } finally {
    setJsonLoading(false);
    if (input) input.value = '';
  }
}
document.getElementById('loadJsonInput').addEventListener('change', handleJsonLoad);

/* ========== グラデーションモーダル ========== */
const gradModal = document.getElementById('gradModal');
function buildGradientCSS() {
  const { color1, color2, color3, angle, midPos } = gradSettings;
  return `linear-gradient(${angle}deg, ${color1} 0%, ${color2} ${midPos}%, ${color3} 100%)`;
}
function updateModernGradient() {
  document.documentElement.style.setProperty('--modern-gradient', buildGradientCSS());
}
function updateGradPreview() { document.getElementById('gradPreview').style.background = buildGradientCSS(); }
function updateGradModalInputs() {
  document.getElementById('gradColor1').value = gradSettings.color1;
  document.getElementById('gradHex1').value = gradSettings.color1;
  document.getElementById('gradColor2').value = gradSettings.color2;
  document.getElementById('gradHex2').value = gradSettings.color2;
  document.getElementById('gradColor3').value = gradSettings.color3;
  document.getElementById('gradHex3').value = gradSettings.color3;
  document.getElementById('gradAngle').value = gradSettings.angle;
  document.getElementById('gradAngleVal').textContent = gradSettings.angle + '°';
  document.getElementById('gradMidPos').value = gradSettings.midPos;
  document.getElementById('gradMidPosVal').textContent = gradSettings.midPos + '%';
  updateGradPreview();
}
document.getElementById('gradEditBtn').addEventListener('click', () => { updateGradModalInputs(); gradModal.classList.add('active'); });
['1','2','3'].forEach(i => {
  const picker = document.getElementById('gradColor' + i);
  const hex = document.getElementById('gradHex' + i);
  picker.addEventListener('input', () => { gradSettings['color' + i] = picker.value; hex.value = picker.value; updateGradPreview(); });
  hex.addEventListener('change', () => {
    let val = hex.value.trim(); if (!val.startsWith('#')) val = '#' + val;
    if (/^#[0-9A-F]{6}$/i.test(val)) { gradSettings['color' + i] = val; picker.value = val; updateGradPreview(); }
    else hex.value = gradSettings['color' + i]; });
});
document.getElementById('gradAngle').addEventListener('input', (e) => { gradSettings.angle = parseInt(e.target.value); document.getElementById('gradAngleVal').textContent = gradSettings.angle + '°'; updateGradPreview(); });
document.getElementById('gradMidPos').addEventListener('input', (e) => { gradSettings.midPos = parseInt(e.target.value); document.getElementById('gradMidPosVal').textContent = gradSettings.midPos + '%'; updateGradPreview(); });
document.getElementById('gradApply').addEventListener('click', () => { updateModernGradient(); gradModal.classList.remove('active'); autoSave(); });
document.getElementById('gradCancel').addEventListener('click', () => { const slot = getCurrentSlot(); if (slot && slot.data.gradSettings) { gradSettings = { ...slot.data.gradSettings }; updateModernGradient(); } gradModal.classList.remove('active'); });
gradModal.addEventListener('click', (e) => { if (e.target === gradModal) gradModal.classList.remove('active'); });

/* ========== フローティングウィンドウのドラッグ ========== */
(function setupFloatDrag() {
  const panel = document.getElementById('selectionSection');
  const header = document.getElementById('floatHeader');
  if (!panel || !header) return;
  let isDragging = false, startX, startY, initLeft, initTop;
  header.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX; startY = e.clientY;
    const rect = panel.getBoundingClientRect();
    initLeft = rect.left; initTop = rect.top;
    header.style.cursor = 'grabbing';
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    panel.style.left = (initLeft + e.clientX - startX) + 'px';
    panel.style.top = (initTop + e.clientY - startY) + 'px';
    panel.style.right = 'auto';
  });
  document.addEventListener('mouseup', () => { isDragging = false; header.style.cursor = 'grab'; });
})();

/* ========== 個別フレーム設定 ========== */
function applyItemFrameStyle(item) {
  const frame = item.dataset.frame || 'none';
  const color = item.dataset.frameColor || '#ff6b9d';
  const width = item.dataset.frameWidth || '2';
  const wrap = item.querySelector('.media-wrap');
  if (!wrap) return;
  if (frame === 'none' || frame === 'transparent') {
    wrap.style.borderColor = 'transparent';
    wrap.style.borderWidth = '0px';
    wrap.style.borderStyle = 'none';
  } else {
    wrap.style.borderColor = color;
    wrap.style.borderWidth = width + 'px';
    wrap.style.borderStyle = 'solid';
  }
}

/* ========== 影の個別設定 ========== */
function applyShadowToSelection() {
  const color = document.getElementById('selShadowColor').value;
  const size = document.getElementById('selShadowSize').value;
  const r = parseInt(color.slice(1,3), 16), g = parseInt(color.slice(3,5), 16), b = parseInt(color.slice(5,7), 16);
  const shadowRGBA = `rgba(${r}, ${g}, ${b}, 0.4)`;

  selectedIds.forEach(id => {
    const item = document.querySelector(`.altar-item[data-id="${id}"]`);
    if (!item) return;
    const media = item.querySelector('img, video');
    if (media) {
      media.style.filter = `drop-shadow(${size}px ${size}px ${size * 1.5}px ${shadowRGBA})`;
    }
    item.dataset.shadowColor = color;
    item.dataset.shadowSize = size;
  });
  autoSave();
}

document.getElementById('selShadowColor').addEventListener('input', () => {
  applyShadowToSelection();
});

document.getElementById('selShadowSize').addEventListener('input', () => {
  document.getElementById('selShadowSizeVal').textContent = document.getElementById('selShadowSize').value + 'px';
  applyShadowToSelection();
});

/* ========== フローティングウィンドウ 閉じる ========== */
document.getElementById('floatClose').addEventListener('click', () => {
  document.getElementById('selectionSection').classList.remove('active');
});

/* ========== 編集/鑑賞モード切替 ========== */
function setEditMode(editMode) {
  isEditMode = editMode;
  isSpacePanReady = false;
  document.body.classList.remove('pan-ready', 'pan-dragging');
  const btn = document.getElementById('modeToggleBtn');
  if (isEditMode) {
    document.body.classList.remove('view-mode');
    btn.textContent = '//';
    btn.title = '鑑賞モードに切替';
  } else {
    document.body.classList.add('view-mode');
    btn.textContent = '〇';
    btn.title = '編集モードに切替';
    selectedIds.clear();
    document.querySelectorAll('.altar-item.selected, .altar-item.multi-selected').forEach(el => {
      el.classList.remove('selected', 'multi-selected');
    });
    updateSelectionUI();
  }
}

document.getElementById('modeToggleBtn').addEventListener('click', () => {
  setEditMode(!isEditMode);
});

/* ========== 初期化実行 ========== */
initStageGesture();
initStorage();
setEditMode(false);
updateStageTransform();
