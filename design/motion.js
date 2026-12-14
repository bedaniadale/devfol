/* Motion layer: edit bay showreel, cover scrubbing and reel timecode.
   Kinetic type lives in kinetic.js. Runs after app.js has rendered the page. */
(function () {
  'use strict';
  var W = window.WORK;
  var API = window.PORTFOLIO || {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function thumb(src) { return src.indexOf('image/usisero/') === 0 ? src : src.replace(/\.webp$/, '.thumb.webp'); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  // SMPTE-style timecode at 30 fps
  function tc(t, withHours) {
    t = Math.max(0, t);
    var f = Math.floor((t % 1) * 30), s = Math.floor(t) % 60, m = Math.floor(t / 60) % 60, h = Math.floor(t / 3600);
    return (withHours ? pad(h) + ':' : '') + pad(m) + ':' + pad(s) + ':' + pad(f);
  }

  /* =========================================================
     1. Edit bay: a live cut between real clips
     ========================================================= */
  (function bay() {
    var root = $('#reel');
    if (!root) return;
    var byId = {};
    W.shorts.forEach(function (s) { byId[s.id] = s; });
    var ex = W.shorts.filter(function (s) { return s.series === 'Explainer short'; });
    var web = W.shorts.filter(function (s) { return s.series === 'Website reel'; });
    var order = [ex[0], web[0], ex[1], byId['cv-black-friday'], web[1], ex[2], web[2], byId.diplomat]
      .filter(Boolean);
    // cut lengths vary the way a real edit breathes
    var LENS = [2.6, 1.8, 2.4, 3.0, 2.0, 2.4, 1.6, 2.8];
    var start = 0;
    var segs = order.map(function (s, i) {
      var seg = { s: s, inP: s.series === 'Website reel' ? 1.2 : 2.5, dur: LENS[i % LENS.length], start: start };
      start += seg.dur;
      return seg;
    });
    var total = start;
    if (!segs.length) return;

    var vids = [$('#bay-a'), $('#bay-b')];
    var mon = $('.bay__monitor', root);
    var tl = $('#bay-tl');
    var lanes = $('#bay-lanes');
    var ph = $('#bay-ph');
    var tcEl = $('#bay-tc');
    var playBtn = $('#bay-play');
    var soundBtn = $('#bay-sound');
    var act = 0, cur = -1, playing = false, userPaused = reduced, dragging = false;

    $('#bay-count').textContent = segs.length;
    $('#bay-len').textContent = '0:' + pad(Math.round(total));
    tl.setAttribute('aria-valuemax', String(Math.round(total)));

    // ruler: a tick per second, labels every two
    var ruler = '';
    for (var t = 0; t <= Math.floor(total); t++) {
      ruler += '<span class="tick' + (t % 2 ? '' : ' tick--major') + '" style="left:' + (t / total * 100) + '%">' +
        (t % 2 ? '' : '<b>' + pad(Math.floor(t / 60)) + ':' + pad(t % 60) + '</b>') + '</span>';
    }
    $('#bay-ruler').innerHTML = ruler;

    // V1: clip blocks with a poster frame at the head, like an NLE
    var KIND = { 'Explainer short': 'ex', 'Website reel': 'web', 'Promo & brand': 'promo' };
    $('#bay-v1').innerHTML = segs.map(function (g, i) {
      return '<div class="bay__clip bay__clip--' + (KIND[g.s.series] || 'ex') + '" data-i="' + i + '" style="left:' + (g.start / total * 100) + '%;width:' + (g.dur / total * 100) + '%">' +
        '<img src="' + esc(g.s.poster) + '" alt="" loading="lazy"><span>' + esc(g.s.title) + '</span></div>';
    }).join('');
    var clipEls = $$('.bay__clip', root);

    // A1: a waveform that swells into each cut
    var bars = 180, w = '';
    var cuts = segs.map(function (g) { return g.start / total; });
    for (var b = 0; b < bars; b++) {
      var x = b / bars;
      var near = cuts.reduce(function (m, c) { return Math.min(m, Math.abs(x - c)); }, 1);
      var a = 0.28 + 0.32 * Math.abs(Math.sin(b * 0.61) * Math.cos(b * 0.23)) + 0.4 * Math.max(0, 1 - near * 40) + 0.08 * Math.sin(b * 2.7);
      a = Math.max(0.08, Math.min(1, a));
      w += '<rect x="' + (b * 10 + 1) + '" y="' + (50 - a * 46) + '" width="6" height="' + (a * 92) + '" rx="3"/>';
    }
    $('#bay-a1').innerHTML = '<svg viewBox="0 0 ' + bars * 10 + ' 100" preserveAspectRatio="none">' + w + '</svg>';

    function load(v, seg, offset, cb) {
      if (v.getAttribute('data-src') !== seg.s.src) {
        v.setAttribute('data-src', seg.s.src);
        v.poster = seg.s.poster || '';
        v.src = seg.s.src;
      }
      var go = function () {
        try { v.currentTime = seg.inP + (offset || 0); } catch (e) {}
        if (cb) cb();
      };
      if (v.readyState >= 1) go();
      else v.addEventListener('loadedmetadata', go, { once: true });
    }
    function label(i) {
      var s = segs[i].s;
      $('#bay-series').textContent = s.series;
      $('#bay-clip').textContent = s.title;
      clipEls.forEach(function (c, k) { c.classList.toggle('is-on', k === i); });
    }
    function prepNext() {
      var v = vids[1 - act];
      v.pause();
      load(v, segs[(cur + 1) % segs.length], 0);
    }
    function swapTo(k) {
      act = k;
      vids.forEach(function (v, j) { v.classList.toggle('is-on', j === act); });
    }
    function show(i, offset) {
      cur = i;
      var v = vids[act];
      load(v, segs[i], offset, function () { if (playing && !dragging) v.play().catch(function () {}); });
      swapTo(act);
      label(i);
      prepNext();
    }
    function cut() {
      vids[act].pause();
      cur = (cur + 1) % segs.length;
      swapTo(1 - act);
      var v = vids[act];
      load(v, segs[cur], 0, function () { if (playing) v.play().catch(function () {}); });
      label(cur);
      if (!reduced) {
        mon.classList.remove('is-cut');
        void mon.offsetWidth;
        mon.classList.add('is-cut');
      }
      setTimeout(prepNext, 60);
    }
    function now() {
      if (cur < 0) return 0;
      var g = segs[cur];
      return g.start + Math.max(0, Math.min(g.dur, vids[act].currentTime - g.inP));
    }
    function draw(t) {
      ph.style.left = (t / total * 100) + '%';
      tcEl.textContent = tc(t, true);
      tl.setAttribute('aria-valuenow', String(Math.round(t)));
      tl.setAttribute('aria-valuetext', tc(t, false) + ', ' + segs[cur].s.title);
    }
    function tick() {
      if (cur >= 0) {
        var g = segs[cur], v = vids[act];
        if (playing && !dragging && (v.currentTime >= g.inP + g.dur || v.ended)) cut();
        draw(now());
      }
      requestAnimationFrame(tick);
    }
    function seek(t) {
      t = Math.max(0, Math.min(total - 0.01, t));
      var i = 0;
      while (i < segs.length - 1 && t >= segs[i + 1].start) i++;
      var off = t - segs[i].start;
      if (i === cur) { try { vids[act].currentTime = segs[i].inP + off; } catch (e) {} }
      else show(i, off);
      draw(t);
    }
    function setPlaying(p) {
      playing = p;
      playBtn.textContent = p ? 'Pause' : 'Play';
      if (p) vids[act].play().catch(function () {});
      else vids.forEach(function (v) { v.pause(); });
    }

    playBtn.addEventListener('click', function () { userPaused = playing; setPlaying(!playing); });
    soundBtn.addEventListener('click', function () {
      var m = !vids[0].muted;
      vids.forEach(function (v) { v.muted = m; });
      soundBtn.textContent = m ? 'Sound on' : 'Sound off';
      if (!m && !playing) { userPaused = false; setPlaying(true); }
    });
    $('#bay-open').addEventListener('click', function () {
      if (cur < 0 || !API.openPlayer) return;
      setPlaying(false);
      API.openPlayer(segs[cur].s);
    });

    // scrub: drag anywhere on the timeline
    var wasPlaying = false;
    function xToT(e) {
      var r = lanes.getBoundingClientRect();
      return (e.clientX - r.left) / r.width * total;
    }
    tl.addEventListener('pointerdown', function (e) {
      dragging = true;
      wasPlaying = playing;
      tl.setPointerCapture(e.pointerId);
      tl.classList.add('is-scrubbing');
      vids.forEach(function (v) { v.pause(); });
      seek(xToT(e));
    });
    tl.addEventListener('pointermove', function (e) { if (dragging) seek(xToT(e)); });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      tl.classList.remove('is-scrubbing');
      if (wasPlaying) setPlaying(true);
    }
    tl.addEventListener('pointerup', endDrag);
    tl.addEventListener('pointercancel', endDrag);
    tl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        seek(now() + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 0.1 : 1));
      } else if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        userPaused = playing;
        setPlaying(!playing);
      }
    });

    show(0, 0);
    setPlaying(false);
    requestAnimationFrame(tick);
    // play while on screen, unless the visitor paused it
    new IntersectionObserver(function (entries) {
      var on = entries[0].isIntersecting;
      if (on && !userPaused) setPlaying(true);
      if (!on && playing) setPlaying(false);
    }, { threshold: 0.35 }).observe(mon);
  })();

  /* =========================================================
     2. Carousel covers: move across a cover to flip its slides
     ========================================================= */
  if (fine) {
    [['#covers', W.carousels], ['#bf-grid', W.blackFriday]].forEach(function (pair) {
      var ul = $(pair[0]);
      var sets = pair[1];
      if (!ul) return;
      var active = null;
      function reset() {
        if (!active) return;
        var img = $('img', active.stack);
        img.src = thumb(active.set.slides[0]);
        if (active.bar) active.bar.remove();
        active = null;
      }
      ul.addEventListener('pointermove', function (e) {
        var stack = e.target.closest('.cover__stack');
        var btn = stack && stack.closest('button[data-i]');
        if (!btn) { reset(); return; }
        if (!active || active.stack !== stack) {
          reset();
          var set = sets[Number(btn.dataset.i)];
          var n = Math.min(set.slides.length, 12);
          var bar = document.createElement('span');
          bar.className = 'cover__segs';
          bar.innerHTML = new Array(n + 1).join('<i></i>');
          stack.appendChild(bar);
          for (var k = 1; k < n; k++) { var pre = new Image(); pre.src = thumb(set.slides[k]); }
          active = { stack: stack, set: set, n: n, bar: bar, i: -1 };
        }
        var r = stack.getBoundingClientRect();
        var i = Math.max(0, Math.min(active.n - 1, Math.floor((e.clientX - r.left) / r.width * active.n)));
        if (i === active.i) return;
        active.i = i;
        $('img', stack).src = thumb(active.set.slides[i]);
        $$('i', active.bar).forEach(function (seg, k) { seg.classList.toggle('on', k <= i); });
      });
      ul.addEventListener('pointerleave', reset);
    });
  }

  /* =========================================================
     3. Reels: timecode and progress while a preview plays
     ========================================================= */
  document.addEventListener('play', function (e) {
    var v = e.target;
    var reel = v.closest && v.closest('.reel');
    if (!reel) return;
    var tcEl = $('.reel__tc', reel), bar = $('.reel__bar', reel);
    (function loop() {
      if (v.paused) return;
      tcEl.textContent = tc(v.currentTime, false);
      bar.style.transform = 'scaleX(' + (v.duration ? v.currentTime / v.duration : 0) + ')';
      requestAnimationFrame(loop);
    })();
  }, true);

})();
