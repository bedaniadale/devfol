/* Kinetic type. Everything here is driven by Archivo's two variable axes:
   width (wdth 62–125) and weight (wght 100–900).
   1. Headings and the name rise letter by letter and unfold from narrow to wide;
      afterwards, letters near the pointer squeeze and lighten.
   2. Rotating word slots in the hero line.
   3. A statement that builds word by word as you scroll.
   4. Type bands that slide with scroll; the word at centre fills and widens.
   5. The video heading, drawn with clips playing inside the letters. */
(function () {
  'use strict';
  var W = window.WORK;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function thumb(src) { return src.indexOf('image/usisero/') === 0 ? src : src.replace(/\.webp$/, '.thumb.webp'); }
  var clamp01 = function (t) { return t < 0 ? 0 : t > 1 ? 1 : t; };
  var expoOut = function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
  var cubicOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var MIN_W = 62;

  /* =========================================================
     1. Kinetic headings: split, rise, unfold, react
     ========================================================= */
  var groups = [];
  var px = -1e4, py = -1e4;

  function axesOf(el) {
    var cs = getComputedStyle(el);
    var m = /"wdth"\s+([\d.]+)/.exec(cs.fontVariationSettings) || [];
    return { w: parseFloat(m[1]) || 100, g: parseFloat(cs.fontWeight) || 700, size: parseFloat(cs.fontSize) || 48 };
  }

  function splitChars(el) {
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', text);
    var n = 0;
    el.innerHTML = text.split(' ').map(function (word) {
      return '<span class="kt-w" aria-hidden="true">' + Array.from(word).map(function (c) {
        return '<span class="kt-c" style="--d:' + (n++) + '">' + esc(c) + '</span>';
      }).join('') + '</span>';
    }).join(' ');
    return $$('.kt-c', el);
  }

  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var g = en.target._kt;
      if (!g) return;
      g.visible = en.isIntersecting;
      if (en.isIntersecting && g.start < 0) {
        g.start = performance.now();
        g.el.classList.add('kt-in');
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;

  function kinetic(el) {
    var base = axesOf(el);
    var chars = splitChars(el);
    var g = {
      el: el, base: base, visible: false, start: -1,
      stagger: Math.min(45, 700 / Math.max(1, chars.length)),
      chars: chars.map(function (c) { return { el: c, w: reduced ? base.w : MIN_W, g: base.g, lw: -1, lg: -1 }; }),
    };
    el.style.setProperty('--kt-stagger', g.stagger + 'ms');
    el.classList.add('kt');
    el._kt = g;
    groups.push(g);
    if (reduced || !io) { g.start = 0; g.visible = true; el.classList.add('kt-in'); }
    else io.observe(el);
  }

  var headings = $$('.hero__name, .block__head h2:not(.vtitle)');
  headings.forEach(kinetic);
  if (window.PORTFOLIO && window.PORTFOLIO.relayout) window.PORTFOLIO.relayout();

  if (hover && !reduced) {
    document.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { px = -1e4; py = -1e4; });
  }

  function typeFrame(now) {
    for (var gi = 0; gi < groups.length; gi++) {
      var g = groups[gi];
      if (!g.visible || g.start < 0 || reduced) continue;
      var R = g.base.size * 1.4 + 60;
      var useProx = hover && px > -1e3;
      // read every rect first, then write, so layout is computed once per group
      var rects = useProx ? g.chars.map(function (c) { return c.el.getBoundingClientRect(); }) : null;
      for (var k = 0; k < g.chars.length; k++) {
        var c = g.chars[k];
        var p = expoOut(clamp01((now - g.start - 250 - k * g.stagger) / 1100));
        var tw = MIN_W + (g.base.w - MIN_W) * p;
        var tg = g.base.g;
        if (rects) {
          var r = rects[k];
          var dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
          var t = clamp01(1 - Math.sqrt(dx * dx + dy * dy) / R);
          t = t * t * (3 - 2 * t);
          tw -= (tw - MIN_W) * t * 0.9;
          tg -= (tg - 220) * t * 0.85;
        }
        c.w += (tw - c.w) * 0.18;
        c.g += (tg - c.g) * 0.18;
        if (Math.abs(c.w - c.lw) > 0.12 || Math.abs(c.g - c.lg) > 0.6) {
          c.el.style.fontVariationSettings = "'wdth' " + c.w.toFixed(1) + ", 'wght' " + Math.round(c.g);
          c.lw = c.w; c.lg = c.g;
        }
      }
    }
  }

  /* =========================================================
     2. Rotating word slots
     ========================================================= */
  function rotChars(word) {
    return Array.from(word).map(function (c, i) {
      return '<span class="rot__c" style="--d:' + i + '">' + (c === ' ' ? '&nbsp;' : esc(c)) + '</span>';
    }).join('');
  }
  $$('.rot').forEach(function (slot, si) {
    var words = slot.getAttribute('data-words').split('|');
    var k = 0;
    slot.innerHTML = '<span class="rot__in">' + rotChars(words[0]) + '</span>';
    if (reduced) return;
    function next() {
      k = (k + 1) % words.length;
      var old = slot.lastElementChild;
      var nw = document.createElement('span');
      nw.className = 'rot__in is-enter';
      nw.innerHTML = rotChars(words[k]);
      slot.style.width = old.getBoundingClientRect().width + 'px';
      slot.appendChild(nw);
      var target = nw.getBoundingClientRect().width;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          old.classList.add('is-leave');
          nw.classList.remove('is-enter');
          slot.style.width = target + 'px';
        });
      });
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 1100);
    }
    setTimeout(function () { next(); setInterval(next, 3000); }, 2200 + si * 1500);
  });

  /* =========================================================
     3. Statement: words light up and unfold as you scroll
     ========================================================= */
  var say = (function () {
    var sec = $('#say');
    if (!sec) return null;
    var p = $('.say__text', sec);
    var text = p.textContent.replace(/\s+/g, ' ').trim();
    p.innerHTML = '<span class="sr-only">' + esc(text) + '</span><span aria-hidden="true">' +
      text.split(' ').map(function (w) { return '<span class="say__w"><span class="say__i">' + esc(w) + '</span></span>'; }).join(' ') +
      '</span>';
    var outer = $$('.say__w', sec);
    var inner = $$('.say__i', sec);
    var last = [];
    if (reduced) { sec.classList.add('is-static'); return null; }
    // reserve each word's final width so lines never rewrap while it unfolds
    function reserve() {
      outer.forEach(function (o) { o.style.width = ''; });
      sec.classList.add('is-measuring');
      var widths = outer.map(function (o) { return o.getBoundingClientRect().width; });
      sec.classList.remove('is-measuring');
      outer.forEach(function (o, i) { o.style.width = Math.ceil(widths[i]) + 'px'; });
      last = [];
    }
    reserve();
    window.addEventListener('resize', reserve);
    if (document.fonts) document.fonts.ready.then(reserve);
    return function () {
      var r = sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var prog = clamp01(-r.top / Math.max(1, r.height - innerHeight));
      var n = inner.length;
      for (var k = 0; k < n; k++) {
        var t = clamp01((prog - (k / n) * 0.86) / 0.09);
        if (last[k] !== undefined && Math.abs(last[k] - t) < 0.003) continue;
        last[k] = t;
        var e = cubicOut(t);
        var s = inner[k].style;
        s.opacity = (0.13 + 0.87 * e).toFixed(3);
        s.fontVariationSettings = "'wdth' " + (MIN_W + (118 - MIN_W) * e).toFixed(1);
        s.transform = 'translateY(' + ((1 - e) * 0.14).toFixed(3) + 'em)';
      }
    };
  })();

  /* =========================================================
     4. Type bands: slide with scroll, centre word fills and widens
     ========================================================= */
  var covers = W.carousels.map(function (s) { return thumb(s.slides[0]); });
  var gfx = W.graphics.map(function (g) { return g.thumb; });
  var posters = W.shorts.map(function (s) { return s.poster; }).filter(Boolean);
  var bands = $$('.band').map(function (b, bi) {
    var words = b.getAttribute('data-words').split('|');
    var pool = bi === 0 ? covers.slice(-12).concat(gfx.slice(0, 12)) : posters;
    var row = $('.band__row', b);
    var html = '', pi = bi * 5;
    for (var rep = 0; rep < 3; rep++) {
      words.forEach(function (w) {
        html += '<span class="band__w">' + esc(w) + '</span>' +
          '<img class="band__pic" src="' + esc(pool[pi++ % pool.length]) + '" alt="" loading="lazy" width="360" height="640">';
      });
    }
    row.innerHTML = html;
    return { el: b, row: row, dir: bi % 2 ? -1 : 1, words: $$('.band__w', row), hot: null };
  });
  function bandFrame() {
    var vh = innerHeight, cx = innerWidth / 2;
    bands.forEach(function (b) {
      var r = b.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var span = b.row.scrollWidth / 3;
      var p = clamp01((vh - r.top) / (vh + r.height));
      var x = -span * 0.5 - b.dir * (p - 0.5) * span * 0.8;
      if (!reduced) b.row.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
      var best = null, bd = 1e9;
      b.words.forEach(function (w) {
        var wr = w.getBoundingClientRect();
        var d = Math.abs(wr.left + wr.width / 2 - cx);
        if (d < bd) { bd = d; best = w; }
      });
      if (best !== b.hot) {
        if (b.hot) b.hot.classList.remove('is-hot');
        if (best) best.classList.add('is-hot');
        b.hot = best;
      }
    });
  }

  /* =========================================================
     5. Video heading: clips cut inside the letterforms
     ========================================================= */
  var vtitleFrame = (function () {
    var h = $('.vtitle');
    var cv = h && $('canvas', h);
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!ctx) return null;
    var words = $('.vtitle__text', h).textContent.trim().split(/\s+/);
    var lines = words;
    var ex = W.shorts.filter(function (s) { return s.series === 'Explainer short'; });
    var clips = ex.slice(0, 6).concat(W.shorts.filter(function (s) { return s.id === 'cv-black-friday'; }));
    if (!clips.length) return null;
    var vids = [0, 1].map(function () {
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
      v.setAttribute('aria-hidden', 'true');
      return v;
    });
    var act = 0, ci = 0, lastCut = 0, visible = false, ready = false;
    var size = 100, lh = 88, Wd = 0, Ht = 0, dpr = 1;
    var CUT = 1700;

    function setFont() {
      ctx.font = '800 ' + size + 'px Archivo, sans-serif';
      if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
    }
    function layout() {
      Wd = h.clientWidth;
      // one wide line on desktop, stacked on phones
      lines = Wd > 700 ? [words.join(' ')] : words;
      var maxSize = parseFloat(getComputedStyle(h).fontSize) * (lines.length === 1 ? 2.8 : 1.55);
      size = 100; setFont();
      var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      size = Math.min(maxSize, (Wd / widest) * 100 * 0.97);
      lh = size * 0.86;
      Ht = Math.ceil(lh * (lines.length - 1) + size * 1.04);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(Wd * dpr);
      cv.height = Math.round(Ht * dpr);
      cv.style.height = Ht + 'px';
    }
    function load(v, s) {
      if (v.getAttribute('data-src') === s.src) return;
      v.setAttribute('data-src', s.src);
      v.src = s.src;
      v.addEventListener('loadedmetadata', function () {
        try { v.currentTime = Math.min(3, (v.duration || 6) * 0.2); } catch (e) {}
      }, { once: true });
    }
    function cut() {
      vids[act].pause();
      act = 1 - act;
      ci = (ci + 1) % clips.length;
      var v = vids[act];
      if (visible && !reduced) v.play().catch(function () {});
      load(vids[1 - act], clips[(ci + 1) % clips.length]);
    }
    function draw(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, Wd, Ht);
      setFont();
      ctx.textBaseline = 'alphabetic';
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#13203a';
      lines.forEach(function (l, i) { ctx.fillText(l, 0, size * 0.78 + i * lh); });
      var v = vids[act];
      if (v.readyState >= 2 && v.videoWidth) {
        // the clip only shows where letters are; a slow push-in keeps each shot alive
        var push = 1.04 + 0.06 * clamp01((now - lastCut) / CUT);
        var s = Math.max(Wd / v.videoWidth, Ht / v.videoHeight) * push;
        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(v, (Wd - v.videoWidth * s) / 2, (Ht - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
        ctx.globalCompositeOperation = 'source-over';
      }
      // hairline keeps bright footage readable on paper
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(19,32,58,0.55)';
      lines.forEach(function (l, i) { ctx.strokeText(l, 0, size * 0.78 + i * lh); });
    }
    function start() {
      if (ready) return;
      ready = true;
      h.classList.add('is-canvas');
      layout();
      window.addEventListener('resize', function () { layout(); draw(performance.now()); });
      load(vids[0], clips[0]);
      load(vids[1], clips[1 % clips.length]);
      if (reduced) {
        vids[0].addEventListener('seeked', function () { draw(performance.now()); }, { once: true });
      }
      draw(performance.now());
    }
    var fontReady = document.fonts && document.fonts.load ? document.fonts.load('800 100px Archivo') : Promise.resolve();
    fontReady.then(start, start);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (!ready) return;
        if (visible && !reduced) { lastCut = performance.now(); vids[act].play().catch(function () {}); }
        else vids.forEach(function (v) { v.pause(); });
      }).observe(h);
    }
    return function (now) {
      if (!ready || !visible || reduced) return;
      if (now - lastCut > CUT) { lastCut = now; cut(); }
      draw(now);
    };
  })();

  /* =========================================================
     One frame loop for everything above
     ========================================================= */
  var scrolled = true;
  window.addEventListener('scroll', function () { scrolled = true; }, { passive: true });
  window.addEventListener('resize', function () { scrolled = true; });
  (function loop(now) {
    typeFrame(now);
    if (scrolled) {
      scrolled = false;
      if (say) say();
      bandFrame();
    }
    if (vtitleFrame) vtitleFrame(now);
    requestAnimationFrame(loop);
  })(performance.now());
})();
