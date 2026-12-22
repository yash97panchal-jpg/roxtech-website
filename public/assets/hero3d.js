/* RoxTech 3D Hero: Pointer parallax + Cyber 0 1 Binary Code Matrix Background Animation */
(function () {
  'use strict';

  var scene = document.getElementById('scene3d');
  if (!scene) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = scene.closest('.hero') || scene;
  var stage = scene.closest('.hero-brand-stage') || scene.parentElement;
  var touchTarget = stage.querySelector('.rox-hero-drag-zone');
  var drag = null;
  var frame = 0, lastFrame = 0;
  var x = 0, y = 0, targetX = 0, targetY = 0;

  function tilt(mx, my) {
    targetX = mx;
    targetY = my;
    if (!frame) frame = requestAnimationFrame(applyTilt);
  }

  function applyTilt(now) {
    var elapsed = lastFrame ? Math.min(40, now - lastFrame) : 16;
    var blend = 1 - Math.exp(-elapsed / 78);
    lastFrame = now;
    x += (targetX - x) * blend;
    y += (targetY - y) * blend;
    var settled = Math.abs(targetX - x) < .005 && Math.abs(targetY - y) < .005;
    if (settled) { x = targetX; y = targetY; }
    scene.style.setProperty('--mx', x.toFixed(3));
    scene.style.setProperty('--my', y.toFixed(3));
    frame = settled ? 0 : requestAnimationFrame(applyTilt);
    if (settled) lastFrame = 0;
  }

  function clamp(value, limit) {
    return Math.min(limit, Math.max(-limit, value));
  }

  if (!reduce) {
    hero.addEventListener('pointermove', function (event) {
      if (event.pointerType !== 'mouse' || drag) return;
      var bounds = hero.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      tilt(
        clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, 1),
        clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, 1)
      );
    }, { passive: true });

    hero.addEventListener('pointerleave', function (event) {
      if (event.pointerType === 'mouse' && !drag) tilt(0, 0);
    });

    if (touchTarget) {
      touchTarget.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' || event.isPrimary === false || drag) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        touchTarget.setPointerCapture(event.pointerId);
      });

      touchTarget.addEventListener('pointermove', function (event) {
        if (!drag || drag.id !== event.pointerId) return;
        tilt(clamp((event.clientX - drag.x) / 42, 2.4), clamp((event.clientY - drag.y) / 28, 3.2));
      }, { passive: true });

      function endDrag(event) {
        if (!drag || drag.id !== event.pointerId) return;
        drag = null;
        tilt(0, 0);
      }

      for (var type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        touchTarget.addEventListener(type, endDrag);
      }
    }
  }

  // 2. Periodic Live Bit-Flipping for 3D Binary Wall
  var bitElements = scene.querySelectorAll('.scene-binary-wall i');
  if (!reduce && bitElements.length > 0) {
    setInterval(function () {
      if (document.hidden || isVisible === false) return;
      var count = Math.min(4, Math.floor(bitElements.length * 0.08) + 1);
      for (var k = 0; k < count; k++) {
        var idx = Math.floor(Math.random() * bitElements.length);
        var el = bitElements[idx];
        if (el) {
          el.textContent = el.textContent === '0' ? '1' : '0';
          el.style.color = '#e0f2fe';
          el.style.textShadow = '0 0 12px #38bdf8';
          setTimeout((function (target) {
            return function () {
              target.style.color = '';
              target.style.textShadow = '';
            };
          })(el), 350);
        }
      }
    }, 450);
  }

  // 3. High-Performance 0 1 Binary Code Matrix Canvas Background
  var canvas = document.getElementById('heroBinaryCanvas');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var width = 0, height = 0, dpr = 1;
  var columns = [];
  var isVisible = true;
  var animFrameId = null;

  var FONT_SIZE = 14;
  var CHAR_POOL = ['0', '1'];
  // Reuse rasterized glyphs: avoid expensive blur/text rasterization on every frame.
  // Keep the same font, opacity, glow, spacing, velocity and frame cadence.
  var glyphs = new Map();
  var glyphSize = 64;
  var glyphAnchorX = 32, glyphAnchorY = 40;
  var glyphFont = '600 ' + FONT_SIZE + 'px "JetBrains Mono", Consolas, "Courier New", monospace';

  function glyph(bit, color, shadowColor, shadowBlur) {
    var key = bit + '|' + color + '|' + shadowColor + '|' + shadowBlur;
    if (glyphs.has(key)) return glyphs.get(key);
    var sprite = document.createElement('canvas');
    sprite.width = sprite.height = Math.ceil(glyphSize * dpr);
    var paint = sprite.getContext('2d');
    if (!paint) return null;
    paint.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint.font = glyphFont;
    paint.textAlign = 'center';
    paint.textBaseline = 'alphabetic';
    paint.fillStyle = color;
    paint.shadowColor = shadowColor;
    paint.shadowBlur = shadowBlur;
    paint.fillText(bit, glyphAnchorX, glyphAnchorY);
    glyphs.set(key, sprite);
    return sprite;
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { glyphs.clear(); });
  }

  function initColumns() {
    var colCount = Math.max(1, Math.floor(width / 17));
    columns = [];
    for (var i = 0; i < colCount; i++) {
      var len = Math.ceil(height / (FONT_SIZE + 2)) + 4;
      var chars = [];
      for (var j = 0; j < len; j++) {
        chars.push(CHAR_POOL[(i + j) % 2]);
      }
      columns.push({
        x: i * 17 + 8.5,
        y: Math.random() * (FONT_SIZE + 2) + height,
        speed: Math.random() * 0.12 + 0.22,
        chars: chars,
        nextShift: 0,
        shiftInterval: 800 + Math.random() * 300
      });
    }
  }

  function resizeCanvas() {
    var rect = stage ? stage.getBoundingClientRect() : canvas.getBoundingClientRect();
    width = rect.width || 480;
    height = rect.height || 480;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    glyphs.clear();
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initColumns();
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });
  resizeCanvas();

  // Animation Loop
  var previousTime = 0;
  var lastPaint = 0;
  var mobileMotion = window.matchMedia('(max-width: 760px)');
  function renderBinaryMatrix(time) {
    if (!isVisible || document.hidden) {
      previousTime = 0;
      lastPaint = 0;
      animFrameId = null;
      return;
    }

    // Keep continuous motion while avoiding redundant high-refresh-rate canvas paints.
    var interval = mobileMotion.matches ? 1000 / 30 : 1000 / 60;
    if (lastPaint && time - lastPaint < interval - 1) {
      animFrameId = requestAnimationFrame(renderBinaryMatrix);
      return;
    }
    lastPaint = time;
    var delta = previousTime ? Math.min(64, time - previousTime) / 16.667 : 1;
    previousTime = time;
    ctx.clearRect(0, 0, width, height);

    // Subtle parallax shift matching cursor movement
    ctx.save();
    var pX = x * -12;
    var pY = y * -8;
    ctx.translate(pX, pY);

    ctx.font = glyphFont;
    ctx.textAlign = 'center';

    for (var i = 0; i < columns.length; i++) {
      var col = columns[i];
      col.y = height + ((col.y - height + col.speed * delta) % (FONT_SIZE + 2));

      // Advance the alternating sequence at a steady rate across refresh rates.
      if (time >= col.nextShift) {
        var lastBit = col.chars[col.chars.length - 1];
        col.chars.shift();
        col.chars.push(lastBit === '0' ? '1' : '0');
        col.nextShift = time + col.shiftInterval;
      }

      for (var j = 0; j < col.chars.length; j++) {
        var charY = col.y - (col.chars.length - 1 - j) * (FONT_SIZE + 2);

        if (charY < -20 || charY > height + 20) continue;

        var progress = 0.55 + 0.4 * Math.sin(j * 0.6 + i + time / 900); // 0 (tail) -> 1 (head)

        var color, shadowColor = 'transparent', shadowBlur = 0;
        if (j === col.chars.length - 1) {
          color = '#f0fdfa';
          shadowColor = '#38bdf8';
          shadowBlur = mobileMotion.matches ? 5 : 10;
        } else if (progress > 0.65) {
          color = 'rgba(56, 189, 248, ' + (0.45 + progress * 0.4).toFixed(2) + ')';
          shadowColor = 'rgba(56, 189, 248, 0.4)';
          shadowBlur = mobileMotion.matches ? 2 : 4;
        } else {
          color = 'rgba(30, 64, 175, ' + (0.12 + progress * 0.4).toFixed(2) + ')';
        }
        var sprite = glyph(col.chars[j], color, shadowColor, shadowBlur);
        if (sprite) {
          ctx.drawImage(sprite, col.x - glyphAnchorX, charY - glyphAnchorY,
            sprite.width / dpr, sprite.height / dpr);
        } else {
          ctx.fillStyle = color;
          ctx.shadowColor = shadowColor;
          ctx.shadowBlur = shadowBlur;
          ctx.fillText(col.chars[j], col.x, charY);
          ctx.shadowBlur = 0;
        }
      }

      // Reset column once entire stream travels past bottom
      if (col.y - col.chars.length * (FONT_SIZE + 2) > height) {
        col.y = Math.random() * -60 - 20;
        col.speed = Math.random() * 0.12 + 0.22;
      }
    }

    ctx.restore();
    animFrameId = requestAnimationFrame(renderBinaryMatrix);
  }

  // Observer to pause when not in view
  if ('IntersectionObserver' in window && stage) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        isVisible = entry.isIntersecting;
        if (!reduce && isVisible && !document.hidden && !animFrameId) {
          animFrameId = requestAnimationFrame(renderBinaryMatrix);
        }
      });
    }, { threshold: 0.1 });
    observer.observe(stage);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      animFrameId = null;
      previousTime = 0;
      lastPaint = 0;
    } else if (!reduce && isVisible && !animFrameId) {
      animFrameId = requestAnimationFrame(renderBinaryMatrix);
    }
  });

  if (!reduce) animFrameId = requestAnimationFrame(renderBinaryMatrix);
})();
