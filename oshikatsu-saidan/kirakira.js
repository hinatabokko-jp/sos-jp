/* =========================================
   COLLECTA - kirakira.js
   鑑賞モードで画像をタップするとキラキラ波紋が広がる
========================================= */

(() => {
  'use strict';

  const stage = document.getElementById('altarStage');
  if (!stage) return;

  // 波紋・星を表示する専用レイヤー
  const rippleLayer = document.createElement('div');
  rippleLayer.className = 'ripple-layer';
  rippleLayer.setAttribute('aria-hidden', 'true');
  stage.appendChild(rippleLayer);

  // 演出用CSS
  const style = document.createElement('style');
  style.textContent = `
    .ripple-layer {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      z-index: 9999;
    }

    /* 光の波紋（2重） */
    .ripple-wave {
      position: absolute;
      width: 30px;
      height: 30px;
      border: 2px solid rgba(255, 232, 255, 0.95);
      border-radius: 50%;
      transform: translate(-50%, -50%);
      box-shadow:
        0 0 12px #e6bdff,
        inset 0 0 9px rgba(255, 255, 255, 0.53);
      animation: collecta-ripple-wave 1.45s ease-out forwards;
      will-change: width, height, opacity;
    }

    .ripple-wave.wave2 {
      animation-delay: 0.16s;
      border-color: #d6c2ff;
    }

    @keyframes collecta-ripple-wave {
      0% {
        width: 20px;
        height: 20px;
        opacity: 1;
        border-width: 2px;
      }
      100% {
        width: 330px;
        height: 330px;
        opacity: 0;
        border-width: 1px;
      }
    }

    /* 波紋の周囲に散る星 */
    .ripple-glint {
      position: absolute;
      transform: translate(-50%, -50%);
      color: #fff2c9;
      font-size: 17px;
      text-shadow: 0 0 10px #ffe2ff;
      animation: collecta-glint-effect 1.25s ease-out forwards;
      will-change: transform, opacity;
    }

    @keyframes collecta-glint-effect {
      0% {
        opacity: 0;
        scale: 0.2;
      }
      25% {
        opacity: 1;
        scale: 1.2;
      }
      100% {
        opacity: 0;
        scale: 0.3;
        transform:
          translate(
            calc(-50% + var(--dx)),
            calc(-50% + var(--dy))
          );
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .ripple-wave,
      .ripple-glint {
        animation-duration: 0.01ms;
      }
    }
  `;
  document.head.appendChild(style);

  // タップ開始位置を記録
  let pointerStart = null;
  const MOVE_LIMIT = 9;

  function isViewMode() {
    return document.body.classList.contains('view-mode');
  }

  // タップ時のキラキラ波紋を生成
  function showTapRipple(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // 2重の波紋
    for (let i = 0; i < 2; i++) {
      const wave = document.createElement('span');
      wave.className = i === 1 ? 'ripple-wave wave2' : 'ripple-wave';
      wave.style.left = x + 'px';
      wave.style.top = y + 'px';
      rippleLayer.appendChild(wave);

      wave.addEventListener('animationend', () => {
        wave.remove();
      }, { once: true });
    }

    // 周囲に散る星
    const symbols = ['✧', '·', '✦'];
    for (let i = 0; i < 9; i++) {
      const angle = (Math.PI * 2 * i) / 9 + Math.random() * 0.3;
      const distance = 45 + Math.random() * 65;

      const glint = document.createElement('span');
      glint.className = 'ripple-glint';
      glint.textContent = symbols[i % symbols.length];
      glint.style.left = x + 'px';
      glint.style.top = y + 'px';
      glint.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
      glint.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
      glint.style.animationDelay = (Math.random() * 0.15).toFixed(3) + 's';

      rippleLayer.appendChild(glint);

      glint.addEventListener('animationend', () => {
        glint.remove();
      }, { once: true });
    }
  }

  // タップ開始
  stage.addEventListener('pointerdown', (e) => {
    if (!isViewMode()) {
      pointerStart = null;
      return;
    }

    const item = e.target.closest('.altar-item');
    if (!item) {
      pointerStart = null;
      return;
    }

    if (pointerStart !== null) {
      pointerStart = null;
      return;
    }

    pointerStart = {
      id: e.pointerId,
      item: item,
      x: e.clientX,
      y: e.clientY,
      moved: false
    };
  });

  // 移動量を確認
  document.addEventListener('pointermove', (e) => {
    if (!pointerStart || e.pointerId !== pointerStart.id) return;

    const dx = e.clientX - pointerStart.x;
    const dy = e.clientY - pointerStart.y;

    if (Math.hypot(dx, dy) > MOVE_LIMIT) {
      pointerStart.moved = true;
    }
  });

  // 指やマウスを離したとき
  document.addEventListener('pointerup', (e) => {
    if (!pointerStart || e.pointerId !== pointerStart.id) return;

    const start = pointerStart;
    pointerStart = null;

    if (!isViewMode() || start.moved) return;

    const endElement = document.elementFromPoint(e.clientX, e.clientY);
    const endItem = endElement?.closest('.altar-item');

    if (endItem !== start.item) return;

    showTapRipple(e.clientX, e.clientY);
  });

  // 操作がキャンセルされた場合
  document.addEventListener('pointercancel', (e) => {
    if (pointerStart && e.pointerId === pointerStart.id) {
      pointerStart = null;
    }
  });
})();
