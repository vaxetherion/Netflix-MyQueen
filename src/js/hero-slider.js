/*! hero-slider.js — Slider hero (crossfade 2 lapis) untuk index/news/mylist.
    Menggunakan window.HERO_SLIDES (data per halaman) + SITE_TEXT.
    Jika foto berikutnya gagal dimuat, foto & judul lama tetap dipakai. */
(function () {
  function init() {
    var slides = window.HERO_SLIDES || [];
    if (!slides.length) return;

    var opts = window.HERO_OPTIONS || {};
    var custom = opts.customContent === true;

    var imgA = document.getElementById('heroSliderImg');
    var imgB = document.getElementById('heroSliderImg2');

    if (!custom) {
      var host = document.getElementById('heroSlider');
      if (!host) return;
      host.innerHTML =
        '<div id="heroSliderImgWrap" class="absolute inset-0 overflow-hidden">' +
          '<img id="heroSliderImg" alt="" fetchpriority="high" decoding="async" class="absolute inset-0 w-full h-full object-cover object-center active" style="opacity:1;transition:opacity .7s ease">' +
          '<img id="heroSliderImg2" alt="" decoding="async" class="absolute inset-0 w-full h-full object-cover object-center inactive" style="opacity:0;transition:opacity .7s ease">' +
        '</div>' +
        '<div class="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent pointer-events-none"></div>' +
        '<div class="absolute inset-0 flex flex-col justify-center items-start px-4 md:px-12 pb-16">' +
          '<div class="max-w-xl">' +
            '<span class="inline-block bg-red-600 text-white text-xs font-bold uppercase tracking-widest px-2 py-1 rounded mb-3">My Queen</span>' +
            '<h2 id="heroSliderTitle" class="text-2xl md:text-4xl font-bold mb-3"></h2>' +
            '<p id="heroSliderDesc" class="text-sm md:text-base text-gray-200 mb-0 max-w-lg"></p>' +
          '</div>' +
        '</div>';
      imgA = document.getElementById('heroSliderImg');
      imgB = document.getElementById('heroSliderImg2');
    } else {
      if (!imgA) return;
      imgA.classList.add('active');
      imgA.classList.remove('inactive');
      imgA.style.opacity = '1';
      imgA.style.transition = imgA.style.transition || 'opacity .7s ease';
      if (!imgB) {
        imgB = imgA.cloneNode(false);
        imgB.id = 'heroSliderImg2';
        imgB.removeAttribute('fetchpriority');
        imgB.setAttribute('decoding', 'async');
        imgB.setAttribute('alt', imgA.getAttribute('alt') || 'Background Image');
        imgB.removeAttribute('srcset');
        imgB.src = '';
        imgA.parentElement.appendChild(imgB);
      }
      imgB.classList.add('inactive');
      imgB.classList.remove('active');
      imgB.style.opacity = '0';
      imgB.style.transition = imgB.style.transition || 'opacity .7s ease';
      [imgA, imgB].forEach(function (img) {
        img.style.position = 'absolute';
        img.style.top = '0';
        img.style.left = '0';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
      });
    }

    var titleEl = document.getElementById(custom ? 'heroTitle' : 'heroSliderTitle');
    var descEl = document.getElementById(custom ? 'heroDesc' : 'heroSliderDesc');
    if (!imgA || !imgB || !titleEl || !descEl) return;

    var current = 0;
    var activeImg = imgA;
    var inactiveImg = imgB;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function slideSrc(idx) {
      var s = slides[idx % slides.length];
      if (window.innerWidth <= 768 && s.imgMobile) return s.imgMobile;
      return s.img;
    }

    function applyText(idx) {
      var s = slides[idx % slides.length] || {};
      titleEl.textContent = s.title || '';
      descEl.textContent = s.desc || '';
    }

    function markActive(show, hide) {
      show.classList.add('active');
      show.classList.remove('inactive');
      show.style.opacity = '1';
      hide.classList.add('inactive');
      hide.classList.remove('active');
      hide.style.opacity = '0';
    }

    (function setFirst() {
      var src = slideSrc(0);
      applyText(0);
      markActive(activeImg, inactiveImg);
      if (src) {
        var abs = new URL(src, window.location.href).href;
        if (activeImg.getAttribute('src') !== abs) activeImg.src = src;
      }
      inactiveImg.removeAttribute('src');
    })();

    function goTo(nextIndex) {
      nextIndex = ((nextIndex % slides.length) + slides.length) % slides.length;
      var src = slideSrc(nextIndex);

      var activeSrc = activeImg.getAttribute('src') || '';
      var activeAbs = activeSrc ? new URL(activeSrc, window.location.href).href : '';
      var nextAbs = src ? new URL(src, window.location.href).href : '';
      if (nextAbs && activeAbs === nextAbs) {
        current = nextIndex;
        applyText(nextIndex);
        return;
      }

      var done = false;
      var loader = new Image();
      function onReady() {
        if (done) return;
        done = true;
        inactiveImg.src = src;
        applyText(nextIndex);
        markActive(inactiveImg, activeImg);
        var tmp = activeImg;
        activeImg = inactiveImg;
        inactiveImg = tmp;
        current = nextIndex;
      }
      function onFail() {
        if (done) return;
        done = true;
        inactiveImg.removeAttribute('src');
        inactiveImg.classList.add('inactive');
        inactiveImg.classList.remove('active');
        inactiveImg.style.opacity = '0';
        current = nextIndex;
      }
      loader.onload = onReady;
      loader.onerror = onFail;
      loader.src = src;
      if (loader.complete && loader.naturalWidth > 0) {
        onReady();
      }
    }

    function advance() {
      goTo(current + 1);
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY || window.pageYOffset || 0;
        var t = window.innerWidth > 768 ? 'translate3d(0,' + (y * 0.25) + 'px,0) scale(1.12)' : 'none';
        imgA.style.transform = t;
        imgB.style.transform = t;
        ticking = false;
      });
    }, { passive: true });

    if (!reduced && slides.length > 1) {
      setInterval(advance, 7000);
    }

    window.addEventListener('resize', function () {
      var want = slideSrc(current);
      if (!want) return;
      var abs = new URL(want, window.location.href).href;
      if (activeImg.getAttribute('src') && new URL(activeImg.getAttribute('src'), window.location.href).href !== abs) {
        activeImg.src = want;
      }
    });

    if (window.DebugHud) {
      window.DebugHud.register('debugHeroHud', 'hero');
      window.DebugHud.update('debugHeroHud',
        'hero-slider    : ' + (custom ? 'custom (index)' : 'default (news/mylist)') +
        '\nslide aktif     : ' + (current + 1) + '/' + slides.length +
        '\njudul           : ' + ((slides[current] && slides[current].title) || '-')
      );
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
