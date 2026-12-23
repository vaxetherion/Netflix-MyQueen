/*! hero-slider.js — Hero photo slider (crossfade every 2 seconds) for
    index/news/mylist. Uses window.HERO_SLIDES + SITE_TEXT.
    Aspect-ratio matching: portrait hero box → 9:16 photo (imgMobile),
    landscape hero box → 16:9 photo (img).
    All pages use two stacked layers: the new photo fades in over the old
    one. If the new photo fails or times out, the old photo stays visible. */
!function () {
  var INTERVAL_MS = 2000;
  var SWAP_MS = 750;
  var LOAD_TIMEOUT_MS = 4000;

  function isReduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function pickSrc(img, slide) {
    if (!slide) return '';
    var box = img.parentNode && img.parentNode.getBoundingClientRect ? img.parentNode.getBoundingClientRect() : null;
    var portrait = box && box.width > 0 && box.height > 0 ? box.height > box.width : window.innerWidth <= 768;
    return portrait && slide.imgMobile ? slide.imgMobile : (slide.img || slide.imgMobile || '');
  }

  function updateDebug(label, slides, idx) {
    if (!window.DebugHud) return;
    var s = slides[idx % slides.length];
    window.DebugHud.update('debugHeroHud',
      'hero-slider    : ' + label + '\n' +
      'slide aktif     : ' + (idx % slides.length) + '/' + slides.length + '\n' +
      'judul           : ' + (s && s.title ? s.title.slice(0, 40) : '-'));
  }

  function runAuto(reduce, step, onResize) {
    if (reduce) return;
    setInterval(function () {
      if (!document.hidden) step();
    }, INTERVAL_MS);
    var timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(onResize, 150);
    }, { passive: true });
  }

  /* index.html supplies its own hero markup (#heroSliderImg/#heroTitle/#heroDesc).
     news/mylist use an empty #heroSlider that this script fills in. */
  function createHero() {
    var custom = (window.HERO_OPTIONS || {}).customContent === true;
    if (custom) {
      var img = document.getElementById('heroSliderImg');
      var titleEl = document.getElementById('heroTitle');
      var descEl = document.getElementById('heroDesc');
      if (!img || !titleEl || !descEl) return null;
      var parent = img.parentNode;
      // JS picks the photo ratio, so the <picture><source> switch is not needed.
      Array.prototype.slice.call(parent.querySelectorAll('source')).forEach(function (s) { s.remove(); });
      img.classList.add('xfade-img', 'active');
      var second = document.createElement('img');
      second.id = 'heroSliderImg2';
      second.alt = '';
      second.decoding = 'async';
      second.className = 'xfade-img inactive';
      parent.appendChild(second);
      return { layers: [img, second], titleEl: titleEl, descEl: descEl, label: 'custom (index)' };
    }

    var host = document.getElementById('heroSlider');
    if (!host) return null;
    host.innerHTML =
      '<div id="heroSliderImgWrap" class="absolute inset-0 overflow-hidden">' +
      '<img id="heroSliderImg" alt="" fetchpriority="high" decoding="async" class="xfade-img active">' +
      '<img id="heroSliderImg2" alt="" decoding="async" class="xfade-img inactive">' +
      '</div>' +
      '<div class="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent pointer-events-none"></div>' +
      '<div class="absolute inset-0 flex flex-col justify-center items-start px-4 md:px-12 pb-16">' +
      '<div class="max-w-xl fade-in-up"><span class="inline-block bg-red-600 text-white text-xs font-bold uppercase tracking-widest px-2 py-1 rounded mb-3">My Queen</span>' +
      '<h2 id="heroSliderTitle" class="text-2xl md:text-4xl font-bold mb-3"></h2>' +
      '<p id="heroSliderDesc" class="text-sm md:text-base text-gray-200 mb-0 max-w-lg"></p>' +
      '</div></div>';
    var layers = [document.getElementById('heroSliderImg'), document.getElementById('heroSliderImg2')];
    var title = document.getElementById('heroSliderTitle');
    var desc = document.getElementById('heroSliderDesc');
    if (!layers[0] || !layers[1] || !title || !desc) return null;
    return { layers: layers, titleEl: title, descEl: desc, label: 'default (news/mylist)' };
  }

  function startSlider(slides, reduce, hero) {
    var layers = hero.layers;
    var titleEl = hero.titleEl;
    var descEl = hero.descEl;
    var idx = 0, front = 0, swapping = false;

    function setText(slide) {
      titleEl.textContent = slide.title || '';
      descEl.textContent = slide.desc || '';
      updateDebug(hero.label, slides, idx);
    }

    function setLayer(img, on) {
      img.classList.toggle('active', on);
      img.classList.toggle('inactive', !on);
    }

    function showInstant(slide) {
      var src = pickSrc(layers[0], slide);
      setLayer(layers[1 - front], false);
      setLayer(layers[front], true);
      if (src) layers[front].src = src;
      setText(slide);
    }

    function show(n) {
      var slide = slides[n % slides.length];
      if (!slide) return;
      var src = pickSrc(layers[front], slide);
      if (!src) { setText(slide); return; }
      var abs = new URL(src, location.href).href;
      if (layers[front].src === abs) { setText(slide); return; }
      if (reduce) { showInstant(slide); return; }
      if (swapping) return;
      swapping = true;

      var cur = layers[front];
      var nxtIndex = 1 - front;
      var nxt = layers[nxtIndex];
      var done = false;
      var timer = setTimeout(cancel, LOAD_TIMEOUT_MS);

      function cleanup() {
        done = true;
        clearTimeout(timer);
        nxt.onload = nxt.onerror = null;
      }

      function finish() {
        if (done) return;
        cleanup();
        setText(slide);
        // The new layer is still at opacity 0, so it fades in over the old one.
        setLayer(nxt, true);
        setLayer(cur, false);
        front = nxtIndex;
        setTimeout(function () { swapping = false; }, SWAP_MS);
      }

      // Failed or too slow: drop the new photo, keep the old photo and text.
      function cancel() {
        if (done) return;
        cleanup();
        setLayer(nxt, false);
        nxt.removeAttribute('src');
        swapping = false;
      }

      nxt.onload = finish;
      nxt.onerror = cancel;
      setLayer(nxt, false);
      nxt.src = src;
      if (nxt.complete) {
        if (nxt.naturalWidth > 0) finish();
        else cancel();
      }
    }

    showInstant(slides[0]);
    runAuto(reduce, function () {
      idx = (idx + 1) % slides.length;
      show(idx);
    }, function () {
      showInstant(slides[idx % slides.length]);
    });
  }

  function init() {
    var slides = window.HERO_SLIDES || [];
    if (!slides.length) return;
    var hero = createHero();
    if (!hero) return;
    if (window.DebugHud) window.DebugHud.register('debugHeroHud', 'hero');
    startSlider(slides, isReduced(), hero);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}();
