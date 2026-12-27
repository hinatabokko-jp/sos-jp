/* =========================================
   COLLECTA - kirakira.js
   鑑賞モードで画像をタップするとキラキラする
========================================= */

(() => {
  'use strict';

  const stage = document.getElementById('altarStage');
  if (!stage) return;

  // キラキラを表示する専用レイヤー
  const sparkleLayer = document.createElement('div');
  sparkleLayer.className = 'sparkle-layer';
  sparkleLayer.setAttribute('aria-hidden', 'true');
  stage.appendChild(sparkleLayer);

  // 演出用CSS
  const style = document.createElement('style');
  style.textContent = `
    .sparkle-layer {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      z-index: 9999;
    }

    .sparkle-particle {
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      color: #fff;
      text-shadow:
        0 0 5px #fff,
        0 0 12px #ffd6f0,
        0 0 22px #ff8bd4;
      animation: sparkle-burst 650ms ease-out forwards;
      will-change: transform, opacity;
    }

    .sparkle-center {
      font-size: 22px;
      animation: sparkle-center 550ms ease-out forwards;
    }

    .sparkle-small {
      font-size: 13px;
    }

    @keyframes sparkle-burst {
      0% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.2) rotate(0deg);
      }
      25% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform:
          translate(
            calc(-50% + var(--move-x)),
            calc(-50% + var(--move-y))
          )
          scale(1.1)
          rotate(100deg);
      }
    }

    @keyframes sparkle-center {
      0% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.3);
      }
      35% {
        opacity: 1;
        transform: translate(-50%, -50%) scale(1.4);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.8);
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

  // タップ時のキラキラを表示
  function showTapSparkles(clientX, clientY) {
    const rect = stage.getBoundingClientRect();

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // 中央の大きなキラキラ
    const center = document.createElement('span');
    center.className = 'sparkle-particle sparkle-center';
    center.textContent = '✦';
    center.style.left = x + 'px';
    center.style.top = y + 'px';
    sparkleLayer.appendChild(center);

    center.addEventListener('animationend', () => {
      center.remove();
    }, { once: true });

    // 周囲に広がる小さなキラキラ
    for (let i = 0; i < 8; i++) {
      const particle = document.createElement('span');
      particle.className = 'sparkle-particle sparkle-small';
      particle.textContent = i % 2 === 0 ? '✧' : '✦';

      const angle = (Math.PI * 2 * i) / 8;
      const distance = 25 + Math.random() * 25;

      particle.style.left = x + 'px';
      particle.style.top = y + 'px';
      particle.style.setProperty(
        '--move-x',
        Math.cos(angle) * distance + 'px'
      );
      particle.style.setProperty(
        '--move-y',
        Math.sin(angle) * distance + 'px'
      );

      sparkleLayer.appendChild(particle);

      particle.addEventListener('animationend', () => {
        particle.remove();
      }, { once: true });
    }
  }

  // タップ開始
  stage.addEventListener('pointerdown', (e) => {
    if (!isViewMode()) {
      pointerStart = null;
      return;
    }

    // 画像以外を押した場合は対象外
    const item = e.target.closest('.altar-item');
    if (!item) {
      pointerStart = null;
      return;
    }

    // 複数指操作になった場合はキャンセル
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

    // 押した画像と離した場所の画像が同じか確認
    const endElement = document.elementFromPoint(
      e.clientX,
      e.clientY
    );
    const endItem = endElement?.closest('.altar-item');

    if (endItem !== start.item) return;

    showTapSparkles(e.clientX, e.clientY);
  });

  // 操作がキャンセルされた場合
  document.addEventListener('pointercancel', (e) => {
    if (pointerStart && e.pointerId === pointerStart.id) {
      pointerStart = null;
    }
  });

})();