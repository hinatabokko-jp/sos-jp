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
      // 編集モード・閲覧モード問わず2本指はキャンバス操作を優先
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
      // 閲覧モード: 1本指ドラッグ（スワイプ）で移動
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

      // ピンチ中心を軸に拡大縮小しつつ、2本指の移動分をパンに加算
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

  // PC用: 閲覧モードは左ドラッグ、編集モードは Space+ドラッグ または 中クリックドラッグでパン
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

  // Spaceキーで編集モード中のパン待機状態にする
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

  // PC用: Ctrl/Cmd + ホイールでズーム（編集・閲覧どちらでも有効）
  altarStage.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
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
