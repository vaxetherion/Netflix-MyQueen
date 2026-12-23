/*! ui-enhance.js — shared UI polish for all pages:
    - Fade transition when opening another page
    - Back to top button (appears after a short scroll)
    - PhotoXfade: autoplay crossfade every 2 seconds, same aspect ratio only
    Animations use opacity/transform only. They pause when the tab is hidden,
    and only cards visible on screen change photo. */
!function () {
  'use strict';

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var slowNet = !!(conn && (conn.saveData || /(^|-)2g$/.test(String(conn.effectiveType || ''))));
  var XFADE_MS = 2000;

  /* ---------------- 1. Page transition (fade) ---------------- */
  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
    if (a.protocol !== location.protocol || a.host !== location.host) return;
    if (a.pathname === location.pathname && a.search === location.search) return;
    if (reduce) return;
    ev.preventDefault();
    try {
      if (window.MusicPlayer && window.MusicPlayer.pauseForTransition) window.MusicPlayer.pauseForTransition();
    } catch (e) {}
    document.body.classList.add('page-leaving');
    setTimeout(function () { location.href = a.href; }, 180);
  });
  window.addEventListener('pageshow', function () {
    if (document.body) document.body.classList.remove('page-leaving');
  });

  /* ---------------- 2. Back to top ---------------- */
  function initBackToTop() {
    if (document.getElementById('backToTop')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'backToTop';
    btn.className = 'back-to-top';
    btn.setAttribute('aria-label', 'Kembali ke atas');
    btn.title = 'Kembali ke atas';
    btn.innerHTML = '<i class="fas fa-chevron-up" aria-hidden="true"></i>';
    btn.addEventListener('click', function () {
      try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    });
    document.body.appendChild(btn);

    var ticking = false;
    function update() {
      // Short pages (e.g. My List on mobile) cannot scroll 320px, so lower
      // the threshold to fit the scroll range that is available.
      var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      var limit = Math.min(320, Math.round(maxScroll * 0.35));
      btn.classList.toggle('show', window.scrollY > limit);
      ticking = false;
    }
    function onScrollOrResize() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    update();
  }

  /* ---------------- 3. PhotoXfade (crossfade 2 detik) ---------------- */
  var groups = {}, items = [], io = null, timerStarted = false;

  function ensureIO() {
    if (io || !('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var it = entries[i].target.__xf;
        if (!it) continue;
        it.visible = entries[i].isIntersecting;
        if (it.visible) scheduleItem(it);
      }
    }, { rootMargin: '80px 0px', threshold: 0.01 });
  }

  function PhotoItem(container, group, start) {
    var imgs = container.querySelectorAll('img');
    var front = null, back = null;
    if (imgs.length >= 2) {
      if (imgs[0].classList.contains('active')) { front = imgs[0]; back = imgs[1]; }
      else if (imgs[1].classList.contains('active')) { front = imgs[1]; back = imgs[0]; }
      else { front = imgs[0]; back = imgs[1]; }
      front.classList.add('active'); front.classList.remove('inactive');
      back.classList.add('inactive'); back.classList.remove('active');
      back.removeAttribute('src');
    }
    this.container = container;
    this.group = group;
    this.start = start;
    this.shown = start;
    this.front = front;
    this.back = back;
    this.busy = false;
    this.visible = false;
    container.__xf = this;
  }

  PhotoItem.prototype.show = function (idx) {
    var g = this.group;
    if (!this.front || !this.back || idx === this.shown) { this.shown = idx; return; }
    var src = g.pool[idx];
    if (!src) return;
    var self = this;
    var oldImg = this.front;
    var nxt = this.back;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(to);
      nxt.onload = nxt.onerror = null;
      nxt.classList.remove('inactive');
      nxt.classList.add('active');
      oldImg.classList.remove('active');
      oldImg.classList.add('inactive');
      self.front = nxt;
      self.back = oldImg;
      self.shown = idx;
      self.busy = false;
    }
    this.busy = true;
    var to = setTimeout(finish, 1500);
    nxt.onload = finish;
    nxt.onerror = finish;
    nxt.src = src;
    if (nxt.complete && nxt.naturalWidth > 0) finish();
  };

  function scheduleItem(it) {
    if (reduce || slowNet || !it.front) return;
    var g = it.group;
    var target = (it.start + g.tick) % g.pool.length;
    if (it.visible && target !== it.shown && !it.busy) it.show(target);
  }

  function add(container, pool, start, groupKey) {
    if (!container || !pool || pool.length < 2) return null;
    var g = groups[groupKey];
    if (!g) g = groups[groupKey] = { pool: pool, tick: 0, items: [] };
    var s = ((start % g.pool.length) + g.pool.length) % g.pool.length;
    var it = new PhotoItem(container, g, s);
    if (!it.front || !it.back) return null;
    g.items.push(it);
    items.push(it);
    ensureIO();
    if (io) io.observe(container);
    else it.visible = true;
    return it;
  }

  function start() {
    if (timerStarted || reduce || slowNet || !items.length) return;
    timerStarted = true;
    setInterval(function () {
      if (document.hidden) return;
      for (var k in groups) {
        var g = groups[k];
        g.tick = (g.tick + 1) % g.pool.length;
        for (var i = 0; i < g.items.length; i++) scheduleItem(g.items[i]);
      }
    }, XFADE_MS);
  }

  window.PhotoXfade = { add: add, start: start };

  /* ---------------- init ---------------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBackToTop);
  else initBackToTop();
}();
