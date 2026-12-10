(() => {
  const canvas = document.getElementById('sea');
  const ctx = canvas.getContext('2d');
  let W, H, DPR;
  const mouse = { x: -9999, y: -9999, active: false };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  document.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; });
  document.addEventListener('mouseleave', () => { mouse.active = false; });
  document.addEventListener('touchstart', e => { if(e.touches.length){ mouse.x=e.touches[0].clientX; mouse.y=e.touches[0].clientY; mouse.active=true;} }, {passive:true});
  document.addEventListener('touchmove', e => { if(e.touches.length){ mouse.x=e.touches[0].clientX; mouse.y=e.touches[0].clientY; mouse.active=true;} }, {passive:true});
  document.addEventListener('touchend', () => { mouse.active = false; });

  // Modal logic
  const fabBtn = document.getElementById('fabBtn');
  const modalOverlay = document.getElementById('modalOverlay');
  const modalClose = document.getElementById('modalClose');
  function openModal() { modalOverlay.classList.add('open'); }
  function closeModal() { modalOverlay.classList.remove('open'); }
  fabBtn.addEventListener('click', openModal);
  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  // Toggle states
  const toggles = {
    whale: document.getElementById('toggleWhale'),
    penguin: document.getElementById('togglePenguin'),
    puffer: document.getElementById('togglePuffer'),
    seaweed: document.getElementById('toggleSeaweed'),
    rocks: document.getElementById('toggleRocks'),
    light: document.getElementById('toggleLight'),
    ripple: document.getElementById('toggleRipple'),
    bgm: document.getElementById('toggleBGM'),
    angler: document.getElementById('toggleAngler'),
    calendar: document.getElementById('toggleCalendar'),
    clock: document.getElementById('toggleClock'),
    todo: document.getElementById('toggleTodo'),
  };

  // Rain mode state (managed by whale tap, no modal toggle)
  let rainMode = false;

  // ====== FEED MODE STATE ======
  let tempFeedMode = false;
  let tempFeedCharges = 0;
  const MAX_FEED_CHARGES = 10;
  const feedBadge = document.getElementById('feedBadge');
  const feedCountEl = document.getElementById('feedCount');

  function isFeedModeActive() {
    return tempFeedMode;
  }

  function activateTempFeedMode() {
    tempFeedMode = true;
    tempFeedCharges = MAX_FEED_CHARGES;
    feedCountEl.textContent = tempFeedCharges;
    feedBadge.classList.add('show');
    canvas.classList.add('feed-cursor');
  }

  function deactivateTempFeedMode() {
    tempFeedMode = false;
    tempFeedCharges = 0;
    feedBadge.classList.remove('show');
    canvas.classList.remove('feed-cursor');
  }

  function decrementFeedCharge() {
    if (tempFeedMode && tempFeedCharges > 0) {
      tempFeedCharges--;
      feedCountEl.textContent = tempFeedCharges;
      if (tempFeedCharges <= 0) {
        deactivateTempFeedMode();
      }
    }
  }

  const rand = (a,b) => a + Math.random() * (b-a);
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);

  function randomSpawn() {
    const mode = Math.floor(rand(0, 5));
    let x, y, vx, vy;
    const spd = rand(0.9, 1.8);
    switch (mode) {
      case 0: x = -40; y = rand(0, H); vx = spd; vy = rand(-0.3, 0.3); break;
      case 1: x = rand(0, W); y = -40; vx = rand(-0.3, 0.3); vy = spd; break;
      case 2: x = -40; y = H + 40; vx = spd * 0.75; vy = -spd * 0.75; break;
      case 3: x = -40; y = -40; vx = spd * 0.75; vy = spd * 0.75; break;
      case 4: x = W + 40; y = rand(0, H); vx = -spd; vy = rand(-0.3, 0.3); break;
    }
    return { x, y, vx, vy };
  }

  function checkTap(x, y, tx, ty, radius) {
    return Math.hypot(x - tx, y - ty) < radius;
  }

  // ===================== AUDIO =====================
  let audioCtx = null;
  let rainNode = null;
  let bgmAudio = null;
  let audioStarted = false;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  function makeNoiseBuffer() {
    if (!audioCtx) return null;
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function initBGM() {
    if (bgmAudio) return;
    bgmAudio = new Audio('audio/aquarium.mp3');
    bgmAudio.loop = true;
    bgmAudio.volume = 0.5;
    bgmAudio.preload = 'auto';
    bgmAudio.addEventListener('error', () => {
      console.warn('aquarium.mp3 not found or cannot play');
    });
  }

  function startBGM() {
    initBGM();
    if (!bgmAudio) return;
    bgmAudio.currentTime = 0;
    const p = bgmAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(err => {
        console.warn('Audio play failed (likely needs user interaction first):', err);
      });
    }
  }

  function stopBGM() {
    if (bgmAudio) { bgmAudio.pause(); bgmAudio.currentTime = 0; }
  }

  function startRainSound() {
    const ctx = ensureAudio(); if (!ctx || rainNode) return;
    const buf = makeNoiseBuffer(); if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 500;
    const gain = ctx.createGain();
    gain.gain.value = 0.02;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start(); rainNode = { src, gain, filter };
  }
  function stopRainSound() {
    if (!rainNode) return;
    try { rainNode.src.stop(); rainNode.src.disconnect(); rainNode.gain.disconnect(); rainNode.filter.disconnect(); } catch(e){}
    rainNode = null;
  }

  toggles.bgm.addEventListener('change', () => { if(toggles.bgm.checked){ startBGM(); } else stopBGM(); });

  // Autoplay audio on first user interaction (browser policy requires interaction)
  function tryStartAudioOnInteraction() {
    if (!audioStarted && toggles.bgm.checked) {
      audioStarted = true;
      startBGM();
    }
  }
  document.addEventListener('click', tryStartAudioOnInteraction, { once: true });
  document.addEventListener('touchstart', tryStartAudioOnInteraction, { once: true });
  document.addEventListener('keydown', tryStartAudioOnInteraction, { once: true });

  // ===================== SEAWEED =====================
  class Seaweed {
    constructor(x) {
      this.x = x;
      this.segments = Math.floor(rand(6, 11));
      this.segLen = rand(18, 28);
      this.phase = rand(0, Math.PI * 2);
      this.speed = rand(0.8, 1.6);
    }
    draw(t) {
      ctx.strokeStyle = 'rgba(80, 160, 100, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let px = this.x, py = H;
      ctx.moveTo(px, py);
      for (let i = 1; i <= this.segments; i++) {
        const sway = Math.sin(t * this.speed + this.phase + i * 0.4) * (i * 2.5);
        const x = this.x + sway;
        const y = H - i * this.segLen;
        ctx.lineTo(x, y);
        px = x; py = y;
      }
      ctx.stroke();
    }
    avoidForce(fx, fy) {
      let minD = Infinity, nx = this.x, ny = H;
      for (let i = 0; i <= this.segments; i++) {
        const sway = Math.sin(performance.now() * 0.001 * this.speed + this.phase + i * 0.4) * (i * 2.5);
        const sx = this.x + sway;
        const sy = H - i * this.segLen;
        const d = Math.hypot(fx - sx, fy - sy);
        if (d < minD) { minD = d; nx = sx; ny = sy; }
      }
      const d = Math.hypot(fx - nx, fy - ny);
      if (d > 0 && d < 45) {
        const f = (45 - d) / 45;
        return { x: (fx - nx) / d * f * 1.2, y: (fy - ny) / d * f * 1.2 };
      }
      return { x: 0, y: 0 };
    }
  }
  const seaweeds = Array.from({length: 7}, () => new Seaweed(rand(W*0.1, W*0.9)));

  // ===================== ROCKS =====================
  const rocks = [
    { x: 0, y: H, pts: [[0,0],[30,-25],[70,-35],[110,-20],[140,0]] },
    { x: W-140, y: H, pts: [[0,0],[35,-30],[80,-40],[120,-15],[140,0]] },
  ];
  function drawRocks() {
    ctx.strokeStyle = 'rgba(120, 130, 150, 0.3)';
    ctx.lineWidth = 1.2;
    for (const r of rocks) {
      ctx.beginPath();
      ctx.moveTo(r.x + r.pts[0][0], r.y + r.pts[0][1]);
      for (let i = 1; i < r.pts.length; i++) {
        ctx.lineTo(r.x + r.pts[i][0], r.y + r.pts[i][1]);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r.x + r.pts[1][0], r.y + r.pts[1][1]);
      ctx.lineTo(r.x + r.pts[3][0], r.y + r.pts[3][1]);
      ctx.stroke();
    }
  }
  function rockAvoidForce(fx, fy) {
    let ax = 0, ay = 0;
    for (const r of rocks) {
      for (const p of r.pts) {
        const rx = r.x + p[0], ry = r.y + p[1];
        const d = Math.hypot(fx - rx, fy - ry);
        if (d > 0 && d < 50) {
          const f = (50 - d) / 50;
          ax += (fx - rx) / d * f * 1.0;
          ay += (fy - ry) / d * f * 1.0;
        }
      }
    }
    return { x: ax, y: ay };
  }

  // ===================== LIGHT RAYS =====================
  function drawLightRays(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    const time = t * 0.00015;
    for (let i = 0; i < 5; i++) {
      const originX = W * (0.1 + i * 0.2 + Math.sin(time * 0.7 + i * 1.1) * 0.05);
      const originY = -80;
      const baseAngle = (i - 2) * 0.06;
      const sway = Math.sin(time + i * 0.8) * 0.03;
      const angle = baseAngle + sway;
      const rayLength = H * 1.3;
      const rayWidth = 70 + Math.sin(time * 0.5 + i) * 25;
      const endX = originX + Math.sin(angle) * rayLength;
      const endY = originY + Math.cos(angle) * rayLength;
      const perpX = Math.cos(angle) * rayWidth * 0.5;
      const perpY = -Math.sin(angle) * rayWidth * 0.5;
      const grad = ctx.createLinearGradient(originX, originY, endX, endY);
      grad.addColorStop(0, 'rgba(220,235,250,0.10)');
      grad.addColorStop(0.3, 'rgba(200,220,240,0.06)');
      grad.addColorStop(0.7, 'rgba(180,205,230,0.025)');
      grad.addColorStop(1, 'rgba(160,190,220,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX - perpX, originY - perpY);
      ctx.lineTo(originX + perpX, originY + perpY);
      const spreadFactor = 3.2;
      ctx.lineTo(endX + perpX * spreadFactor, endY + perpY * spreadFactor);
      ctx.lineTo(endX - perpX * spreadFactor, endY - perpY * spreadFactor);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,235,250,0.08)';
    for (let i = 0; i < 15; i++) {
      const px = W * (0.1 + (i % 5) * 0.2 + Math.sin(time * 2 + i) * 0.08);
      const py = rand(0, H) * (0.3 + Math.sin(time + i * 0.5) * 0.2);
      const pr = rand(1, 3);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ===================== FOOD =====================
  let foods = [];
  function spawnFood(x, y) {
    const offsetY = 10;
    foods.push({
      x: x + rand(-3, 3),
      y: y + offsetY,
      vy: rand(0.4, 0.9),
      life: 1.0,
      r: rand(2.0, 3.0)
    });
  }

  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let creatureTapped = false;

    // 1. Pufferfish tap -> temporary feed mode (or blue puffer modal)
    if (toggles.puffer.checked) {
      for (const pf of pufferfish) {
        const hitR = pf.baseSize * pf.puffScale * 2.2;
        if (checkTap(x, y, pf.x, pf.y, hitR)) {
          if (pf.isBlue) {
            // 青: カレンダーの表示をトグル
            toggleCalendarDisplay();
            if (typeof toggleWeatherDisplay === 'function') toggleWeatherDisplay();
            pf.puffScale = 1.55;
            pf.targetPuff = 1.55;
          } else if (pf.isYellow) {
            // 黄: ToDoリストの表示をトグル
            if (toggles.todo) {
              toggles.todo.checked = !toggles.todo.checked;
              toggles.todo.dispatchEvent(new Event('change'));
            }
            pf.puffScale = 1.55;
            pf.targetPuff = 1.55;
          } else if (pf.isRed) {
            // 赤: URLモーダルを開く
            openRedPufferModal();
            pf.puffScale = 1.55;
            pf.targetPuff = 1.55;
          } else {
            // 通常: えさチャージ
            activateTempFeedMode();
            pf.puffScale = 1.55;
            pf.targetPuff = 1.55;
          }
          creatureTapped = true;
          break;
        }
      }
    }

    // 2. Whale tap -> toggle rain
    if (!creatureTapped && toggles.whale.checked) {
      const wy = whale.y + Math.sin(whale.phase) * 12;
      if (checkTap(x, y, whale.x, wy, whale.size * 0.45)) {
        rainMode = !rainMode;
        if (rainMode) {
          ensureAudio();
          startRainSound();
        } else {
          stopRainSound();
        }
        creatureTapped = true;
      }
    }

    // 2.5. Anglerfish tap -> open menomamori_relax modal
    if (!creatureTapped && toggles.angler.checked) {
      for (const af of anglerfish) {
        if (checkTap(x, y, af.x, af.y, af.size * 0.85)) {
          openRelaxModal();
          creatureTapped = true;
          break;
        }
      }
    }

    if (!creatureTapped && isFeedModeActive()) {
      spawnFood(x, y);
      decrementFeedCharge();
    }
    if (!creatureTapped && toggles.ripple.checked) spawnRipple(x, y);
  });

  function updateFood() {
    for (const f of foods) {
      f.y += f.vy;
      f.life -= 0.003;
    }
    foods = foods.filter(f => f.y < H + 10 && f.life > 0);
  }
  function drawFood() {
    for (const f of foods) {
      ctx.fillStyle = `rgba(220, 180, 120, ${0.5 + f.life * 0.5})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r || 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function foodSeekForce(fx, fy) {
    if (!foods.length) return { x: 0, y: 0 };
    let nearest = null, minD = Infinity;
    for (const f of foods) {
      const d = Math.hypot(fx - f.x, fy - f.y);
      if (d < minD) { minD = d; nearest = f; }
    }
    if (!nearest || minD > 200) return { x: 0, y: 0 };
    const strength = 0.12 * (1 - minD / 200);
    return {
      x: (nearest.x - fx) / minD * strength,
      y: (nearest.y - fy) / minD * strength
    };
  }

  // ===================== RIPPLES =====================
  let ripples = [];
  function spawnRipple(x, y) {
    ripples.push({ x, y, r: 0, maxR: rand(60, 100), alpha: 0.5, speed: rand(1.5, 2.5) });
  }
  function updateRipples() {
    for (const r of ripples) {
      r.r += r.speed;
      r.alpha = 0.5 * (1 - r.r / r.maxR);
    }
    ripples = ripples.filter(r => r.r < r.maxR);
  }
  function drawRipples() {
    for (const r of ripples) {
      ctx.strokeStyle = `rgba(180, 210, 230, ${r.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  function rippleFleeForce(fx, fy) {
    let ax = 0, ay = 0;
    for (const r of ripples) {
      const d = Math.hypot(fx - r.x, fy - r.y);
      const ringW = 12;
      if (d > r.r - ringW && d < r.r + ringW && d > 0) {
        const f = 1.2 * (1 - r.r / r.maxR);
        ax += (fx - r.x) / d * f;
        ay += (fy - r.y) / d * f;
      }
    }
    return { x: ax, y: ay };
  }

  // ===================== RAIN =====================
  let raindrops = [];
  function spawnRain() {
    if (!rainMode) return;
    raindrops.push({ x: rand(-20, W + 20), y: -20, vy: rand(6, 11), len: rand(8, 16) });
  }
  function updateRain() {
    if (rainMode && Math.random() < 0.15) spawnRain();
    for (const r of raindrops) {
      r.y += r.vy;
      if (r.y > rand(H * 0.3, H * 0.8)) {
        if (toggles.ripple.checked) spawnRipple(r.x, r.y);
        r.dead = true;
      }
    }
    raindrops = raindrops.filter(r => !r.dead);
  }
  function drawRain() {
    ctx.strokeStyle = 'rgba(180, 200, 220, 0.25)';
    ctx.lineWidth = 1;
    for (const r of raindrops) {
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 1, r.y + r.len);
      ctx.stroke();
    }
  }

  // ===================== WHALE =====================
  class Whale {
    constructor() {
      this.reset();
    }
    reset() {
      this.y = rand(H * 0.2, H * 0.6);
      this.x = -W * 0.7;
      this.vx = rand(0.25, 0.45);
      this.phase = rand(0, Math.PI * 2);
      this.size = Math.min(W, H) * rand(0.42, 0.58);
      this.spoutTimer = rand(300, 600);
      this.spoutFrame = 0;
    }
    update() {
      this.x += this.vx;
      this.phase += 0.005;
      this.spoutTimer--;
      if (this.spoutTimer <= 0) {
        this.spoutFrame = 50;
        this.spoutTimer = rand(400, 800);
      }
      if (this.spoutFrame > 0) this.spoutFrame--;
      if (this.x > W + this.size * 1.2) this.reset();
    }
    draw(t) {
      const s = this.size;
      const yOffset = Math.sin(this.phase) * 12;
      const x = this.x;
      const y = this.y + yOffset;

      ctx.save();
      ctx.strokeStyle = 'rgba(140, 160, 190, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(x + s * 0.82, y - s * 0.08);
      ctx.bezierCurveTo(
        x + s * 0.55, y - s * 0.26,
        x + s * 0.15, y - s * 0.30,
        x - s * 0.45, y - s * 0.12
      );
      ctx.bezierCurveTo(
        x - s * 0.68, y - s * 0.05,
        x - s * 0.75, y,
        x - s * 0.68, y + s * 0.05
      );
      ctx.bezierCurveTo(
        x - s * 0.45, y + s * 0.18,
        x + s * 0.05, y + s * 0.24,
        x + s * 0.42, y + s * 0.14
      );
      ctx.bezierCurveTo(
        x + s * 0.62, y + s * 0.08,
        x + s * 0.72, y + s * 0.02,
        x + s * 0.82, y - s * 0.08
      );
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + s * 0.68, y + s * 0.04);
      ctx.bezierCurveTo(
        x + s * 0.38, y + s * 0.18,
        x + s * 0.05, y + s * 0.18,
        x - s * 0.30, y + s * 0.08
      );
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + s * 0.18, y + s * 0.14);
      ctx.bezierCurveTo(
        x + s * 0.08, y + s * 0.40,
        x - s * 0.02, y + s * 0.46,
        x - s * 0.10, y + s * 0.30
      );
      ctx.bezierCurveTo(
        x - s * 0.06, y + s * 0.20,
        x + s * 0.05, y + s * 0.17,
        x + s * 0.18, y + s * 0.14
      );
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - s * 0.72, y - s * 0.02);
      ctx.bezierCurveTo(
        x - s * 0.95, y - s * 0.18,
        x - s * 1.08, y - s * 0.12,
        x - s * 1.05, y + s * 0.02
      );
      ctx.bezierCurveTo(
        x - s * 0.98, y + s * 0.02,
        x - s * 0.88, y - s * 0.02,
        x - s * 0.78, y + s * 0.01
      );
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - s * 0.72, y + s * 0.02);
      ctx.bezierCurveTo(
        x - s * 0.95, y + s * 0.18,
        x - s * 1.08, y + s * 0.12,
        x - s * 1.05, y - s * 0.02
      );
      ctx.bezierCurveTo(
        x - s * 0.98, y - s * 0.02,
        x - s * 0.88, y + s * 0.02,
        x - s * 0.78, y - s * 0.01
      );
      ctx.stroke();

      ctx.fillStyle = 'rgba(140, 160, 190, 0.45)';
      ctx.beginPath();
      ctx.arc(x + s * 0.58, y - s * 0.10, s * 0.025, 0, Math.PI * 2);
      ctx.fill();

      if (this.spoutFrame > 0) {
        const spoutAlpha = this.spoutFrame / 50;
        ctx.strokeStyle = `rgba(200, 220, 240, ${0.2 * spoutAlpha})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const sx = x + s * 0.32 + rand(-s * 0.08, s * 0.08);
          const sy = y - s * 0.22 - (50 - this.spoutFrame) * 2 - rand(0, s * 0.1);
          const sr = rand(s * 0.02, s * 0.05) * spoutAlpha;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }
  const whale = new Whale();

  // ===================== PENGUIN =====================
  class Penguin {
    constructor() {
      this.init();
    }
    init() {
      const mode = Math.floor(rand(0, 4));
      const spd = rand(2.2, 3.8);
      switch (mode) {
        case 0:
          this.x = -60; this.y = rand(-60, H * 0.15);
          this.vx = spd; this.vy = spd * rand(0.05, 0.2);
          break;
        case 1:
          this.x = W + 60; this.y = rand(-60, H * 0.15);
          this.vx = -spd; this.vy = spd * rand(0.05, 0.2);
          break;
        case 2:
          this.x = rand(W * 0.1, W * 0.4); this.y = -80;
          this.vx = spd * rand(0.3, 0.7); this.vy = spd * rand(0.05, 0.15);
          break;
        case 3:
          this.x = rand(W * 0.6, W * 0.9); this.y = -80;
          this.vx = -spd * rand(0.3, 0.7); this.vy = spd * rand(0.05, 0.15);
          break;
      }
      this.size = rand(18, 24);
      this.maxSpeed = spd;
      this.flapPhase = rand(0, Math.PI * 2);
      this.flapSpeed = rand(2.5, 4);
      this.circlePhase = rand(0, Math.PI * 2);
      this.circleSpeed = rand(0.4, 1.1);
      this.circleRadius = rand(80, 180);
      this.circleCenter = { x: this.x, y: this.y };
      this.isCircling = false;
      this.circleTimer = rand(60, 180);
      this.straightTimer = rand(40, 100);
    }
    update() {
      this.flapPhase += this.flapSpeed * 0.016;
      this.circlePhase += this.circleSpeed * 0.016;

      if (this.isCircling) {
        this.circleTimer--;
        const angle = this.circlePhase;
        const targetX = this.circleCenter.x + Math.cos(angle) * this.circleRadius;
        const targetY = this.circleCenter.y + Math.sin(angle) * this.circleRadius * 0.6;
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        this.vx += dx * 0.008;
        this.vy += dy * 0.008;
        this.vx *= 0.96;
        this.vy *= 0.96;
        this.circleCenter.x += this.vx * 0.3;
        this.circleCenter.y += this.vy * 0.3;
        if (this.circleTimer <= 0) {
          this.isCircling = false;
          this.straightTimer = rand(60, 120);
          const exitAngle = angle + Math.PI * 0.3;
          const spd = this.maxSpeed * rand(0.8, 1.1);
          this.vx = Math.cos(exitAngle) * spd;
          this.vy = Math.sin(exitAngle) * spd;
        }
      } else {
        this.straightTimer--;
        const turn = Math.sin(this.flapPhase * 0.25) * 0.035;
        const speed = Math.hypot(this.vx, this.vy);
        const angle = Math.atan2(this.vy, this.vx) + turn;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        if (this.straightTimer <= 0 && Math.random() < 0.4) {
          this.isCircling = true;
          this.circleTimer = rand(80, 160);
          this.circleCenter = { x: this.x, y: this.y };
          this.circlePhase = Math.atan2(this.vy, this.vx);
          this.circleRadius = rand(60, 150);
        }
      }

      const speed = Math.hypot(this.vx, this.vy);
      if (speed < 0.8) {
        const a = Math.atan2(this.vy, this.vx);
        this.vx = Math.cos(a) * 0.8;
        this.vy = Math.sin(a) * 0.8;
      }
      if (speed > this.maxSpeed) {
        this.vx = (this.vx / speed) * this.maxSpeed;
        this.vy = (this.vy / speed) * this.maxSpeed;
      }

      this.x += this.vx;
      this.y += this.vy;

      const m = 120;
      if (this.x < -m || this.x > W + m || this.y < -m || this.y > H * 0.55) {
        this.init();
      }
    }
    draw() {
      const s = this.size;
      const facingRight = this.vx >= 0;
      const dir = facingRight ? 1 : -1;
      const flapNorm = Math.sin(this.flapPhase) * 0.6;
      const moveAngle = Math.atan2(this.vy, this.vx);
      const bank = moveAngle * 25 / Math.PI;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(dir, 0.8);
      ctx.rotate(bank * Math.PI / 180);

      ctx.strokeStyle = 'rgba(170, 185, 205, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.arc(s * 0.18, -s * 0.28, s * 0.30, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.18);
      ctx.bezierCurveTo(s * 0.05, -s * 0.45, -s * 0.18, -s * 0.55, -s * 0.42, -s * 0.48);
      ctx.bezierCurveTo(-s * 0.72, -s * 0.35, -s * 0.85, -s * 0.05, -s * 0.78, s * 0.22);
      ctx.bezierCurveTo(-s * 0.68, s * 0.48, -s * 0.35, s * 0.55, -s * 0.05, s * 0.42);
      ctx.bezierCurveTo(s * 0.08, s * 0.28, s * 0.08, s * 0.02, s * 0.02, -s * 0.18);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200, 210, 220, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.28, s * 0.02, s * 0.22, s * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(170, 185, 205, 0.5)';
      ctx.beginPath();
      ctx.moveTo(s * 0.44, -s * 0.32);
      ctx.lineTo(s * 0.62, -s * 0.26);
      ctx.lineTo(s * 0.46, -s * 0.22);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(170, 185, 205, 0.7)';
      ctx.beginPath();
      ctx.arc(s * 0.26, -s * 0.36, s * 0.065, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(170, 185, 205, 0.5)';
      const wingY = flapNorm * s * 0.06;

      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -s * 0.12);
      ctx.quadraticCurveTo(-s * 0.38, -s * 0.28 + wingY * 0.5, -s * 0.22, s * 0.02 + wingY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-s * 0.06, s * 0.15);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.32 + wingY, -s * 0.18, s * 0.38 + wingY * 0.5);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-s * 0.58, s * 0.28);
      ctx.lineTo(-s * 0.78, s * 0.22);
      ctx.moveTo(-s * 0.52, s * 0.38);
      ctx.lineTo(-s * 0.72, s * 0.42);
      ctx.stroke();

      ctx.restore();
    }
  }
  const penguins = Array.from({length: 2}, () => new Penguin());

  // ===================== PUFFERFISH =====================
  class Pufferfish {
    constructor(isBlue = false, isYellow = false, isRed = false) {
      this.isBlue = isBlue;
      this.isYellow = isYellow;
      this.isRed = isRed;
      this.init();
    }
    init() {
      const spawn = randomSpawn();
      this.x = spawn.x; this.y = spawn.y;
      this.vx = spawn.vx * 0.5; this.vy = spawn.vy * 0.5;
      this.baseSize = rand(14, 20);
      this.size = this.baseSize;
      this.maxSpeed = rand(0.8, 1.4);
      this.puffed = false;
      this.puffScale = 1.0;
      this.targetPuff = 1.0;
      this.spikePhase = rand(0, Math.PI * 2);
      this.tailPhase = rand(0, Math.PI * 2);
      this.eyeDir = 0;
    }
    update() {
      this.spikePhase += 0.03;
      this.tailPhase += 0.08;

      let hovered = false;
      if (mouse.active) {
        const d = Math.hypot(this.x - mouse.x, this.y - mouse.y);
        if (d < this.baseSize * 2.5) hovered = true;
      }

      this.targetPuff = hovered ? 1.45 : 1.0;
      this.puffScale += (this.targetPuff - this.puffScale) * 0.08;
      this.puffed = this.puffScale > 1.15;

      if (this.puffed) {
        this.vx *= 0.92;
        this.vy *= 0.92;
        this.x += Math.sin(this.spikePhase) * 0.3;
        this.y += Math.cos(this.spikePhase * 0.7) * 0.2;
      } else {
        const turn = Math.sin(this.spikePhase * 0.3) * 0.02;
        const speed = Math.hypot(this.vx, this.vy) || 0.1;
        const angle = Math.atan2(this.vy, this.vx) + turn;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;

        const currentSpeed = Math.hypot(this.vx, this.vy);
        if (currentSpeed < 0.4) {
          this.vx = (this.vx / currentSpeed) * 0.4;
          this.vy = (this.vy / currentSpeed) * 0.4;
        }
        if (currentSpeed > this.maxSpeed) {
          this.vx = (this.vx / currentSpeed) * this.maxSpeed;
          this.vy = (this.vy / currentSpeed) * this.maxSpeed;
        }

        this.x += this.vx;
        this.y += this.vy;
      }

      if (mouse.active) {
        this.eyeDir = Math.atan2(mouse.y - this.y, mouse.x - this.x);
      } else {
        this.eyeDir = Math.atan2(this.vy, this.vx);
      }

      const m = 60;
      if (this.x < -m) this.x = W + m;
      if (this.x > W + m) this.x = -m;
      if (this.y < -m) this.y = H + m;
      if (this.y > H + m) this.y = -m;
    }
    draw() {
      const s = this.baseSize * this.puffScale;
      const facingRight = this.vx >= 0;
      const dir = facingRight ? 1 : -1;

      const mainColor = this.isRed ? 'rgba(255, 90, 90, 0.9)' : this.isBlue ? 'rgba(80, 210, 255, 0.9)' : this.isYellow ? 'rgba(230, 200, 80, 0.75)' : 'rgba(180, 195, 170, 0.55)';
      const bellyColor = this.isRed ? 'rgba(255, 160, 160, 0.45)' : this.isBlue ? 'rgba(160, 230, 255, 0.45)' : this.isYellow ? 'rgba(245, 225, 140, 0.45)' : 'rgba(210, 220, 200, 0.35)';
      const softSpikeColor = this.isRed ? 'rgba(255, 120, 120, 0.6)' : this.isBlue ? 'rgba(100, 210, 255, 0.6)' : this.isYellow ? 'rgba(220, 190, 70, 0.55)' : 'rgba(180, 195, 170, 0.4)';
      const mouthColor = this.isRed ? 'rgba(255, 100, 100, 0.8)' : this.isBlue ? 'rgba(80, 190, 240, 0.8)' : this.isYellow ? 'rgba(210, 180, 60, 0.7)' : 'rgba(160, 175, 155, 0.6)';
      const eyeColor = this.isRed ? 'rgba(255, 200, 200, 0.9)' : this.isBlue ? 'rgba(120, 220, 255, 0.9)' : this.isYellow ? 'rgba(240, 210, 100, 0.85)' : 'rgba(180, 195, 170, 0.75)';
      const eyeNormColor = this.isRed ? 'rgba(255, 180, 180, 0.85)' : this.isBlue ? 'rgba(120, 220, 255, 0.85)' : this.isYellow ? 'rgba(230, 200, 90, 0.8)' : 'rgba(180, 195, 170, 0.7)';

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(dir, 1);

      // 青いハリセンボン・赤いハリセンボンの発光効果
      if (this.isBlue) {
        ctx.shadowColor = 'rgba(80, 210, 255, 0.5)';
        ctx.shadowBlur = 22;
      } else if (this.isRed) {
        ctx.shadowColor = 'rgba(255, 100, 100, 0.5)';
        ctx.shadowBlur = 22;
      }

      ctx.strokeStyle = mainColor;
      ctx.lineWidth = this.isBlue ? 1.2 : 1.2;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      if (this.puffed) {
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.75, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = bellyColor;
        ctx.beginPath();
        ctx.arc(s * 0.05, s * 0.08, s * 0.45, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = mainColor;
        const spikeCount = 14;
        for (let i = 0; i < spikeCount; i++) {
          const a = (i / spikeCount) * Math.PI * 2 + this.spikePhase * 0.1;
          const innerR = s * 0.72;
          const outerR = s * 0.92 + Math.sin(this.spikePhase + i * 0.8) * s * 0.06;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
          ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(s * 0.15, s * 0.55);
        ctx.quadraticCurveTo(s * 0.35, s * 0.75, s * 0.1, s * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.15, s * 0.55);
        ctx.quadraticCurveTo(-s * 0.35, s * 0.75, -s * 0.1, s * 0.85);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-s * 0.65, -s * 0.15);
        ctx.lineTo(-s * 0.88, -s * 0.35);
        ctx.moveTo(-s * 0.65, s * 0.15);
        ctx.lineTo(-s * 0.88, s * 0.35);
        ctx.stroke();
      } else {
        ctx.strokeStyle = mainColor;
        ctx.beginPath();
        ctx.moveTo(s * 0.65, 0);
        ctx.bezierCurveTo(s * 0.4, -s * 0.55, -s * 0.25, -s * 0.58, -s * 0.55, -s * 0.25);
        ctx.bezierCurveTo(-s * 0.72, 0, -s * 0.72, 0, -s * 0.55, s * 0.25);
        ctx.bezierCurveTo(-s * 0.25, s * 0.58, s * 0.4, s * 0.55, s * 0.65, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = bellyColor;
        ctx.beginPath();
        ctx.ellipse(s * 0.05, s * 0.08, s * 0.28, s * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = softSpikeColor;
        const softSpikeCount = 10;
        for (let i = 0; i < softSpikeCount; i++) {
          const a = (i / softSpikeCount) * Math.PI * 2 + 0.3;
          const innerR = s * 0.52;
          const outerR = s * 0.62 + Math.sin(this.spikePhase * 0.5 + i) * s * 0.03;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
          ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
          ctx.stroke();
        }

        ctx.strokeStyle = mainColor;
        ctx.beginPath();
        ctx.moveTo(s * 0.1, s * 0.38);
        ctx.quadraticCurveTo(s * 0.35, s * 0.62, s * 0.05, s * 0.72);
        ctx.stroke();

        const tailSwing = Math.sin(this.tailPhase) * 0.2;
        ctx.beginPath();
        ctx.moveTo(-s * 0.58, -s * 0.12);
        ctx.quadraticCurveTo(-s * 0.85, -s * 0.35 + tailSwing * s, -s * 0.72, -s * 0.05);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.58, s * 0.12);
        ctx.quadraticCurveTo(-s * 0.85, s * 0.35 + tailSwing * s, -s * 0.72, s * 0.05);
        ctx.stroke();
      }

      if (this.puffed) {
        const eyeSpacing = s * 0.50;
        const eyeY = 0;
        const eyeR = s * 0.11;

        ctx.fillStyle = eyeColor;
        const lookX = mouse.active ? (mouse.x - this.x) * 0.006 : 0;
        const lookY = mouse.active ? (mouse.y - this.y) * 0.006 : 0;
        const clampedLookX = Math.max(-s * 0.03, Math.min(s * 0.03, lookX));
        const clampedLookY = Math.max(-s * 0.03, Math.min(s * 0.03, lookY));

        ctx.beginPath();
        ctx.arc(-eyeSpacing * 0.5 + clampedLookX, eyeY + clampedLookY, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeSpacing * 0.5 + clampedLookX, eyeY + clampedLookY, eyeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(10, 19, 32, 0.95)';
        ctx.beginPath();
        ctx.arc(-eyeSpacing * 0.5 + clampedLookX - s * 0.035, eyeY + clampedLookY - s * 0.035, s * 0.032, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeSpacing * 0.5 + clampedLookX - s * 0.035, eyeY + clampedLookY - s * 0.035, s * 0.032, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = eyeNormColor;
        const eyeOffset = s * 0.38;
        const eyeY = -s * 0.18;
        ctx.beginPath();
        ctx.arc(eyeOffset, eyeY, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeOffset * 0.85, eyeY - s * 0.08, s * 0.075, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(40, 50, 60, 0.8)';
        const pupilR = s * 0.04;
        const pupilOffset = s * 0.03;
        const pupilX = Math.cos(this.eyeDir) * pupilOffset;
        const pupilY = Math.sin(this.eyeDir) * pupilOffset;
        ctx.beginPath();
        ctx.arc(eyeOffset + pupilX, eyeY + pupilY, pupilR, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeOffset * 0.85 + pupilX * 0.8, eyeY - s * 0.08 + pupilY * 0.8, pupilR * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!this.puffed) {
        ctx.strokeStyle = mouthColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(s * 0.48, s * 0.08);
        ctx.quadraticCurveTo(s * 0.58, s * 0.14, s * 0.68, s * 0.08);
        ctx.stroke();
      }

      ctx.restore();
    }
  }
  const pufferfish = [new Pufferfish(true, false, false), new Pufferfish(false, true, false), new Pufferfish(false, false, true), new Pufferfish(false, false, false), new Pufferfish(false, false, false)];

  // ===================== ANGLERFISH =====================
  class Anglerfish {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = rand(-100, W + 100);
      this.y = rand(H * 0.72, H * 0.95);
      this.vx = rand(0.15, 0.35) * (Math.random() < 0.5 ? 1 : -1);
      this.vy = rand(-0.05, 0.05);
      this.size = rand(14, 20);
      this.phase = rand(0, Math.PI * 2);
      this.finPhase = rand(0, Math.PI * 2);
      this.lanternSwing = rand(0, Math.PI * 2);
      this.mouthOpen = 0;
      this.targetMouth = 0;
      this.hoverY = this.y;
    }
    update() {
      this.phase += 0.008;
      this.finPhase += 0.04;
      this.lanternSwing += 0.025;

      this.hoverY += Math.sin(this.phase) * 0.3;

      this.x += this.vx;
      this.y = this.hoverY + Math.sin(this.phase * 0.7) * 8;

      const margin = this.size * 2;
      if (this.vx > 0 && this.x > W + margin) this.x = -margin;
      if (this.vx < 0 && this.x < -margin) this.x = W + margin;

      this.y = clamp(this.y, H * 0.68, H * 0.96);
      this.hoverY = clamp(this.hoverY, H * 0.70, H * 0.94);

      this.targetMouth = (Math.sin(this.phase * 0.5) + 1) * 0.5 * 0.15;
      this.mouthOpen += (this.targetMouth - this.mouthOpen) * 0.05;
    }
    draw() {
      const s = this.size;
      const facingRight = this.vx >= 0;
      const dir = facingRight ? 1 : -1;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(dir, 1);

      const tilt = Math.sin(this.phase * 0.7) * 0.03;
      ctx.rotate(tilt);

      ctx.strokeStyle = 'rgba(160, 170, 200, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(s * 0.35, -s * 0.35);
      ctx.bezierCurveTo(
        s * 0.55, -s * 0.45,
        s * 0.75, -s * 0.25,
        s * 0.80, 0
      );
      ctx.bezierCurveTo(
        s * 0.75, s * 0.22,
        s * 0.55, s * 0.38,
        s * 0.25, s * 0.42
      );
      ctx.bezierCurveTo(
        s * 0.05, s * 0.45,
        -s * 0.25, s * 0.42,
        -s * 0.55, s * 0.30
      );
      ctx.bezierCurveTo(
        -s * 0.75, s * 0.18,
        -s * 0.82, s * 0.05,
        -s * 0.78, -s * 0.10
      );
      ctx.bezierCurveTo(
        -s * 0.70, -s * 0.22,
        -s * 0.45, -s * 0.30,
        -s * 0.15, -s * 0.32
      );
      ctx.bezierCurveTo(
        s * 0.05, -s * 0.34,
        s * 0.20, -s * 0.36,
        s * 0.35, -s * 0.35
      );
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -s * 0.32);
      ctx.quadraticCurveTo(
        -s * 0.35 + this.mouthOpen * s * 20,
        -s * 0.18 + this.mouthOpen * s * 5,
        -s * 0.55,
        -s * 0.08
      );
      ctx.stroke();

      ctx.strokeStyle = 'rgba(180, 190, 210, 0.35)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const tx = -s * 0.15 + t * (-s * 0.40);
        const ty = -s * 0.32 + t * (s * 0.14);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - s * 0.04, ty + s * 0.08);
        ctx.stroke();
      }

      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const tx = -s * 0.30 + t * (-s * 0.25);
        const ty = -s * 0.15 + t * (s * 0.08);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + s * 0.03, ty - s * 0.06);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(160, 170, 200, 0.6)';
      ctx.beginPath();
      ctx.arc(s * 0.15, -s * 0.15, s * 0.10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 150, 180, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = 'rgba(20, 25, 40, 0.9)';
      ctx.beginPath();
      ctx.arc(s * 0.15 + s * 0.02, -s * 0.15 - s * 0.02, s * 0.045, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(220, 230, 255, 0.6)';
      ctx.beginPath();
      ctx.arc(s * 0.12, -s * 0.18, s * 0.018, 0, Math.PI * 2);
      ctx.fill();

      const rodSway = Math.sin(this.lanternSwing) * s * 0.08;
      ctx.strokeStyle = 'rgba(150, 160, 190, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s * 0.42, -s * 0.38);
      ctx.quadraticCurveTo(
        s * 0.55 + rodSway,
        -s * 0.65,
        s * 0.45 + rodSway * 1.5,
        -s * 0.88
      );
      ctx.stroke();

      const lanternX = s * 0.45 + rodSway * 1.5;
      const lanternY = -s * 0.88;
      const glowPulse = 0.6 + Math.sin(this.phase * 2) * 0.4;

      ctx.shadowColor = 'rgba(255, 220, 120, 0.5)';
      ctx.shadowBlur = 28 * glowPulse;
      ctx.fillStyle = `rgba(255, 230, 140, ${0.5 * glowPulse})`;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, s * 0.14 * (0.8 + glowPulse * 0.2), 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 14;
      ctx.fillStyle = `rgba(255, 245, 200, ${0.7 + glowPulse * 0.3})`;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, s * 0.07, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;

      const finSwing = Math.sin(this.finPhase) * 0.15;
      ctx.strokeStyle = 'rgba(150, 160, 190, 0.35)';
      ctx.lineWidth = 0.9;

      ctx.beginPath();
      ctx.moveTo(s * 0.10, s * 0.05);
      ctx.quadraticCurveTo(
        -s * 0.05 + finSwing * s,
        s * 0.22,
        s * 0.05,
        s * 0.32
      );
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(s * 0.15, s * 0.08);
      ctx.quadraticCurveTo(
        s * 0.30 - finSwing * s * 0.5,
        s * 0.25,
        s * 0.20,
        s * 0.30
      );
      ctx.stroke();

      const tailWag = Math.sin(this.finPhase * 0.7) * 0.2;
      ctx.strokeStyle = 'rgba(150, 160, 190, 0.4)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.30);
      ctx.quadraticCurveTo(
        -s * 0.80 + tailWag * s,
        s * 0.38,
        -s * 0.72,
        s * 0.18
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.30);
      ctx.quadraticCurveTo(
        -s * 0.78 + tailWag * s,
        s * 0.22,
        -s * 0.68,
        s * 0.08
      );
      ctx.stroke();

      ctx.fillStyle = 'rgba(140, 150, 180, 0.2)';
      const spots = [
        [s * 0.35, -s * 0.10, s * 0.025],
        [s * 0.50, s * 0.05, s * 0.02],
        [s * 0.25, s * 0.15, s * 0.018],
        [s * 0.60, -s * 0.05, s * 0.022],
      ];
      for (const [sx, sy, sr] of spots) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
  const anglerfish = Array.from({length: 1}, () => new Anglerfish());

  // ===================== FISH =====================
  function drawOutlineFish(ctx, x, y, angle, size, color, isRed, glowIntensity) {
    const s = size;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (isRed || glowIntensity > 0) {
      ctx.shadowColor = isRed ? color : 'rgba(200,220,240,0.6)';
      ctx.shadowBlur = isRed ? 14 : glowIntensity * 20;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = isRed ? 1.6 : 1.2;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(s * 0.9, 0);
    ctx.bezierCurveTo(s * 0.4, -s * 0.48, -s * 0.45, -s * 0.48, -s * 0.8, -s * 0.18);
    ctx.bezierCurveTo(-s * 0.95, 0, -s * 0.95, 0, -s * 0.8, s * 0.18);
    ctx.bezierCurveTo(-s * 0.45, s * 0.48, s * 0.4, s * 0.48, s * 0.9, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-s * 0.78, -s * 0.1);
    ctx.lineTo(-s * 1.18, -s * 0.42);
    ctx.moveTo(-s * 0.78, s * 0.1);
    ctx.lineTo(-s * 1.18, s * 0.42);
    ctx.moveTo(-s * 0.8, 0);
    ctx.lineTo(-s * 1.05, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-s * 0.05, -s * 0.4);
    ctx.quadraticCurveTo(-s * 0.28, -s * 0.68, -s * 0.45, -s * 0.38);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(s * 0.08, s * 0.16);
    ctx.quadraticCurveTo(-s * 0.18, s * 0.52, -s * 0.28, s * 0.24);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s * 0.42, -s * 0.1, s * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isRed ? 'rgba(255,200,200,0.8)' : 'rgba(200,210,220,0.7)';
    ctx.beginPath();
    ctx.arc(s * 0.44, -s * 0.13, s * 0.035, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  class Fish {
    constructor(isRed) {
      this.isRed = isRed;
      this.foodEaten = 0;
      this.growthLevel = 0;
      this.init();
    }
    init() {
      const spawn = randomSpawn();
      this.x = spawn.x; this.y = spawn.y;
      this.vx = spawn.vx; this.vy = spawn.vy;
      this.baseSize = 13;
      this.size = this.baseSize;
      this.maxSpeed = rand(1.4, 2.4);
      this.neighborDist = rand(80, 130);
      this.wanderPhase = rand(0, Math.PI * 2);
    }
    eat() {
      this.foodEaten++;
      if (!this.isRed) {
        if (this.foodEaten === 5) {
          this.growthLevel = 1;
          this.baseSize *= 2;
          this.size = this.baseSize;
        } else if (this.foodEaten === 10) {
          this.isRed = true;
          this.growthLevel = 0;
          this.baseSize = 13;
          this.size = 13;
          this.foodEaten = 0;
        }
      } else {
        if (this.foodEaten === 5) {
          this.growthLevel = 1;
          this.baseSize *= 2;
          this.size = this.baseSize;
        }
      }
      this.vx *= 1.15; this.vy *= 1.15;
    }
    update(fishes, speedMul, sizeMul) {
      let sepX=0, sepY=0, aliX=0, aliY=0, cohX=0, cohY=0;
      let sepCount=0, aliCount=0, cohCount=0;

      const mySize = this.baseSize * sizeMul;
      const perception = this.neighborDist * sizeMul;

      for (const other of fishes) {
        if (other === this) continue;
        const d = dist(this, other);
        const otherSize = other.baseSize * sizeMul;
        const avgSize = (mySize + otherSize) * 0.5;
        const desiredGap = avgSize * 1.5;

        if (d > 0 && d < desiredGap * 2.0) {
          const closeness = desiredGap / Math.max(d, 1);
          const push = Math.pow(closeness, 2);
          sepX += (this.x - other.x) / d * push;
          sepY += (this.y - other.y) / d * push;
          sepCount++;
        }
        if (!this.isRed && d > 0 && d < perception) {
          aliX += other.vx; aliY += other.vy; aliCount++;
          cohX += other.x; cohY += other.y; cohCount++;
        }
      }

      let ax = 0, ay = 0;
      if (sepCount > 0) { ax += (sepX/sepCount)*0.7; ay += (sepY/sepCount)*0.7; }

      for (const other of fishes) {
        if (other === this) continue;
        const d = dist(this, other);
        const otherSize = other.baseSize * sizeMul;
        const avgSize = (mySize + otherSize) * 0.5;
        const hardMin = avgSize * 1.3;
        if (d > 0 && d < hardMin) {
          const overlap = hardMin - d;
          const nx = (this.x - other.x)/d;
          const ny = (this.y - other.y)/d;
          this.x += nx * overlap * 0.6;
          this.y += ny * overlap * 0.6;
        }
      }

      if (!this.isRed) {
        if (aliCount > 0) {
          ax += ((aliX/aliCount)-this.vx)*0.035;
          ay += ((aliY/aliCount)-this.vy)*0.035;
        }
        if (cohCount > 0) {
          ax += ((cohX/cohCount)-this.x)*0.0035;
          ay += ((cohY/cohCount)-this.y)*0.0035;
        }
      }

      if (mouse.active) {
        const d = dist(this, mouse);
        const avoidR = 140 * sizeMul;
        if (d < avoidR && d > 0) {
          const f = (avoidR - d)/avoidR;
          ax += (this.x - mouse.x)/d * f * 1.0;
          ay += (this.y - mouse.y)/d * f * 1.0;
        }
      }

      // Seaweed and rocks always enabled
      for (const sw of seaweeds) {
        const f = sw.avoidForce(this.x, this.y);
        ax += f.x; ay += f.y;
      }
      {
        const f = rockAvoidForce(this.x, this.y);
        ax += f.x; ay += f.y;
      }

      if (isFeedModeActive()) {
        const f = foodSeekForce(this.x, this.y);
        ax += f.x; ay += f.y;
        for (let i = foods.length - 1; i >= 0; i--) {
          if (Math.hypot(this.x - foods[i].x, this.y - foods[i].y) < 12 * sizeMul * (this.growthLevel + 1)) {
            foods.splice(i, 1);
            this.eat();
            break;
          }
        }
      }

      if (toggles.ripple.checked) {
        const f = rippleFleeForce(this.x, this.y);
        ax += f.x; ay += f.y;
      }

      if (this.isRed) {
        let avgVx=0, avgVy=0, count=0;
        for (const other of fishes) {
          if (!other.isRed) { avgVx += other.vx; avgVy += other.vy; count++; }
        }
        if (count > 0) {
          avgVx /= count; avgVy /= count;
          ax += (-avgVx*1.5 - this.vx)*0.05;
          ay += (-avgVy*1.5 - this.vy)*0.05;
        }
        this.wanderPhase += 0.02;
        ax += Math.sin(this.wanderPhase)*0.02;
        ay += Math.cos(this.wanderPhase*0.6)*0.02;
      } else {
        this.wanderPhase += 0.015;
        ax += Math.sin(this.wanderPhase)*0.015;
        ay += Math.cos(this.wanderPhase*0.7)*0.015;
      }

      this.vx += ax; this.vy += ay;
      const speed = Math.hypot(this.vx, this.vy);
      const limit = this.maxSpeed * speedMul;
      if (speed > limit) { this.vx = (this.vx/speed)*limit; this.vy = (this.vy/speed)*limit; }
      if (speed < 0.3*speedMul) {
        const a = Math.atan2(this.vy, this.vx) || 0;
        this.vx = Math.cos(a)*0.3*speedMul;
        this.vy = Math.sin(a)*0.3*speedMul;
      }

      this.x += this.vx * speedMul; this.y += this.vy * speedMul;
      const m = 60;
      if (this.x < -m) this.x = W + m;
      if (this.x > W + m) this.x = -m;
      if (this.y < -m) this.y = H + m;
      if (this.y > H + m) this.y = -m;
    }
    draw(ctx, sizeMul) {
      const angle = Math.atan2(this.vy, this.vx);
      const s = this.baseSize * sizeMul;
      const color = this.isRed ? '#e10600' : '#4a5a6e';
      const glow = this.growthLevel;
      drawOutlineFish(ctx, this.x, this.y, angle, s, color, this.isRed, glow);
    }
  }

  let fishes = [];
  function setFishCount(n) {
    const target = clamp(Math.round(n), 10, 150);
    const red = fishes.filter(f => f.isRed);
    const black = fishes.filter(f => !f.isRed);
    while (black.length < target) { const f = new Fish(false); black.push(f); }
    if (black.length > target) black.length = target;
    fishes = [...black, ...red];
  }
  for (let i = 0; i < 18; i++) fishes.push(new Fish(false));
  fishes.push(new Fish(true));

  // ===================== BUBBLES =====================
  const bubbles = Array.from({ length: 20 }, () => ({
    x: rand(0, W), y: rand(0, H), r: rand(1.2, 3.5),
    spd: rand(0.2, 0.8), w: rand(0, Math.PI*2), ws: rand(0.8, 2.2)
  }));
  function drawBubbles() {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (const b of bubbles) {
      b.y -= b.spd; b.w += b.ws*0.016;
      const x = b.x + Math.sin(b.w)*10;
      if (b.y < -10) { b.y = H+10; b.x = rand(0,W); }
      ctx.beginPath(); ctx.arc(x,b.y,b.r,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(x-b.r*0.25,b.y-b.r*0.25,b.r*0.2,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
    }
  }

  // ===================== UI BINDING =====================
  let speedMul = 0.7, sizeMul = 0.7;
  const countIn = document.getElementById('count'), speedIn = document.getElementById('speed'), sizeIn = document.getElementById('size');
  const countVal = document.getElementById('countVal'), speedVal = document.getElementById('speedVal'), sizeVal = document.getElementById('sizeVal');
  countIn.addEventListener('input', e => { const v = parseInt(e.target.value,10); countVal.textContent=v; setFishCount(v); });
  speedIn.addEventListener('input', e => { speedMul = parseFloat(e.target.value); speedVal.textContent = speedMul.toFixed(1); });
  sizeIn.addEventListener('input', e => { sizeMul = parseFloat(e.target.value); sizeVal.textContent = sizeMul.toFixed(1); });

  // ===================== MAIN LOOP =====================
  function frame() {
    ctx.clearRect(0,0,W,H);
    const t = performance.now();

    // Environment features always ON
    drawLightRays(t);
    drawRocks();
    for (const sw of seaweeds) sw.draw(t * 0.001);

    if (toggles.whale.checked) {
      whale.update();
      whale.draw(t);
    }

    updateFood();
    if (foods.length > 0 || isFeedModeActive()) drawFood();
    updateRipples();
    if (toggles.ripple.checked) drawRipples();
    updateRain();
    if (rainMode) drawRain();

    if (toggles.penguin.checked) {
      for (const p of penguins) {
        p.update();
        p.draw();
      }
    }

    if (toggles.puffer.checked) {
      // 各タイプの画面内カウント
      let blueVisible = 0, yellowVisible = 0, redVisible = 0, normalVisible = 0;
      for (const pf of pufferfish) {
        pf.update();
        const inView = pf.x > -80 && pf.x < W + 80 && pf.y > -80 && pf.y < H + 80;
        if (pf.isBlue && inView) blueVisible++;
        else if (pf.isYellow && inView) yellowVisible++;
        else if (pf.isRed && inView) redVisible++;
        else if (!pf.isBlue && !pf.isYellow && !pf.isRed && inView) normalVisible++;
      }
      // 青を1匹維持
      if (blueVisible < 1) {
        const candidate = pufferfish.find(pf => !pf.isBlue && !pf.isYellow && !pf.isRed && (pf.x < -80 || pf.x > W + 80 || pf.y < -80 || pf.y > H + 80));
        if (candidate) {
          candidate.isBlue = true;
          candidate.isYellow = false;
          candidate.isRed = false;
          candidate.x = rand(80, W - 80);
          candidate.y = rand(80, H - 80);
        }
      }
      // 黄を1匹維持
      if (yellowVisible < 1) {
        const candidate = pufferfish.find(pf => !pf.isBlue && !pf.isYellow && !pf.isRed && (pf.x < -80 || pf.x > W + 80 || pf.y < -80 || pf.y > H + 80));
        if (candidate) {
          candidate.isBlue = false;
          candidate.isYellow = true;
          candidate.isRed = false;
          candidate.x = rand(80, W - 80);
          candidate.y = rand(80, H - 80);
        }
      }
      // 赤を1匹維持
      if (redVisible < 1) {
        const candidate = pufferfish.find(pf => !pf.isBlue && !pf.isYellow && !pf.isRed && (pf.x < -80 || pf.x > W + 80 || pf.y < -80 || pf.y > H + 80));
        if (candidate) {
          candidate.isBlue = false;
          candidate.isYellow = false;
          candidate.isRed = true;
          candidate.x = rand(80, W - 80);
          candidate.y = rand(80, H - 80);
        }
      }
      // 通常を2匹維持
      if (normalVisible < 2) {
        const needed = 2 - normalVisible;
        let changed = 0;
        for (const pf of pufferfish) {
          if (!pf.isBlue && !pf.isYellow && !pf.isRed && (pf.x < -80 || pf.x > W + 80 || pf.y < -80 || pf.y > H + 80)) {
            pf.isBlue = false;
            pf.isYellow = false;
            pf.isRed = false;
            pf.x = rand(80, W - 80);
            pf.y = rand(80, H - 80);
            changed++;
            if (changed >= needed) break;
          }
        }
      }
      for (const pf of pufferfish) {
        pf.draw();
      }
    }

    if (toggles.angler.checked) {
      for (const af of anglerfish) {
        af.update();
        af.draw();
      }
    }

    for (const f of fishes) f.update(fishes, speedMul, sizeMul);
    for (const f of fishes) f.draw(ctx, sizeMul);

    drawBubbles();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// Relax modal functions (global scope for onclick handlers)
function openRelaxModal() {
  document.getElementById('relaxModalOverlay').classList.add('open');
}
function closeRelaxModal() {
  document.getElementById('relaxModalOverlay').classList.remove('open');
}
document.getElementById('relaxModalOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeRelaxModal();
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeRelaxModal();
});
window.addEventListener('message', function(e) {
  if (e.data === 'closeRelaxModal') {
    closeRelaxModal();
  }
});

// Blue Puffer modal functions
function openBluePufferModal() {
  document.getElementById('bluePufferModalOverlay').classList.add('open');
}
function closeBluePufferModal() {
  document.getElementById('bluePufferModalOverlay').classList.remove('open');
}
document.getElementById('bluePufferModalOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeBluePufferModal();
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeBluePufferModal();
});

// ===================== CALENDAR =====================
// Global calendar toggle (called from blue pufferfish tap)
window.toggleCalendarDisplay = function() {
  const calToggle = document.getElementById('toggleCalendar');
  const calDisplay = document.getElementById('calendarDisplay');
  if (calToggle && calDisplay) {
    calToggle.checked = !calToggle.checked;
    if (calToggle.checked) {
      calDisplay.style.display = 'block';
      // Trigger render if renderCalendar exists
      if (typeof renderCalendar === 'function') renderCalendar();
    } else {
      calDisplay.style.display = 'none';
    }
  }
};

// ===================== CALENDAR =====================
(function() {
  const JP_HOLIDAYS = {
    '2024-01-01':'元日','2024-01-08':'成人の日','2024-02-11':'建国記念の日','2024-02-12':'振替休日',
    '2024-02-23':'天皇誕生日','2024-03-20':'春分の日','2024-04-29':'昭和の日','2024-05-03':'憲法記念日',
    '2024-05-04':'みどりの日','2024-05-05':'こどもの日','2024-05-06':'振替休日','2024-07-15':'海の日',
    '2024-08-10':'山の日','2024-08-11':'振替休日','2024-09-16':'敬老の日','2024-09-22':'秋分の日',
    '2024-09-23':'振替休日','2024-10-14':'スポーツの日','2024-11-03':'文化の日','2024-11-04':'振替休日',
    '2024-11-23':'勤労感謝の日','2024-12-31':'大晦日休日?',
    '2025-01-01':'元日','2025-01-13':'成人の日','2025-02-11':'建国記念の日','2025-02-23':'天皇誕生日',
    '2025-02-24':'振替休日','2025-03-20':'春分の日','2025-04-29':'昭和の日','2025-05-03':'憲法記念日',
    '2025-05-04':'みどりの日','2025-05-05':'こどもの日','2025-05-06':'振替休日','2025-07-21':'海の日',
    '2025-08-11':'山の日','2025-09-15':'敬老の日','2025-09-23':'秋分の日','2025-10-13':'スポーツの日',
    '2025-11-03':'文化の日','2025-11-23':'勤労感謝の日','2025-11-24':'振替休日',
    '2026-01-01':'元日','2026-01-12':'成人の日','2026-02-11':'建国記念の日','2026-02-23':'天皇誕生日',
    '2026-03-20':'春分の日','2026-04-29':'昭和の日','2026-05-03':'憲法記念日','2026-05-04':'みどりの日',
    '2026-05-05':'こどもの日','2026-05-06':'振替休日','2026-07-20':'海の日','2026-08-11':'山の日',
    '2026-09-21':'敬老の日','2026-09-22':'国民の休日','2026-09-23':'秋分の日','2026-10-12':'スポーツの日',
    '2026-11-03':'文化の日','2026-11-23':'勤労感謝の日',
    '2027-01-01':'元日','2027-01-11':'成人の日','2027-02-11':'建国記念の日','2027-02-23':'天皇誕生日',
    '2027-03-20':'春分の日','2027-03-21':'振替休日','2027-04-29':'昭和の日','2027-05-03':'憲法記念日',
    '2027-05-04':'みどりの日','2027-05-05':'こどもの日','2027-07-19':'海の日','2027-08-11':'山の日',
    '2027-09-20':'敬老の日','2027-09-23':'秋分の日','2027-10-11':'スポーツの日','2027-11-03':'文化の日',
    '2027-11-23':'勤労感謝の日',
    '2028-01-01':'元日','2028-01-10':'成人の日','2028-02-11':'建国記念の日','2028-02-23':'天皇誕生日',
    '2028-03-20':'春分の日','2028-04-29':'昭和の日','2028-05-03':'憲法記念日','2028-05-04':'みどりの日',
    '2028-05-05':'こどもの日','2028-07-17':'海の日','2028-08-11':'山の日','2028-09-18':'敬老の日',
    '2028-09-22':'秋分の日','2028-10-09':'スポーツの日','2028-11-03':'文化の日','2028-11-23':'勤労感謝の日'
  };

  function isHoliday(d) {
    const key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    return JP_HOLIDAYS[key] || null;
  }

  function renderCalendar() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startWeekday = firstDay.getDay();
    const totalDays = lastDay.getDate();
    const prevLastDay = new Date(year, month, 0).getDate();

    const header = document.getElementById('calHeader');
    const grid = document.getElementById('calGrid');
    if (!header || !grid) return;

    header.textContent = year + '  ' + (month + 1);
    grid.innerHTML = '';

    const weekdays = ['S','M','T','W','T','F','S'];
    weekdays.forEach((w, i) => {
      const el = document.createElement('div');
      el.className = 'cal-weekday';
      el.textContent = w;
      if (i === 0) el.style.color = '#ee7673';
      if (i === 6) el.style.color = '#60bfff';
      grid.appendChild(el);
    });

    // previous month padding
    for (let i = 0; i < startWeekday; i++) {
      const dayNum = prevLastDay - startWeekday + 1 + i;
      const el = document.createElement('div');
      el.className = 'cal-cell other';
      el.textContent = dayNum;
      grid.appendChild(el);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(year, month, d);
      const wd = dateObj.getDay();
      const holiday = isHoliday(dateObj);
      const isToday = d === now.getDate();
      const el = document.createElement('div');
      el.className = 'cal-cell';
      el.textContent = d;
      if (wd === 0 || holiday) el.classList.add('sun');
      if (wd === 6 && !holiday) el.classList.add('sat');
      if (holiday) el.classList.add('holiday');
      if (isToday) el.classList.add('today');
      grid.appendChild(el);
    }

    // next month padding to fill grid
    const remaining = (7 - ((startWeekday + totalDays) % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const el = document.createElement('div');
      el.className = 'cal-cell other';
      el.textContent = i;
      grid.appendChild(el);
    }
  }

  const calDisplay = document.getElementById('calendarDisplay');
  const calToggle = document.getElementById('toggleCalendar');

  function updateCalendarVisibility() {
    if (calToggle && calToggle.checked) {
      calDisplay.style.display = 'block';
      renderCalendar();
    } else {
      calDisplay.style.display = 'none';
    }
  }

  // Expose renderCalendar globally so toggleCalendarDisplay can call it
  window.renderCalendar = renderCalendar;

  if (calToggle) {
    calToggle.addEventListener('change', updateCalendarVisibility);
    updateCalendarVisibility();
  }
})();

// ===================== CLOCK =====================
(function() {
  const clockDisplay = document.getElementById('clockDisplay');
  const clockToggle = document.getElementById('toggleClock');

  function updateClock() {
    if (!clockDisplay) return;
    const now = new Date();
    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, '0');
    clockDisplay.textContent = h + ':' + m;
  }

  function updateClockVisibility() {
    if (clockToggle && clockToggle.checked) {
      clockDisplay.style.display = 'block';
      updateClock();
    } else {
      clockDisplay.style.display = 'none';
    }
  }

  if (clockToggle) {
    clockToggle.addEventListener('change', updateClockVisibility);
    updateClockVisibility();
  }

  setInterval(updateClock, 1000);
  updateClock();
})();

// ===================== TODO & AUTH =====================
(function() {
  const TODO_UID_KEY = 'sa_todo_uid';
  const TODO_PASS_KEY = 'sa_todo_pass';
  const TODO_DATA_KEY = 'sa_todo_data';

  function getOrCreateUID() {
    let uid = localStorage.getItem(TODO_UID_KEY);
    if (!uid) {
      uid = 'u_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem(TODO_UID_KEY, uid);
    }
    return uid;
  }

  function getPassphrase() {
    return localStorage.getItem(TODO_PASS_KEY);
  }

  function setPassphrase(pp) {
    localStorage.setItem(TODO_PASS_KEY, pp);
  }

  function getTodoData() {
    try {
      const raw = localStorage.getItem(TODO_DATA_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch(e) { return []; }
  }

  function saveTodoData(data) {
    localStorage.setItem(TODO_DATA_KEY, JSON.stringify(data));
  }

  const todoPanel = document.getElementById('todoPanel');
  const todoList = document.getElementById('todoList');
  const todoInput = document.getElementById('todoInput');
  const todoAddBtn = document.getElementById('todoAddBtn');
  const todoToggle = document.getElementById('toggleTodo');
  const authModal = document.getElementById('authModalOverlay');
  const authInput = document.getElementById('authInput');
  const authError = document.getElementById('authError');
  const authTitle = document.getElementById('authTitle');
  const authDesc = document.getElementById('authDesc');
  const authOkBtn = document.getElementById('authOkBtn');

  let authMode = 'set'; // 'set' or 'verify'
  let authResolved = false;
  let authCallback = null;

  function renderTodos() {
    if (!todoList) return;
    const data = getTodoData();
    todoList.innerHTML = '';
    if (data.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'color:var(--muted);font-size:0.78rem;text-align:center;padding:0.6rem 0;';
      empty.textContent = 'タスクがありません';
      todoList.appendChild(empty);
      return;
    }
    data.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'todo-item' + (item.done ? ' done' : '');
      row.innerHTML = '<input type="checkbox" ' + (item.done ? 'checked' : '') + '>' +
        '<span></span><button>🗑</button>';
      row.querySelector('span').textContent = item.text;
      row.querySelector('input').addEventListener('change', () => {
        item.done = !item.done;
        saveTodoData(data);
        renderTodos();
      });
      row.querySelector('button').addEventListener('click', () => {
        data.splice(idx, 1);
        saveTodoData(data);
        renderTodos();
      });
      todoList.appendChild(row);
    });
  }

  function addTodo() {
    const text = todoInput.value.trim();
    if (!text) return;
    const data = getTodoData();
    data.push({ id: Date.now(), text, done: false });
    saveTodoData(data);
    todoInput.value = '';
    renderTodos();
  }

  if (todoAddBtn) todoAddBtn.addEventListener('click', addTodo);
  if (todoInput) todoInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTodo(); });

  function openAuthModal(mode, callback) {
    authMode = mode;
    authResolved = false;
    authCallback = callback;
    authInput.value = '';
    authError.textContent = '';
    if (mode === 'set') {
      authTitle.textContent = 'あいことばを設定';
      authDesc.textContent = 'ToDoリストを保護するためのあいことばを設定してください。';
      authOkBtn.textContent = '設定';
    } else {
      authTitle.textContent = 'あいことばを入力';
      authDesc.textContent = 'ToDoリストを表示するにはあいことばを入力してください。';
      authOkBtn.textContent = '確認';
    }
    authModal.classList.add('open');
    setTimeout(() => authInput.focus(), 100);
  }

  window.submitAuth = function() {
    const val = authInput.value.trim();
    if (!val) {
      authError.textContent = 'あいことばを入力してください。';
      return;
    }
    if (authMode === 'set') {
      setPassphrase(val);
      authModal.classList.remove('open');
      if (authCallback) authCallback(true);
    } else {
      const stored = getPassphrase();
      if (stored === val) {
        authModal.classList.remove('open');
        if (authCallback) authCallback(true);
      } else {
        authError.textContent = 'あいことばが一致しません。';
      }
    }
  };

  window.cancelAuth = function() {
    authModal.classList.remove('open');
    if (authCallback) authCallback(false);
    // Revert toggle if cancelled
    if (todoToggle) todoToggle.checked = false;
  };

  if (authInput) {
    authInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') submitAuth();
      if (e.key === 'Escape') cancelAuth();
    });
  }

  function ensureTodoAccess(callback) {
    getOrCreateUID();
    const pass = getPassphrase();
    if (!pass) {
      openAuthModal('set', callback);
    } else {
      openAuthModal('verify', callback);
    }
  }

  function updateTodoVisibility() {
    if (todoToggle && todoToggle.checked) {
      todoPanel.style.display = 'flex';
      renderTodos();
    } else {
      todoPanel.style.display = 'none';
    }
  }

  if (todoToggle) {
    todoToggle.addEventListener('change', updateTodoVisibility);
  }

  window.closeTodoPanel = function() {
    todoPanel.style.display = 'none';
    if (todoToggle) todoToggle.checked = false;
  };
})();

// Red Pufferfish URL Modal functions
function openRedPufferModal() {
  document.getElementById('redPufferModalOverlay').classList.add('open');
}
function closeRedPufferModal() {
  document.getElementById('redPufferModalOverlay').classList.remove('open');
}
document.getElementById('redPufferModalOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeRedPufferModal();
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeRedPufferModal();
});
