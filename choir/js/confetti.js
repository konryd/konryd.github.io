(function (global) {
  'use strict';

  const COLORS = [
    '#14B8A6',
    '#FFC800',
    '#1CB0F6',
    '#FF9600',
    '#F46055',
    '#FF4B4B',
    '#2DD4BF'
  ];

  let animFrameId = null;
  let particles = [];
  let canvasEl = null;
  let ctx = null;
  let width = 0;
  let height = 0;

  function resize() {
    if (!canvasEl) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = canvasEl.clientWidth || global.innerWidth;
    height = canvasEl.clientHeight || global.innerHeight;
    canvasEl.width = Math.floor(width * dpr);
    canvasEl.height = Math.floor(height * dpr);
    ctx = canvasEl.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function spawnBurst(originX, originY, count, spreadAngle, baseAngle, speedMin, speedMax) {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spreadAngle;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 7,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.25 ? 'circle' : 'rect',
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.24,
        gravity: 0.22 + Math.random() * 0.12,
        drag: 0.985,
        opacity: 1,
        life: 0,
        maxLife: 110 + Math.random() * 70
      });
    }
  }

  function tick() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += 1;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotationSpeed;

      const remaining = 1 - p.life / p.maxLife;
      p.opacity = remaining < 0.25 ? Math.max(0, remaining / 0.25) : 1;

      if (p.life >= p.maxLife || p.y > height + 40) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      animFrameId = global.requestAnimationFrame(tick);
    } else {
      animFrameId = null;
    }
  }

  function start(canvas) {
    stop();
    canvasEl = canvas;
    if (!canvasEl) return;
    resize();

    // Two energetic side cannons + center celebration burst
    spawnBurst(width * 0.15, height * 0.52, 42, 0.85, -Math.PI / 3, 7, 15);
    spawnBurst(width * 0.85, height * 0.52, 42, 0.85, -2 * Math.PI / 3, 7, 15);
    spawnBurst(width * 0.5, height * 0.32, 48, Math.PI * 1.4, -Math.PI / 2, 4, 12);

    // Delayed second shimmer wave
    setTimeout(() => {
      if (!canvasEl) return;
      spawnBurst(width * 0.3, height * 0.18, 28, Math.PI, Math.PI / 2, 2, 7);
      spawnBurst(width * 0.7, height * 0.18, 28, Math.PI, Math.PI / 2, 2, 7);
      if (!animFrameId) {
        animFrameId = global.requestAnimationFrame(tick);
      }
    }, 380);

    animFrameId = global.requestAnimationFrame(tick);
  }

  function stop() {
    if (animFrameId) {
      global.cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    particles = [];
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
    }
  }

  global.addEventListener('resize', resize);

  global.ChoirConfetti = {
    start,
    stop
  };
})(window);
