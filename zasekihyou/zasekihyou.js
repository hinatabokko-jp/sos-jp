:root {
  --bg-stage: #12151c;
  --bg-panel: rgba(27, 32, 43, 0.94);
  --bg-card: #242b3a;
  --border: rgba(255, 255, 255, 0.14);
  --text: #eef2f7;
  --muted: #9aa5b8;
  --accent: #3b82f6;
  --accent-bright: #60a5fa;
  --accent-2: #e1306c;
  --danger: #ff6b81;
  --pink: #f4a7c0;
  --sky: #9ad0ff;
}

* {
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
}

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg-stage);
  color: var(--text);
  font-family: "Zen Maru Gothic", "Hiragino Kaku Gothic ProN", "Meiryo", sans-serif;
  user-select: none;
}

.app {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
}

.topbar {
  height: 42px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(20, 24, 33, 0.96);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
  font-size: 0.82rem;
  flex-shrink: 0;
  z-index: 20;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mode-badge {
  padding: 2px 10px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.74rem;
  background: rgba(59, 130, 246, 0.2);
  color: #bfdbfe;
  border: 1px solid rgba(96, 165, 250, 0.55);
}

.selection-count {
  padding: 2px 9px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.72rem;
  background: linear-gradient(135deg, rgba(131, 58, 180, 0.35), rgba(253, 29, 29, 0.35));
  border: 1px solid rgba(255, 255, 255, 0.25);
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.display-toggle {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--border);
  gap: 2px;
}

.toggle-btn {
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease;
}

.toggle-btn.active {
  background: linear-gradient(135deg, #833ab4, #e1306c, #f77737);
  color: #ffffff;
}

.mini-btn {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.mini-btn:hover {
  border-color: var(--accent-bright);
  background: rgba(255, 255, 255, 0.11);
}

/* ワークスペース：スマホは1カラム、PC(>=900px)は2カラム */
.workspace {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chart-column {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.inspector-column {
  display: none;
}

@media (min-width: 900px) {
  .workspace {
    flex-direction: row;
  }

  .chart-column {
    flex: 1 1 auto;
  }

  .inspector-column {
    display: flex;
    flex-direction: column;
    width: 340px;
    flex-shrink: 0;
    background: var(--bg-panel);
    backdrop-filter: blur(14px);
    border-left: 1px solid var(--border);
    overflow-y: auto;
  }
}

.inspector-header {
  padding: 14px 16px 10px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.inspector-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
}

.inspector-hint {
  font-size: 0.74rem;
  color: var(--muted);
}

.inspector-body {
  padding: 14px 16px 18px;
}

.inspector-empty {
  color: var(--muted);
  font-size: 0.84rem;
  line-height: 1.6;
  padding: 16px;
  border-radius: 14px;
  border: 1px dashed var(--border);
  background: rgba(255, 255, 255, 0.02);
}

/* スマホ：有効範囲のみを使用（閲覧モードはピンチ＆パン用に touch-action: none） */
.stage-wrap {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 100%, rgba(59, 130, 246, 0.09), transparent 58%),
    linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
  background-size: 100% 100%, 28px 28px, 28px 28px;
}

body.mode-view .stage-wrap {
  touch-action: none;
  cursor: grab;
}

body.mode-view .stage-wrap.panning {
  cursor: grabbing;
}

.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.stage-transform {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 0 0;
  will-change: transform;
}

/* PC：ウィンドウを縮めても座席配置が崩れないよう、控えめなスクロールバーを表示 */
@media (min-width: 900px) {
  .stage-wrap {
    overflow: auto;
    display: block;
    scrollbar-width: thin;
    scrollbar-color: rgba(148, 163, 184, 0.26) transparent;
  }

  .stage-wrap::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  .stage-wrap::-webkit-scrollbar-track {
    background: transparent;
  }

  .stage-wrap::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.24);
    border-radius: 999px;
  }

  .stage-wrap::-webkit-scrollbar-thumb:hover {
    background: rgba(148, 163, 184, 0.42);
  }

  .stage {
    position: relative;
    min-width: 100%;
    min-height: 100%;
  }
}

.view-zoom-reset {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 25;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(18, 21, 28, 0.88);
  color: var(--text);
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  backdrop-filter: blur(8px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
}

.view-zoom-reset:hover {
  border-color: var(--accent-bright);
}

/* 長方形の座席アイテム（上辺インジケータで向きを明示） */
.desk-item {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border-radius: 10px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  color: #161a22;
  font-weight: 700;
  line-height: 1.15;
  padding: 6px 6px 4px;
  transform-origin: center center;
  transition: box-shadow 0.12s ease, border-color 0.12s ease, filter 0.12s ease;
  touch-action: none;
  overflow: visible;
}

body.mode-view .desk-item {
  touch-action: none;
}

/* 画像反映時は長方形（背景・枠線・影・上部バー）を消し、透過PNG全体を表示 */
.desk-item.has-image {
  background-color: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
  padding: 0;
}

.desk-front-bar {
  position: absolute;
  top: 0;
  left: 14%;
  right: 14%;
  height: 4px;
  border-radius: 0 0 4px 4px;
  background: rgba(17, 24, 39, 0.55);
  pointer-events: none;
  z-index: 2;
}

.desk-item.has-image .desk-front-bar {
  display: none;
}

.desk-bg-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  z-index: 0;
}

.desk-label {
  position: relative;
  z-index: 1;
  pointer-events: none;
  word-break: break-word;
  max-width: 100%;
}

.desk-item.has-image .desk-label {
  position: absolute;
  right: 4px;
  bottom: 3px;
  max-width: calc(100% - 8px);
  background: rgba(15, 20, 30, 0.72);
  color: #ffffff;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 0.72rem;
  line-height: 1.1;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.memo-dot {
  position: absolute;
  top: 5px;
  right: 6px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(22, 26, 34, 0.65);
  pointer-events: none;
  z-index: 2;
}

.desk-item.has-image .memo-dot {
  background: #fbbf24;
}

body.mode-sort .desk-item {
  cursor: grab;
}
body.mode-sort .desk-item:active,
body.mode-sort .desk-item.dragging {
  cursor: grabbing;
}
body.mode-edit .desk-item,
body.mode-view .desk-item,
body.multi-select .desk-item {
  cursor: pointer;
}

/* 選択中座席の青い縁（並び替え・編集モードのみ表示） */
body:not(.mode-view) .desk-item.selected:not(.has-image) {
  border-color: #2563eb;
  box-shadow:
    0 0 0 3px #60a5fa,
    0 0 0 6px rgba(37, 99, 235, 0.45),
    0 10px 22px rgba(37, 99, 235, 0.4);
  z-index: 8;
}

/* 画像反映時は透過PNGの形に沿って青く光らせる */
body:not(.mode-view) .desk-item.selected.has-image {
  filter: drop-shadow(0 0 5px #60a5fa) drop-shadow(0 0 10px rgba(37, 99, 235, 0.85));
  z-index: 8;
}

/* 閲覧モード時は選択効果（光）を出さない */
body.mode-view .desk-item.selected {
  border-color: rgba(255, 255, 255, 0.35);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  filter: none;
}
body.mode-view .desk-item.selected.has-image {
  border-color: transparent !important;
  box-shadow: none !important;
  filter: none;
}

.desk-item.multi-selected:not(.has-image) {
  border-color: #e1306c;
  box-shadow:
    0 0 0 3px #ff85b3,
    0 0 0 6px rgba(225, 48, 108, 0.35),
    0 10px 22px rgba(0, 0, 0, 0.45);
  z-index: 9;
}

.desk-item.multi-selected.has-image {
  filter: drop-shadow(0 0 5px #ff85b3) drop-shadow(0 0 10px rgba(225, 48, 108, 0.8));
  z-index: 9;
}

/* 並び替えモード時のみ単体回転つまみ */
.rotate-handle {
  display: none;
  position: absolute;
  top: -24px;
  left: 50%;
  transform: translateX(-50%);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--accent);
  color: #ffffff;
  border: 2px solid #ffffff;
  font-size: 11px;
  font-weight: 900;
  align-items: center;
  justify-content: center;
  cursor: grab;
  touch-action: none;
  z-index: 10;
}
body.mode-sort:not(.multi-select) .desk-item.selected .rotate-handle,
body.mode-sort:not(.multi-select) .desk-item.rotating .rotate-handle {
  display: flex;
}

.angle-badge {
  display: none;
  position: absolute;
  bottom: -20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(18, 21, 28, 0.92);
  color: #eef2f7;
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  z-index: 10;
}
body.mode-sort:not(.multi-select) .desk-item.rotating .angle-badge {
  display: block;
}

/* 複数選択領域（移動・変形・回転：辺の長さ 0 許容） */
.multi-box {
  position: absolute;
  min-width: 0;
  min-height: 0;
  border: 2px dashed #ff85b3;
  background: rgba(225, 48, 108, 0.08);
  border-radius: 10px;
  transform-origin: center center;
  cursor: move;
  z-index: 15;
  touch-action: none;
  overflow: visible;
}

/* 複数選択枠の対角線ガイド（左上→右下） */
.multi-diagonal-line {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}

.multi-diagonal-line line {
  stroke: rgba(255, 133, 179, 0.9);
  stroke-width: 2;
  stroke-dasharray: 4 3;
  vector-effect: non-scaling-stroke;
}

.multi-rotate-handle {
  position: absolute;
  top: -30px;
  left: 50%;
  transform: translateX(-50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(135deg, #833ab4, #fd1d1d, #fcb045);
  color: #ffffff;
  border: 2px solid #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 900;
  cursor: grab;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
}

.multi-resize-handle {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 4px;
  background: #ffffff;
  border: 2px solid var(--accent-2);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
}
.multi-resize-handle.nw { top: -7px; left: -7px; cursor: nwse-resize; }
.multi-resize-handle.ne { top: -7px; right: -7px; cursor: nesw-resize; }
.multi-resize-handle.sw { bottom: -7px; left: -7px; cursor: nesw-resize; }
.multi-resize-handle.se { bottom: -7px; right: -7px; cursor: nwse-resize; }

.multi-angle-badge {
  position: absolute;
  bottom: -24px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(18, 21, 28, 0.92);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  pointer-events: none;
}

/* ボトム操作バー（2行・均等割り付け） */
.bottom-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 7px 8px calc(7px + env(safe-area-inset-bottom));
  background: var(--bg-panel);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--border);
  flex-shrink: 0;
  z-index: 30;
}

.bottom-bar-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  align-items: stretch;
  gap: 6px;
  width: 100%;
}

.cmd-btn {
  width: 100%;
  min-width: 0;
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-card);
  color: var(--text);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-btn:hover {
  border-color: var(--accent-bright);
}

.cmd-btn.active {
  background: var(--accent);
  color: #ffffff;
  border-color: #93c5fd;
}

.cmd-btn.multi-active {
  background: linear-gradient(135deg, #833ab4, #e1306c, #f77737);
  color: #ffffff;
  border-color: transparent;
}

/* 編集フォーム／モーダル */
.field {
  margin-bottom: 12px;
}

.field label {
  display: block;
  font-size: 0.78rem;
  color: var(--muted);
  margin-bottom: 5px;
}

.field input[type="text"],
.field textarea {
  width: 100%;
  border-radius: 10px;
  border: 1px solid rgba(17, 20, 26, 0.28);
  background: #ffffff;
  color: #11141a;
  padding: 9px 11px;
  font-size: 0.9rem;
  font-family: inherit;
}

.field textarea {
  min-height: 82px;
  resize: vertical;
}

.filename-input-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filename-input-wrap input[type="text"] {
  flex: 1 1 auto;
  min-width: 0;
}

.filename-ext {
  color: var(--muted);
  font-size: 0.86rem;
  font-weight: 700;
  flex-shrink: 0;
}

.angle-control-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.angle-control-row input[type="range"] {
  flex: 1 1 auto;
  min-width: 0;
  accent-color: var(--accent-bright);
  cursor: pointer;
}

.angle-step-btn {
  flex: 0 0 auto;
  padding: 6px 9px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.angle-step-btn:hover {
  border-color: var(--accent-bright);
  background: rgba(59, 130, 246, 0.3);
}

.modal-card.themed .angle-step-btn {
  background: rgba(17, 20, 26, 0.78);
  color: #ffffff;
  border-color: rgba(17, 20, 26, 0.45);
}

.color-presets {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.preset-btn {
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid rgba(17, 20, 26, 0.35);
  font-size: 0.78rem;
  font-weight: 700;
  color: #161a22;
  cursor: pointer;
}

.preset-btn.pink { background: var(--pink); }
.preset-btn.sky  { background: var(--sky); }
.preset-btn.desk { background: #e8dec8; }

.color-picker-wrap {
  margin-left: auto;
}

.color-picker-wrap input[type="color"] {
  width: 42px;
  height: 32px;
  border: none;
  background: transparent;
  cursor: pointer;
}

/* 角度プレビュー＋個別画像・拡縮・削除アクション */
.desk-preview-and-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.desk-preview-area {
  flex: 1 1 0;
  height: 128px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(18, 21, 28, 0.32);
  border: 1px dashed rgba(255, 255, 255, 0.28);
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}

.modal-card.themed .desk-preview-area {
  background: rgba(17, 20, 26, 0.12);
  border-color: rgba(17, 20, 26, 0.3);
}

.desk-preview-item {
  position: relative;
  pointer-events: none;
  cursor: default;
  transition: transform 0.08s ease, width 0.12s ease, height 0.12s ease;
}

.desk-side-actions {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.desk-image-actions,
.desk-size-actions {
  display: flex;
  gap: 6px;
}

.btn-compact {
  padding: 6px 6px;
  font-size: 0.74rem;
  white-space: nowrap;
}

.modal-card.themed .btn-secondary {
  background: rgba(17, 20, 26, 0.78);
  color: #ffffff;
  border-color: rgba(17, 20, 26, 0.45);
}

.modal-card.themed .btn-danger {
  background: rgba(190, 24, 60, 0.9);
  color: #ffffff;
  border-color: rgba(190, 24, 60, 0.9);
}

.confirm-text {
  margin: 8px 0 16px;
  font-size: 0.94rem;
  line-height: 1.6;
  color: var(--text);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.btn-secondary,
.btn-primary,
.btn-danger {
  flex: 1 1 0;
  padding: 9px 12px;
  border-radius: 10px;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.12);
  color: var(--text);
}

.btn-secondary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--accent);
  color: #ffffff;
  border-color: var(--accent-bright);
}

.btn-danger {
  background: rgba(255, 107, 129, 0.18);
  color: #ff9aa8;
  border-color: rgba(255, 107, 129, 0.45);
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 100;
}

.modal-backdrop.open {
  display: flex;
}

.modal-card {
  width: 100%;
  max-width: 390px;
  background: #1b202b;
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 18px;
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.6);
}

.modal-card.themed {
  color: #11141a;
  border-width: 4px;
  border-style: solid;
}

.modal-card.themed .modal-title,
.modal-card.themed .field label {
  color: #11141a;
}

.modal-title {
  font-size: 1rem;
  font-weight: 700;
  margin: 0 0 12px;
}

.memo-view-box {
  background: #ffffff;
  color: #11141a;
  border: 1px solid rgba(17, 20, 26, 0.28);
  border-radius: 12px;
  padding: 14px;
  min-height: 90px;
  white-space: pre-wrap;
  line-height: 1.6;
  font-size: 0.92rem;
}

.toast {
  position: fixed;
  top: 52px;
  left: 50%;
  transform: translateX(-50%) translateY(-10px);
  background: rgba(20, 26, 38, 0.95);
  color: var(--text);
  border: 1px solid var(--accent-bright);
  padding: 7px 16px;
  border-radius: 999px;
  font-size: 0.8rem;
  opacity: 0;
  pointer-events: none;
  transition: all 0.2s ease;
  z-index: 200;
}

.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
