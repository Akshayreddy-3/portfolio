// Motion and small enhancements. The site reads and works without this file,
// and everything here is skipped when the visitor asks for reduced motion.
(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = window.requestAnimationFrame;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ---------------------------------------------------------- header ---
  var header = document.getElementById('site-header');
  var menu = document.getElementById('menu-btn');
  if (header && menu) {
    menu.addEventListener('click', function () {
      var open = header.classList.toggle('is-open');
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  if (header) {
    var lastY = window.scrollY;
    var onScroll = function () {
      var y = window.scrollY, d = y - lastY;
      header.classList.toggle('is-scrolled', y > 12);
      if (reduce || Math.abs(d) < 8) return;
      // The bar slides away while reading down and returns on the way up.
      if (!header.classList.contains('is-open')) header.classList.toggle('is-hidden', d > 0 && y > 520);
      lastY = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    header.addEventListener('focusin', function () { header.classList.remove('is-hidden'); });
  }

  // ------------------------- split headings into words for animation ---
  function splitWords(el) {
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text || el.children.length) return;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(' ').forEach(function (w, i, all) {
      var outer = document.createElement('span');
      var inner = document.createElement('span');
      outer.className = 'word';
      outer.setAttribute('aria-hidden', 'true');
      inner.textContent = w;
      inner.style.setProperty('--i', i);
      outer.appendChild(inner);
      el.appendChild(outer);
      if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
    });
    el.classList.add('words');
  }

  var lit = [];
  if (!reduce) {
    var heads = document.querySelectorAll('.hero .display, .page-head h1, .lit, .media-block__text h2, .statement p:first-child');
    [].forEach.call(heads, splitWords);
    // Headings at the top of the page rise in straight away. The timer is a
    // safety net for browsers that pause animation frames in background tabs.
    var go = function () {
      [].forEach.call(document.querySelectorAll('.hero .words, .page-head .words'), function (el) { el.classList.add('go'); });
    };
    raf(function () { raf(go); });
    setTimeout(go, 120);

    // Words light up one after another as the heading scrolls through view.
    [].forEach.call(document.querySelectorAll('.lit.words, .statement p.words'), function (el) {
      el.classList.add('is-lit');
      lit.push({ el: el, words: [].slice.call(el.querySelectorAll('.word')) });
    });
  }

  // ------------------------------------- reveal on scroll into view ---
  var items = [].slice.call(document.querySelectorAll('.reveal'));
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  }

  // ------------------ scroll-driven work: lit words and stacking cards ---
  var cards = [].slice.call(document.querySelectorAll('.stack__card'));
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    lit.forEach(function (h) {
      var r = h.el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      var p = clamp((vh * 0.9 - r.top) / (vh * 0.55), 0, 1);
      var n = h.words.length, at = p * (n + 2);
      h.words.forEach(function (w, i) { w.style.setProperty('--lit', clamp(at - i, 0, 1).toFixed(3)); });
    });
    // Each card shrinks back and dims as the next one slides over it.
    for (var i = 0; i < cards.length - 1; i++) {
      var me = cards[i].getBoundingClientRect();
      var next = cards[i + 1].getBoundingClientRect();
      var q = clamp(1 - (next.top - me.top) / me.height, 0, 1);
      cards[i].style.setProperty('--q', q.toFixed(3));
    }
  }
  function queue() { if (!ticking) { ticking = true; raf(update); } }
  if (lit.length || cards.length) {
    update();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
  }

  // --------------------------- tiles: a soft light follows the pointer ---
  if (!reduce && window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointermove', function (e) {
      var tile = e.target.closest && e.target.closest('.tile');
      if (!tile) return;
      var r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      tile.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  // ------------------------------- metric figures count up to value ---
  if (!reduce) {
    [].forEach.call(document.querySelectorAll('.metric__figure'), function (el) {
      var m = /^(\D*)(\d+)(.*)$/.exec(el.textContent.trim());
      if (!m) return;
      var end = parseInt(m[2], 10), t0 = 0, DUR = 1700, done = false;
      var finish = function () { done = true; el.textContent = m[1] + end + m[3]; };
      el.setAttribute('aria-label', el.textContent.trim());
      el.textContent = m[1] + '0' + m[3];
      function step(now) {
        if (done) return;
        if (!t0) t0 = now + 350;
        var k = clamp((now - t0) / DUR, 0, 1);
        el.textContent = m[1] + Math.round(end * (1 - Math.pow(1 - k, 4))) + m[3];
        if (k < 1) raf(step); else done = true;
      }
      raf(step);
      // Safety net: never leave a figure short of its real value.
      setTimeout(function () { if (!done) finish(); }, 3200);
    });
  }

  // ------------------- skills line speeds up while the page scrolls ---
  var track = document.querySelector('.marquee__track');
  if (track && track.getAnimations && !reduce) {
    var anim = track.getAnimations()[0];
    var sy = window.scrollY, rate = 1;
    if (anim) {
      (function tick() {
        var y = window.scrollY, v = Math.abs(y - sy);
        sy = y;
        rate += ((1 + Math.min(v * 0.09, 5)) - rate) * 0.07;
        anim.playbackRate = rate;
        raf(tick);
      })();
    }
  }

  // ------------------------------------------- draft preview button ---
  var pill = document.getElementById('draft-pill');
  if (pill) {
    pill.addEventListener('click', function () {
      var on = document.body.classList.toggle('show-tbs');
      pill.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  // ------------- Home hero: a bundle of light ribbons, drawn in code ---
  var canvas = document.getElementById('field');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var w = 0, h = 0, t = 0, loop = 0, visible = true;
  var LINES = 72;
  // Pointer, eased, bends the bundle slightly.
  var px = 0.5, py = 0.5, tx = 0.5, ty = 0.5;

  function hex(name, fallback) {
    var v = getComputedStyle(doc).getPropertyValue(name).trim().replace('#', '');
    if (v.length === 3) v = v.replace(/(.)/g, '$1$1');
    if (!/^[0-9a-f]{6}$/i.test(v)) return fallback;
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
  }
  var COOL = hex('--glow-cool', [123, 97, 255]);
  var WARM = hex('--glow-warm', [255, 154, 107]);
  var HOT = hex('--glow-hot', [228, 107, 168]);
  var rgba = function (c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; };

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    var narrow = w < 760;
    // The bundle runs from low on the left to high on the right, pinched
    // near the middle, fanning out at both ends.
    var wx = w * (narrow ? 0.62 : 0.66) + (px - 0.5) * w * 0.05;
    var wy = h * (narrow ? 0.62 : 0.5) + (py - 0.5) * h * 0.06;
    for (var j = 0; j < LINES; j++) {
      var k = j / (LINES - 1), o = k - 0.5;
      var s1 = Math.sin(t * 0.55 + k * 7.1), s2 = Math.sin(t * 0.38 + k * 4.3 + 1.7);
      var x0 = -w * 0.08, y0 = h * (1.05 + o * 0.9);
      var x3 = w * 1.08, y3 = h * (-0.12 + o * 1.5) - h * 0.1;
      var c1x = wx - w * 0.28, c1y = wy + h * (0.16 + o * 0.12) + s1 * h * 0.035;
      var c2x = wx + w * 0.12, c2y = wy - h * (0.12 - o * 0.2) + s2 * h * 0.05;
      var g = ctx.createLinearGradient(x0, y0, x3, y3);
      var tint = (Math.sin(k * 9.0 + t * 0.2) + 1) / 2;
      var mid = tint > 0.5 ? WARM : HOT;
      var a = 0.2 + 0.62 * Math.pow(Math.max(0, 1 - Math.abs(o) * 1.6), 2);
      g.addColorStop(0, rgba(COOL, 0));
      g.addColorStop(0.32, rgba(COOL, a * 0.55));
      g.addColorStop(0.55, rgba(mid, a));
      g.addColorStop(0.7, rgba([255, 240, 232], a * 0.9));
      g.addColorStop(0.86, rgba(COOL, a * 0.8));
      g.addColorStop(1, rgba(COOL, 0));
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
      // A wide faint pass gives each ribbon a soft bloom; a thin pass on top
      // gives it a bright core.
      if (j % 3 === 0) {
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 14 + (1 - Math.abs(o) * 2) * 22;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 0.8 + Math.max(0, 1 - Math.abs(o) * 2) * 2.2;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame() {
    t += 0.016;
    px += (tx - px) * 0.04; py += (ty - py) * 0.04;
    draw();
    loop = visible && !document.hidden ? raf(frame) : 0;
  }
  function start() { if (!loop && !reduce) loop = raf(frame); }

  canvas.parentNode.addEventListener('pointermove', function (e) {
    var b = canvas.getBoundingClientRect();
    tx = clamp((e.clientX - b.left) / b.width, 0, 1); ty = clamp((e.clientY - b.top) / b.height, 0, 1);
  }, { passive: true });

  size(); t = 3; draw();
  window.addEventListener('resize', function () { size(); draw(); });
  document.addEventListener('visibilitychange', start);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; start(); }).observe(canvas);
  }
  start();
})();
