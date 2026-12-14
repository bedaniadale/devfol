/* Dale Bedania — design & video portfolio. Renders from window.WORK (data.js). */
(function () {
  'use strict';
  var W = window.WORK;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function niceDate(iso) {
    var p = iso.split('-');
    return MONTHS[Number(p[1]) - 1] + ' ' + Number(p[2]);
  }
  function sentence(s) {
    if (s && s === s.toUpperCase()) {
      s = s.toLowerCase().replace(/^\w/, function (c) { return c.toUpperCase(); });
      s = s.replace(/\bblack friday\b/gi, 'Black Friday');
    }
    return s;
  }
  // Usisero files ship at one size; everything else has a .thumb.webp twin
  function thumb(src) {
    return src.indexOf('image/usisero/') === 0 ? src : src.replace(/\.webp$/, '.thumb.webp');
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  var allSlides = W.carousels.reduce(function (n, s) { return n + s.slides.length; }, 0);
  $('#fact-slides').textContent = allSlides;
  $('#fact-shorts').textContent = W.shorts.length;

  /* =========================================================
     Viewer (carousel sets and single images)
     ========================================================= */
  var viewer = $('#viewer');
  var vFrame = $('#v-frame');
  var vDots = $('#v-dots');
  var vStrip = $('#v-strip');
  var current = null;
  var idx = 0;

  function captionHtml(text) {
    if (!text) return '';
    return text
      .split(/\n\s*\n/)
      .map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; })
      .join('');
  }

  function openViewer(item, start) {
    current = item;
    idx = start || 0;
    $('#viewer-title').textContent = item.title;
    $('#v-meta').textContent = item.meta || '';
    $('#v-caption').innerHTML = captionHtml(item.caption);
    var many = item.slides.length > 1;
    vStrip.innerHTML = many
      ? item.slides.map(function (s, i) {
          return '<li><button type="button" data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"><img src="' + esc(thumb(s)) + '" alt="" loading="lazy"></button></li>';
        }).join('')
      : '';
    vDots.innerHTML = many ? item.slides.map(function () { return '<li></li>'; }).join('') : '';
    $('#v-prev').hidden = $('#v-next').hidden = !many;
    show(idx, 0);
    if (!viewer.open) viewer.showModal();
  }

  function show(i, dir) {
    var n = current.slides.length;
    idx = Math.max(0, Math.min(n - 1, i));
    var img = new Image();
    img.src = current.slides[idx];
    img.alt = current.title + (n > 1 ? ', slide ' + (idx + 1) + ' of ' + n : '');
    if (dir < 0) img.className = 'from-left';
    vFrame.replaceChildren(img);
    $('#v-prev').disabled = idx === 0;
    $('#v-next').disabled = idx === n - 1;
    $$('li', vDots).forEach(function (d, k) { d.classList.toggle('on', k === idx); });
    $$('button', vStrip).forEach(function (b, k) {
      b.setAttribute('aria-current', k === idx ? 'true' : 'false');
      if (k === idx) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' });
    });
    // warm the next slide
    if (idx + 1 < n) new Image().src = current.slides[idx + 1];
  }

  $('#v-prev').addEventListener('click', function () { show(idx - 1, -1); });
  $('#v-next').addEventListener('click', function () { show(idx + 1, 1); });
  $('#v-close').addEventListener('click', function () { viewer.close(); });
  vStrip.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { var i = Number(b.dataset.i); show(i, i < idx ? -1 : 1); }
  });
  viewer.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { show(idx + 1, 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { show(idx - 1, -1); e.preventDefault(); }
  });
  viewer.addEventListener('click', function (e) { if (e.target === viewer) viewer.close(); });
  // swipe on touch
  (function () {
    var x0 = null;
    var stage = $('.viewer__stage');
    stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') x0 = e.clientX; });
    stage.addEventListener('pointerup', function (e) {
      if (x0 == null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) dx < 0 ? show(idx + 1, 1) : show(idx - 1, -1);
    });
  })();

  function setItem(set, brand) {
    return {
      title: sentence(set.title) || 'Carousel',
      meta: (brand || 'Instagram carousel') + ', ' + niceDate(set.date) + ', ' + set.slides.length + ' slides',
      caption: set.caption,
      slides: set.slides,
    };
  }

  /* =========================================================
     Player (video)
     ========================================================= */
  var player = $('#player');
  var pVideo = $('#p-video');
  window.PORTFOLIO = { openPlayer: function (s) { openPlayer(s); }, openViewer: function (i, n) { openViewer(i, n); } };
  function openPlayer(s) {
    $('#player-title').textContent = s.title;
    $('#p-meta').textContent = s.series;
    pVideo.poster = s.poster || '';
    pVideo.src = s.src;
    player.showModal();
    var p = pVideo.play();
    if (p && p.catch) p.catch(function () {});
  }
  function closePlayer() { pVideo.pause(); pVideo.removeAttribute('src'); pVideo.load(); }
  $('#p-close').addEventListener('click', function () { player.close(); });
  player.addEventListener('close', closePlayer);
  player.addEventListener('click', function (e) { if (e.target === player) player.close(); });

  /* =========================================================
     Light table hero
     ========================================================= */
  var table = $('#table');
  var bySet = function (list, id) { return list.filter(function (s) { return s.id === id; })[0] || list[0]; };
  var shortById = function (id) { return W.shorts.filter(function (s) { return s.id === id; })[0] || W.shorts[0]; };
  var C = W.carousels, B = W.blackFriday;
  var pieces = [
    { kind: 'set', set: C[C.length - 1], brand: 'Instagram carousel' },
    { kind: 'set', set: bySet(B, 'november-20-bf-002'), brand: 'Black Friday sale' },
    { kind: 'video', short: shortById('lumen-glass-rain') },
    { kind: 'set', set: C[Math.floor(C.length * 0.6)], brand: 'Instagram carousel' },
    { kind: 'image', src: 'image/usisero/sari-sari.webp', title: 'Usisero thumbnail', ratio: 16 / 9 },
    { kind: 'set', set: bySet(B, 'november-26-bf-002'), brand: 'Black Friday sale' },
    { kind: 'set', set: C[Math.floor(C.length * 0.3)], brand: 'Instagram carousel' },
    { kind: 'video', short: shortById('diplomat') },
    { kind: 'image', src: 'image/usisero/head-grin.webp', title: 'Juan, character for Usisero' },
    { kind: 'set', set: C[C.length - 2], brand: 'Instagram carousel' },
  ];
  // [x, y, rotate, width] as fractions of the table; width is relative to table height
  var SLOTS_WIDE = [
    [0.5, 0.05, -6, 0.29], [0.63, 0.02, 4, 0.27], [0.76, 0.06, 7, 0.2], [0.86, 0.03, -3, 0.27],
    [0.52, 0.42, -9, 0.17], [0.65, 0.38, 3, 0.26], [0.8, 0.44, -5, 0.26], [0.44, 0.08, 5, 0.16],
    [0.92, 0.62, 10, 0.15], [0.58, 0.5, -4, 0.22],
  ];
  var SLOTS_NARROW = [
    [0.02, 0.03, -6, 0.34], [0.3, 0.01, 4, 0.33], [0.6, 0.03, 7, 0.23], [0.74, 0.08, -3, 0.33],
    [0.12, 0.2, -9, 0.2], [0.42, 0.14, 3, 0.31], [0.66, 0.2, -5, 0.3], [0.26, 0.18, 5, 0.19],
    [0.82, 0.25, 10, 0.17], [0.0, 0.16, -4, 0.28],
  ];

  if (!window.matchMedia('(hover: hover)').matches) {
    $('.table__hint').textContent = 'Drag the pieces. Tap one to open it.';
  }
  var z = 10;
  var nodes = pieces.map(function (p, i) {
    var n = el('div', 'piece' + (p.kind === 'video' ? ' piece--video' : ''));
    n.tabIndex = 0;
    n.setAttribute('role', 'button');
    var label;
    if (p.kind === 'video') {
      label = p.short.title + ', video';
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = !reduced;
      v.preload = 'metadata'; v.poster = p.short.poster; v.src = p.short.src;
      v.setAttribute('aria-hidden', 'true');
      n.appendChild(v);
    } else {
      var src = p.kind === 'set' ? thumb(p.set.slides[0]) : p.src;
      label = p.kind === 'set' ? sentence(p.set.title) : p.title;
      var img = new Image();
      img.src = src; img.alt = ''; img.draggable = false;
      n.appendChild(img);
    }
    n.setAttribute('aria-label', 'Open: ' + label);
    n.style.zIndex = i + 1;
    table.appendChild(n);
    return n;
  });

  function layout() {
    var r = table.getBoundingClientRect();
    var narrow = r.width < 640;
    var slots = narrow ? SLOTS_NARROW : SLOTS_WIDE;
    var H = narrow ? Math.min(560, r.width * 1.25) : r.height;
    // measure the name at its final (widest) setting, even mid-animation
    var nm = document.querySelector('.hero__name');
    nm.classList.add('kt-measure');
    var nb = nm.getBoundingClientRect();
    nm.classList.remove('kt-measure');
    var nameBox = { right: nb.right - r.left, top: nb.top - r.top, bottom: nb.bottom - r.top };
    nodes.forEach(function (n, i) {
      if (n.dataset.moved) return;
      var s = slots[i % slots.length];
      var w = Math.round(H * s[3]);
      if (narrow && i >= 7) { n.hidden = true; return; }
      n.hidden = false;
      n.style.setProperty('--w', w + 'px');
      var x = Math.min(r.width - w - 8, Math.round(r.width * s[0]));
      var y = Math.round((narrow ? H : r.height) * s[1]) + (narrow ? 40 : 0);
      // keep the name readable: pieces level with it sit to its right
      if (!narrow && y + w * 1.4 > nameBox.top && y < nameBox.bottom) x = Math.max(x, Math.min(nameBox.right + 24, r.width - w - 8));
      n.style.setProperty('--x', Math.max(4, x) + 'px');
      n.style.setProperty('--y', y + 'px');
      n.style.setProperty('--r', s[2] + 'deg');
      n.style.setProperty('--x0', Math.round(r.width / 2 - w / 2) + 'px');
      n.style.setProperty('--y0', Math.round(r.height) + 'px');
    });
  }
  layout();
  window.addEventListener('resize', layout);
  window.PORTFOLIO.relayout = layout;

  // the pieces are dealt onto the table while kinetic.js sets the name letter by letter
  if (!reduced) {
    nodes.forEach(function (n) { n.classList.add('is-dealing'); });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        nodes.forEach(function (n, i) {
          n.style.transitionDelay = 420 + i * 70 + 'ms';
          n.classList.remove('is-dealing');
          setTimeout(function () { n.style.transitionDelay = ''; }, 1200 + i * 70);
        });
      });
    });
  }

  function openPiece(i) {
    var p = pieces[i];
    if (p.kind === 'video') openPlayer(p.short);
    else if (p.kind === 'set') openViewer(setItem(p.set, p.brand));
    else openViewer({ title: p.title, meta: 'Usisero', caption: '', slides: [p.src] });
  }

  nodes.forEach(function (n, i) {
    var drag = null;
    n.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      n.setPointerCapture(e.pointerId);
      n.style.zIndex = ++z;
      drag = {
        sx: e.clientX, sy: e.clientY,
        x: parseFloat(n.style.getPropertyValue('--x')), y: parseFloat(n.style.getPropertyValue('--y')),
        moved: false, t: Date.now(),
      };
    });
    n.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      n.classList.add('is-dragging');
      n.dataset.moved = '1';
      n.style.setProperty('--x', drag.x + dx + 'px');
      n.style.setProperty('--y', drag.y + dy + 'px');
      // tilt slightly in the direction of travel, like paper sliding on a table
      n.style.setProperty('--r', Math.max(-12, Math.min(12, dx / 25)) + 'deg');
    });
    n.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var wasTap = !drag.moved && Date.now() - drag.t < 300;
      drag = null;
      n.classList.remove('is-dragging');
      // a tap on touch opens the piece; with a mouse, double-click does
      if (wasTap && e.pointerType !== 'mouse') openPiece(i);
    });
    n.addEventListener('pointercancel', function () { drag = null; n.classList.remove('is-dragging'); });
    n.addEventListener('dblclick', function () { openPiece(i); });
    n.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 60 : 20;
      var mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) {
        e.preventDefault();
        n.dataset.moved = '1';
        n.style.zIndex = ++z;
        n.style.setProperty('--x', parseFloat(n.style.getPropertyValue('--x')) + mv[0] + 'px');
        n.style.setProperty('--y', parseFloat(n.style.getPropertyValue('--y')) + mv[1] + 'px');
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPiece(i);
      }
    });
  });

  /* =========================================================
     Company carousels
     ========================================================= */
  var coversEl = $('#covers');
  function renderCovers() {
    // newest first: the latest work is the strongest
    coversEl.innerHTML = C.slice().reverse().map(function (s) {
      var i = C.indexOf(s);
      return (
        '<li class="cover"><button type="button" data-i="' + i + '">' +
        '<div class="cover__stack">' +
        '<img src="' + esc(thumb(s.slides[0])) + '" alt="" loading="lazy" width="480" height="640">' +
        '<span class="cover__count">' + s.slides.length + ' slides</span></div>' +
        '<p class="cover__title">' + esc(sentence(s.title)) + '</p>' +
        '<p class="cover__date">' + niceDate(s.date) + '</p>' +
        '</button></li>'
      );
    }).join('');
  }
  coversEl.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]');
    if (b) openViewer(setItem(C[Number(b.dataset.i)]));
  });
  renderCovers();

  /* =========================================================
     Black Friday: its own grid of sets, promo video first
     ========================================================= */
  var promo = shortById('cv-black-friday');
  var bfEl = $('#bf-grid');
  var bfHtml = '';
  if (promo && promo.id === 'cv-black-friday') {
    bfHtml += '<li class="cover cover--video"><button type="button" data-promo="1">' +
      '<div class="cover__stack"><video muted loop playsinline preload="none" poster="' + esc(promo.poster) + '" src="' + esc(promo.src) + '"></video>' +
      '<span class="cover__count">Video</span></div>' +
      '<p class="cover__title">Black Friday promo video</p><p class="cover__date">Hover to preview, click for sound</p></button></li>';
  }
  bfHtml += B.map(function (s, i) {
    return (
      '<li class="cover"><button type="button" data-i="' + i + '">' +
      '<div class="cover__stack">' +
      '<img src="' + esc(thumb(s.slides[0])) + '" alt="" loading="lazy" width="480" height="640">' +
      '<span class="cover__count">' + s.slides.length + ' slides</span></div>' +
      '<p class="cover__title">' + esc(sentence(s.title)) + '</p>' +
      '</button></li>'
    );
  }).join('');
  bfEl.innerHTML = bfHtml;
  var promoBtn = bfEl.querySelector('[data-promo]');
  if (promoBtn) hoverPreview(promoBtn, promoBtn.querySelector('video'));
  bfEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.promo) openPlayer(promo);
    else openViewer(setItem(B[Number(b.dataset.i)], 'Black Friday sale'));
  });

  /* =========================================================
     Short-form video
     ========================================================= */
  var reelsEl = $('#reels');
  var series = 'all';
  var seriesButtons = $$('#motion .chip');
  seriesButtons.forEach(function (b) {
    var k = b.dataset.series;
    b.querySelector('span').textContent = W.shorts.filter(function (s) {
      return k === 'all' || s.series === k;
    }).length;
    b.addEventListener('click', function () {
      series = k;
      seriesButtons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      renderReels();
    });
  });

  function hoverPreview(host, video) {
    if (reduced || !window.matchMedia('(hover: hover)').matches) return;
    var item = host.closest('.reel') || host;
    host.addEventListener('pointerenter', function () {
      item.classList.add('is-playing');
      video.currentTime = 0;
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    });
    host.addEventListener('pointerleave', function () {
      item.classList.remove('is-playing');
      video.pause();
    });
  }

  function renderReels() {
    reelsEl.innerHTML = '';
    W.shorts
      .filter(function (s) { return series === 'all' || s.series === series; })
      .forEach(function (s) {
        var li = el('li', 'reel');
        li.innerHTML =
          '<button type="button"><div class="reel__frame">' +
          '<img src="' + esc(s.poster) + '" alt="" loading="lazy" width="480" height="853">' +
          '<video muted loop playsinline preload="none" src="' + esc(s.src) + '"></video>' +
          '<span class="reel__series">' + esc(s.series) + '</span><span class="reel__play" aria-hidden="true"></span>' +
          '<span class="reel__tc" aria-hidden="true">00:00:00</span><span class="reel__bar" aria-hidden="true"></span>' +
          '</div><p class="reel__title">' + esc(s.title) + '</p></button>';
        var b = li.firstChild;
        hoverPreview(b, li.querySelector('video'));
        b.addEventListener('click', function () { li.querySelector('video').pause(); openPlayer(s); });
        reelsEl.appendChild(li);
      });
  }
  renderReels();

  /* =========================================================
     Graphic design: one grid, filtered by kind of work
     ========================================================= */
  var pretty = function (id) { return id.replace(/^head-/, '').replace(/-/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); };
  var CATS = ['Promotional', 'Social posts', 'Branding & logos', 'Illustration & characters', 'Thumbnails'];
  var DESIGN = []
    .concat(W.graphics.map(function (g) { return { title: g.title, cat: g.group, src: g.src, thumb: g.thumb }; }))
    .concat(W.usisero.map(function (u) {
      return u.kind === 'character'
        ? { title: 'Juan, ' + pretty(u.id).toLowerCase() + ', character design', cat: 'Illustration & characters', src: u.src, thumb: u.src, cutout: true }
        : { title: 'Explainer channel thumbnail, ' + pretty(u.id).toLowerCase(), cat: 'Thumbnails', src: u.src, thumb: u.src };
    }))
    .concat((W.youtube || []).map(function (t) { return { title: t.title, cat: 'Thumbnails', src: t.src, thumb: thumb(t.src) }; }))
    .sort(function (a, b) { return CATS.indexOf(a.cat) - CATS.indexOf(b.cat); });

  var designEl = $('#design');
  var moreBtn = $('#design-more');
  var PAGE = 24;
  var cat = 'all';
  var shown = PAGE;
  var visible = [];
  $('#design-filters').innerHTML = ['all'].concat(CATS).map(function (k) {
    var n = k === 'all' ? DESIGN.length : DESIGN.filter(function (d) { return d.cat === k; }).length;
    return '<button class="chip" type="button" aria-pressed="' + (k === 'all') + '" data-cat="' + esc(k) + '">' + (k === 'all' ? 'All' : esc(k)) + ' <span>' + n + '</span></button>';
  }).join('');
  $('#design-filters').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    cat = b.dataset.cat;
    shown = PAGE;
    $$('#design-filters .chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    renderDesign();
  });
  function renderDesign() {
    visible = DESIGN.filter(function (d) { return cat === 'all' || d.cat === cat; });
    designEl.innerHTML = visible.slice(0, shown).map(function (d, i) {
      return '<li class="design__item' + (d.cutout ? ' is-cutout' : '') + '"><button type="button" data-i="' + i + '">' +
        '<img src="' + esc(d.thumb) + '" alt="' + esc(d.title) + '" loading="lazy"></button>' +
        '<p><span>' + esc(d.cat) + '</span> ' + esc(d.title) + '</p></li>';
    }).join('');
    var rest = visible.length - shown;
    moreBtn.hidden = rest <= 0;
    moreBtn.textContent = 'Show ' + Math.min(rest, 48) + ' more';
  }
  moreBtn.addEventListener('click', function () { shown += 48; renderDesign(); });
  designEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var n = Number(b.dataset.i);
    var d = visible[n];
    openViewer({ title: d.title, meta: d.cat + ', ' + (n + 1) + ' of ' + visible.length, caption: '', slides: visible.map(function (x) { return x.src; }) }, n);
  });
  renderDesign();

  /* =========================================================
     Nav: mark the section in view
     ========================================================= */
  var links = $$('.bar__nav a');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      links.forEach(function (a) { a.classList.toggle('is-here', a.getAttribute('href') === '#' + en.target.id); });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(function (s) { io.observe(s); });

  /* Opened inside the main portfolio's full-screen modal: Esc with none of
     this page's own dialogs open asks the parent page to close the modal. */
  if (window.parent !== window) {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        window.parent.postMessage({ type: 'viewer:close' }, '*');
      }
    });
  }
})();
