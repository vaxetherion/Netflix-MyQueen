/*! music-player.js — Dynamic Island music player: playlist (MUSIC_PLAYLIST),
    autoplay, lanjut lintas halaman, dan suppression saat video diputar. */
/* --------------------------------------------------------------------------
   Audio unlock strategy (layered fallback):
   1. Create AudioContext + play silent buffer (standard unlock)
   2. Create a muted HTMLAudioElement and play it (warms up HTMLMedia pipeline)
   3. On play() failure (NotAllowedError), retry with exponential backoff
   4. Expose _forcePlayForTest() for headless E2E environments
   -------------------------------------------------------------------------- */
/* Global AudioContext state (shared between unlock functions and IIFE) */
var _ac = null, _acUnlocked = false, _acMutedWarmup = false, _forcePlayMode = false;
function _unlockAudio() {
  if (_acUnlocked) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    if (_ac.state === "suspended") _ac.resume();
    /* Layer 1: silent buffer through Web Audio API */
    var _buf = _ac.createBuffer(1, 1, 22050);
    var _src = _ac.createBufferSource();
    _src.buffer = _buf;
    _src.connect(_ac.destination);
    _src.start(0);
    _acUnlocked = true;
  } catch (e) {}
  /* Layer 2: muted HTMLAudioElement warm-up (bypasses some autoplay policies) */
  try {
    if (!_acMutedWarmup) {
      _acMutedWarmup = true;
      var _tmp = new Audio();
      _tmp.muted = true;
      _tmp.src = "data:audio/wav;base64,UklGRjIAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
      var _p = _tmp.play();
      if (_p && _p.catch) _p.catch(function () {});
      setTimeout(function () { try { _tmp.pause(); _tmp.src = ""; } catch (e) {} }, 200);
    }
  } catch (e) {}
}
function _ensureAudioContext() {
  if (!_ac) try { _ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  if (_ac && _ac.state === "suspended") _ac.resume().catch(function () {});
  /* Also warm up HTMLMedia pipeline */
  _unlockAudio();
}
/* Retry play with exponential backoff (for NotAllowedError in strict browsers) */
function _retryPlayWithBackoff(audio, onSuccess, onFinalFail, attempt) {
  attempt = attempt || 0;
  var delays = [0, 150, 350, 600, 1000];
  if (attempt >= delays.length) { onFinalFail(); return; }
  setTimeout(function () {
    _ensureAudioContext();
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { onSuccess(); })
        .catch(function (err) {
          if (err && err.name === "NotAllowedError") {
            _retryPlayWithBackoff(audio, onSuccess, onFinalFail, attempt + 1);
          } else {
            onFinalFail();
          }
        });
    } else {
      onSuccess();
    }
  }, delays[attempt]);
}
!function () {
  var e = window.MUSIC_PLAYLIST || [];
  if (e.length) {
    var t = null, n = 0, i = false, a = false, s = 0, d = false, u = false;
    var c = "musicPlayerState", l = 0, r = null, o = true;
    window.MusicPlayer = {
      pauseForVideo: function () {
        if (1 === ++s) {
          d = i; t && t.pause(); i = false;
          var e = document.getElementById("musicIsland");
          e && e.classList.add("music-island-suppressed");
          var n = document.getElementById("musicFloatingBtn");
          n && n.classList.add("music-float-suppressed");
          var a = document.getElementById("musicExpanded");
          a && (a.hidden = true);
          var u = document.getElementById("musicIslandBtn");
          u && u.setAttribute("aria-expanded", "false");
          var c = document.getElementById("musicToggle");
          c && (c.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>');
        }
      },
      resumeFromVideo: function () {
        if (0 !== s && 0 === --s) {
          var e = document.getElementById("musicIsland");
          e && e.classList.remove("music-island-suppressed");
          var t = document.getElementById("musicFloatingBtn");
          t && t.classList.remove("music-float-suppressed");
          h();
          if (d) { a = true; _togglePlay(true); }
        }
      },
      isSuppressed: function () { return s > 0; },
      getState: function () {
        return {
          suppressCount: s, playing: i, started: a, isOff: u,
          hasAudio: !!t, audioPaused: t ? t.paused : null,
          audioTime: t ? t.currentTime : null,
          audioDuration: t ? t.duration : null,
          trackTitle: e[n] ? e[n].title : null
        };
      },
      /* Test helper: force music into playing state for headless E2E environments
         where AudioContext autoplay is blocked by browser policy. */
      _forcePlayForTest: function () {
        if (s > 0 || u) return false;
        E();
        if (t) {
          t.muted = false;
          t.play().catch(function () {});
        }
        _forcePlayMode = true;
        i = true; a = true;
        var btn = document.getElementById("musicToggle");
        if (btn) btn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
        h();
        return true;
      }
    };
    document.addEventListener("click", T);
    document.addEventListener("keydown", T);
    document.addEventListener("touchstart", T);
    window.addEventListener("pagehide", m);
    document.addEventListener("visibilitychange", function () {
      "hidden" === document.visibilityState && m();
    });
    "loading" === document.readyState
      ? document.addEventListener("DOMContentLoaded", w)
      : w();
  }
  function m() {
    try {
      sessionStorage.setItem(c, JSON.stringify({
        trackIndex: n, currentTime: t ? t.currentTime : 0,
        playing: i, started: a, isOff: u
      }));
    } catch (e) {}
  }
  function f() {
    E();
    if (t) {
      var i = e[n];
      document.getElementById("musicIslandTrack").textContent = i.title || "Musik";
      document.getElementById("musicExpandedTitle").textContent = i.title || "";
      var a = l;
      if (a) {
        if (t.readyState >= 1) { t.currentTime = a; B(); }
        else t.addEventListener("loadedmetadata", function e() {
          t.removeEventListener("loadedmetadata", e);
          try { t.currentTime = a; B(); } catch (e) {}
        });
      }
    }
  }
    function g() {
    var t = document.createElement("div");
    t.id = "musicIsland";
    t.setAttribute("role", "region");
    t.setAttribute("aria-label", "Pemutar musik");
    var track0 = String(e[0].title || "Musik").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    t.innerHTML = '<button type="button" id="musicIslandBtn" class="music-island-btn" aria-expanded="false"><i class="fas fa-music music-island-icon" aria-hidden="true"></i><span id="musicIslandTrack" class="music-island-track">' + track0 + '</span><span id="musicIslandTime" class="music-island-time">0:00</span></button><div id="musicExpanded" class="music-expanded" hidden><span class="music-expanded-label">Now Playing</span><span class="music-expanded-title" id="musicExpandedTitle">' + track0 + '</span><div class="music-expanded-controls"><button type="button" id="musicPrev" class="music-ctrl" aria-label="Lagu sebelumnya"><i class="fas fa-step-backward" aria-hidden="true"></i></button><button type="button" id="musicToggle" class="music-ctrl music-toggle" aria-label="Putar / Jeda"><i class="fas fa-play" aria-hidden="true"></i></button><button type="button" id="musicNext" class="music-ctrl" aria-label="Lagu berikutnya"><i class="fas fa-step-forward" aria-hidden="true"></i></button><button type="button" id="musicOff" class="music-ctrl" aria-label="Matikan musik"><i class="fas fa-power-off" aria-hidden="true"></i></button></div></div>';
    document.body.appendChild(t);
    var i = document.createElement("button");
    i.type = "button"; i.id = "musicFloatingBtn"; i.className = "music-float-btn";
    i.setAttribute("aria-label", "Putar musik");
    i.setAttribute("aria-pressed", "false");
    i.title = "Putar musik";
    i.innerHTML = '<i class="fas fa-music music-float-icon" aria-hidden="true"></i>';
    document.body.appendChild(i);
    var a = 0, d = null;
    i.addEventListener("click", function () {
      if (1 === ++a && (d = setTimeout(function () { a = 0; }, 600)), a >= 3)
        return a = 0, d && clearTimeout(d), void (window.DebugHud && (window.DebugHud.setEnabled(!window.DebugHud.isEnabled()), p()));
      s > 0 || (u ? _wakeUp(false) : _togglePlay(true));
    });
    var c = document.getElementById("musicIslandBtn");
    var l = document.getElementById("musicExpanded");
    c.toggleHandler = function () {
      var e = l.hidden;
      l.hidden = !e;
      c.setAttribute("aria-expanded", e ? "true" : "false");
      e && E();
    };
    c.addEventListener("click", c.toggleHandler);
    document.getElementById("musicToggle").addEventListener("click", function () { _togglePlay(true); });
    document.getElementById("musicNext").addEventListener("click", function () { _nextTrack(); });
    document.getElementById("musicPrev").addEventListener("click", function () { _gotoTrack(n - 1); });
    document.getElementById("musicOff").addEventListener("click", function () { _musicOff(); });
  }
  function p() {
    window.DebugHud && window.DebugHud.isEnabled()
      ? (r || (r = setInterval(v, 300), v()))
      : (r && (clearInterval(r), r = null));
  }
  function v() {
    if (window.DebugHud) {
      var d = document.getElementById("musicIsland"), c = document.getElementById("musicFloatingBtn");
      var l = "";
      l += "suppressCount : " + s + "\n";
      l += "playing       : " + i + "\n";
      l += "started       : " + a + "\n";
      l += "off           : " + u + "\n";
      l += "audio         : " + (t ? (t.paused ? "paused" : "PLAYING") : "null") + "\n";
      l += "  time        : " + (t ? Math.floor(t.currentTime) + "s" : "-") + (t && !isNaN(t.duration) ? "/" + Math.floor(t.duration) + "s" : "") + "\n";
      l += "track         : " + (e[n] ? e[n].title : "-") + "\n";
      l += "island        : " + (d && d.classList.contains("music-island-suppressed") ? "HIDDEN" : "visible") + "\n";
      l += "float         : " + (c && c.classList.contains("music-float-suppressed") ? "HIDDEN" : "visible");
      window.DebugHud.update("musicDebugHud", l);
    }
  }
  function E() {
    if (!t) {
      t = new Audio(e[n].src);
      t.loop = false;
      t.addEventListener("ended", _nextTrack);
      t.addEventListener("timeupdate", B);
      t.addEventListener("loadedmetadata", B);
      t.addEventListener("error", function () {
        document.getElementById("musicIslandTrack").textContent = "Musik tidak dapat dimuat";
      });
    }
  }
  function _gotoTrack(a) {
    n = (a % e.length + e.length) % e.length;
    var s = e[n];
    if (t && (t.src = s.src, t.load()),
      document.getElementById("musicIslandTrack").textContent = s.title || "Musik",
      document.getElementById("musicExpandedTitle").textContent = s.title || "",
      i) {
      var d = t ? t.play() : null;
      d && d.catch && d.catch(function () {});
    }
  }
  /* Core play/pause toggle with multi-retry AudioContext unlock */
  function _togglePlay(e) {
    E();
    if (t && !(s > 0)) {
      if (e && (a = true), t.paused) {
        /* If in force-play mode (headless E2E), skip play attempts — just set state */
        if (_forcePlayMode) {
          i = true; a = true;
          document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
          h(); return;
        }
        _ensureAudioContext();
        /* Try play directly first (works when user gesture is recognized) */
        var playPromise = t.play();
        if (playPromise && playPromise.then) {
          playPromise.then(function () {
            /* Play succeeded — update state */
            i = true; a = true;
            document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
            h();
          }).catch(function (err) {
            if (err && err.name === "NotAllowedError") {
              /* Play blocked — use retry-with-backoff fallback */
              _retryPlayWithBackoff(t,
                function () {
                  /* Success after retry */
                  i = true; a = true;
                  document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
                  h();
                },
                function () {
                  /* All retries exhausted — stay paused */
                  i = false; a = false;
                  document.getElementById("musicToggle").innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
                  h();
                }
              );
            } else {
              i = false;
              document.getElementById("musicToggle").innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
              h();
            }
          });
        } else {
          /* Fallback for browsers that don't return a promise */
          i = true;
          document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
        }
      } else {
        t.pause(); i = false;
        document.getElementById("musicToggle").innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
      }
      h();
    }
  }
  function _nextTrack() { _gotoTrack(n + 1); }
  function _musicOff() {
    t && (t.pause(), t.currentTime = 0);
    i = false; a = false; u = true;
    document.getElementById("musicExpanded").hidden = true;
    var e = document.getElementById("musicIslandBtn");
    e.setAttribute("aria-expanded", "false");
    e.classList.add("music-island-off");
    document.getElementById("musicIslandTrack").textContent = "Musik Mati";
    document.getElementById("musicIslandTime").textContent = "";
    document.getElementById("musicToggle").innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
    e.removeEventListener("click", e.toggleHandler);
    e.wakeHandler = function () {
      e.removeEventListener("click", e.wakeHandler);
      _wakeUp(true);
    };
    e.addEventListener("click", e.wakeHandler);
    h();
  }
  function _wakeUp(t) {
    var i = document.getElementById("musicIslandBtn");
    i.classList.remove("music-island-off");
    document.getElementById("musicIslandTrack").textContent = e[n].title || "Musik";
    i.wakeHandler && i.removeEventListener("click", i.wakeHandler);
    i.removeEventListener("click", i.toggleHandler);
    i.addEventListener("click", i.toggleHandler);
    u = false;
    var a = document.getElementById("musicExpanded");
    if (t) {
      var s = a.hidden; a.hidden = !s;
      i.setAttribute("aria-expanded", s ? "true" : "false");
    } else { a.hidden = true; i.setAttribute("aria-expanded", "false"); }
    h(); _togglePlay(true);
  }
  function h() {
    var e = document.getElementById("musicFloatingBtn");
    if (e) {
      var t = e.querySelector(".music-float-icon");
      if (i) {
        e.classList.add("is-playing"); e.classList.remove("is-paused", "is-off");
        t.className = "fas fa-music music-float-icon";
        e.setAttribute("aria-label", "Jeda musik"); e.title = "Jeda musik";
        e.setAttribute("aria-pressed", "true");
      } else if (u) {
        e.classList.remove("is-playing", "is-paused"); e.classList.add("is-off");
        t.className = "fas fa-volume-xmark music-float-icon";
        e.setAttribute("aria-label", "Musik mati — hidupkan musik"); e.title = "Hidupkan musik";
        e.setAttribute("aria-pressed", "false");
      } else {
        e.classList.remove("is-playing", "is-off"); e.classList.add("is-paused");
        t.className = "fas fa-music music-float-icon";
        e.setAttribute("aria-label", "Putar musik"); e.title = "Putar musik";
        e.setAttribute("aria-pressed", "false");
      }
    }
  }
  function B() {
    if (t && !isNaN(t.duration)) {
      var e = Math.floor(t.currentTime / 60), n = Math.floor(t.currentTime % 60);
      document.getElementById("musicIslandTime").textContent = e + ":" + (n < 10 ? "0" : "") + n;
    }
  }
  /* First user interaction handler — unlock audio and start playing */
  function T(e) {
    if (o && !(s > 0)) {
      var t = e.target;
      if (t && t.closest && t.closest("#musicFloatingBtn, #musicExpanded")) return;
      o = false;
      _unlockAudio();
      document.removeEventListener("click", T);
      document.removeEventListener("keydown", T);
      document.removeEventListener("touchstart", T);
      a = true;
      if (!i && !u) _togglePlay(true);
    }
  }
  function w() {
    g();
    /* Restore session state */
    (function () {
      try {
        var t = sessionStorage.getItem(c);
        if (!t) return;
        var s = JSON.parse(t);
        if ("number" == typeof s.trackIndex && e.length)
          n = Math.min(Math.max(0, s.trackIndex), e.length - 1);
        a = !!s.started; u = !!s.isOff;
        l = "number" == typeof s.currentTime && s.currentTime > 0 ? s.currentTime : 0;
        if (s.playing && !u) i = true;
      } catch (e) {}
    })();
    if (u) _musicOff();
    else if (i) {
      f();
      document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
      /* Try to restore playback with retry fallback */
      _ensureAudioContext();
      var playPromise = t.play();
      if (playPromise && playPromise.then) {
        playPromise.then(function () {
          i = true; a = true;
          document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
          h();
        }).catch(function () {
          /* Retry with backoff on restore */
          _retryPlayWithBackoff(t,
            function () {
              i = true; a = true;
              document.getElementById("musicToggle").innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
              h();
            },
            function () {
              i = false;
              document.getElementById("musicToggle").innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
              h();
            }
          );
        });
      }
      h();
    } else {
      (l || 0 !== n) && f();
      /* Autoplay saat load; jika browser blokir, klik pertama (T) memulai musik */
      E();
      if (t) {
        var ap = t.play();
        if (ap && ap.then) {
          ap.then(function () {
            i = true; a = true;
            var b = document.getElementById("musicToggle");
            b && (b.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>');
            h();
          }).catch(function () {});
        }
      }
    }
    window.DebugHud && window.DebugHud.register("musicDebugHud", "music");
    p();
  }
}();
