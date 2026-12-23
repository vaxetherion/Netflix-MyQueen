/*! music-player.js — Dynamic Island music player: playlist (MUSIC_PLAYLIST),
    autoplay, continue across pages, and suppression while a video plays.
    Audio output comes straight from one HTMLAudioElement. An AudioContext
    with a silent buffer unlocks autoplay once, then closes. */
!function () {
  var playlist = window.MUSIC_PLAYLIST || [];
  if (!playlist.length) return;

  var STATE_KEY = "musicPlayerState";
  var RETRY_DELAYS = [0, 150, 350, 600, 1000];

  var audio = null;
  var index = 0;
  var playing = false;
  var started = false;
  var off = false;
  var suppressCount = 0;
  var wasPlayingBeforeVideo = false;
  var autoStart = true;
  var savedTime = 0;
  var debugTimer = null;
  var acUnlocked = false;
  var forcePlayMode = false;
  var fadeTimer = null;

  /* ---------------- audio helpers ---------------- */

  function unlockAudio() {
    if (acUnlocked) return;
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      var src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
      acUnlocked = true;
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 400);
    } catch (e) {}
  }

  /* Fade the volume in so the start of a song does not pop. */
  function fadeIn(audioEl) {
    if (!audioEl) return;
    clearInterval(fadeTimer);
    if (forcePlayMode) { audioEl.volume = 1; return; }
    var v = 0;
    audioEl.volume = 0;
    fadeTimer = setInterval(function () {
      if (audioEl.paused) { clearInterval(fadeTimer); fadeTimer = null; return; }
      v = Math.min(1, v + 0.1);
      audioEl.volume = v;
      if (v >= 1) { clearInterval(fadeTimer); fadeTimer = null; }
    }, 25);
  }

  /* Retry play() with backoff when the browser blocks autoplay. */
  function retryPlay(onSuccess, onFinalFail, attempt) {
    attempt = attempt || 0;
    if (attempt >= RETRY_DELAYS.length) { onFinalFail(); return; }
    setTimeout(function () {
      unlockAudio();
      var p = audio.play();
      if (p && p.then) {
        p.then(onSuccess).catch(function (err) {
          if (err && err.name === "NotAllowedError") retryPlay(onSuccess, onFinalFail, attempt + 1);
          else onFinalFail();
        });
      } else {
        onSuccess();
      }
    }, RETRY_DELAYS[attempt]);
  }

  /* Play the current track, then report success or failure. */
  function startPlayback(onFail) {
    if (forcePlayMode) {
      playing = true; started = true;
      setToggleIcon(true);
      syncFloatButton();
      return;
    }
    unlockAudio();
    var p = audio.play();
    if (!p || !p.then) { markPlaying(); return; }
    p.then(markPlaying).catch(function (err) {
      if (err && err.name === "NotAllowedError") retryPlay(markPlaying, onFail || pauseAfterFail);
      else if (onFail) onFail();
      else pauseAfterFail();
    });
  }

  function markPlaying() {
    playing = true; started = true;
    fadeIn(audio);
    setToggleIcon(true);
    syncFloatButton();
  }

  function pauseAfterFail() {
    playing = false;
    setToggleIcon(false);
    syncFloatButton();
  }

  function setToggleIcon(isPlaying) {
    var btn = document.getElementById("musicToggle");
    if (btn) btn.innerHTML = '<i class="fas fa-' + (isPlaying ? "pause" : "play") + '" aria-hidden="true"></i>';
  }

  function syncFloatButton() {
    var btn = document.getElementById("musicFloatingBtn");
    if (!btn) return;
    var icon = btn.querySelector(".music-float-icon");
    if (playing) {
      btn.classList.add("is-playing"); btn.classList.remove("is-paused", "is-off");
      icon.className = "fas fa-music music-float-icon";
      btn.setAttribute("aria-label", "Jeda musik"); btn.title = "Jeda musik";
      btn.setAttribute("aria-pressed", "true");
    } else if (off) {
      btn.classList.remove("is-playing", "is-paused"); btn.classList.add("is-off");
      icon.className = "fas fa-volume-xmark music-float-icon";
      btn.setAttribute("aria-label", "Musik mati — hidupkan musik"); btn.title = "Hidupkan musik";
      btn.setAttribute("aria-pressed", "false");
    } else {
      btn.classList.remove("is-playing", "is-off"); btn.classList.add("is-paused");
      icon.className = "fas fa-music music-float-icon";
      btn.setAttribute("aria-label", "Putar musik"); btn.title = "Putar musik";
      btn.setAttribute("aria-pressed", "false");
    }
  }

  function ensureAudio() {
    if (audio) return;
    audio = new Audio();
    audio.preload = "auto";
    audio.playsInline = true;
    audio.volume = 1;
    audio.src = playlist[index].src;
    audio.addEventListener("ended", nextTrack);
    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateTime);
    audio.addEventListener("error", function () {
      var el = document.getElementById("musicIslandTrack");
      if (el) el.textContent = "Musik tidak dapat dimuat";
    });
  }

  function updateTime() {
    if (!audio || isNaN(audio.duration)) return;
    var m = Math.floor(audio.currentTime / 60), s = Math.floor(audio.currentTime % 60);
    document.getElementById("musicIslandTime").textContent = m + ":" + (s < 10 ? "0" : "") + s;
  }

  function saveState() {
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify({
        trackIndex: index,
        currentTime: audio ? audio.currentTime : 0,
        playing: playing,
        started: started,
        isOff: off
      }));
    } catch (e) {}
  }

  function applyTrack() {
    ensureAudio();
    var track = playlist[index];
    document.getElementById("musicIslandTrack").textContent = track.title || "Musik";
    document.getElementById("musicExpandedTitle").textContent = track.title || "";
    if (!savedTime) return;
    if (audio.readyState >= 1) {
      audio.currentTime = savedTime;
      updateTime();
    } else {
      audio.addEventListener("loadedmetadata", function onMeta() {
        audio.removeEventListener("loadedmetadata", onMeta);
        try { audio.currentTime = savedTime; updateTime(); } catch (e) {}
      });
    }
  }

  /* ---------------- playback controls ---------------- */

  function togglePlay(requestStart) {
    ensureAudio();
    if (!audio || suppressCount > 0) return;
    if (requestStart) started = true;
    if (audio.paused) {
      startPlayback(function () { playing = false; started = false; pauseAfterFail(); });
    } else {
      audio.pause();
      pauseAfterFail();
    }
  }

  function gotoIndex(next) {
    index = (next % playlist.length + playlist.length) % playlist.length;
    var track = playlist[index];
    if (audio) {
      audio.pause();
      audio.src = track.src;
      audio.load();
    }
    document.getElementById("musicIslandTrack").textContent = track.title || "Musik";
    document.getElementById("musicExpandedTitle").textContent = track.title || "";
    if (playing && audio) {
      var p = audio.play();
      if (p && p.then) p.then(function () { fadeIn(audio); }).catch(function () {});
      else fadeIn(audio);
    }
  }

  function nextTrack() { gotoIndex(index + 1); }

  function musicOff() {
    if (audio) { audio.pause(); audio.currentTime = 0; }
    playing = false; started = false; off = true;
    document.getElementById("musicExpanded").hidden = true;
    var btn = document.getElementById("musicIslandBtn");
    btn.setAttribute("aria-expanded", "false");
    btn.classList.add("music-island-off");
    document.getElementById("musicIslandTrack").textContent = "Musik Mati";
    document.getElementById("musicIslandTime").textContent = "";
    setToggleIcon(false);
    btn.removeEventListener("click", toggleExpanded);
    btn.addEventListener("click", wakeFromOff);
    syncFloatButton();
  }

  function wakeFromOff() {
    var btn = document.getElementById("musicIslandBtn");
    btn.removeEventListener("click", wakeFromOff);
    wakeUp(true);
  }

  function wakeUp(toggle) {
    var btn = document.getElementById("musicIslandBtn");
    btn.classList.remove("music-island-off");
    document.getElementById("musicIslandTrack").textContent = playlist[index].title || "Musik";
    btn.removeEventListener("click", toggleExpanded);
    btn.addEventListener("click", toggleExpanded);
    off = false;
    var expanded = document.getElementById("musicExpanded");
    if (toggle) {
      expanded.hidden = !expanded.hidden;
      btn.setAttribute("aria-expanded", expanded.hidden ? "false" : "true");
    } else {
      expanded.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
    syncFloatButton();
    togglePlay(true);
  }

  function toggleExpanded() {
    var expanded = document.getElementById("musicExpanded");
    var open = expanded.hidden;
    expanded.hidden = !open;
    this.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) ensureAudio();
  }

  /* ---------------- DOM ---------------- */

  function buildDom() {
    var island = document.createElement("div");
    island.id = "musicIsland";
    island.setAttribute("role", "region");
    island.setAttribute("aria-label", "Pemutar musik");
    island.innerHTML = '<button type="button" id="musicIslandBtn" class="music-island-btn" aria-expanded="false"><i class="fas fa-music music-island-icon" aria-hidden="true"></i><span id="musicIslandTrack" class="music-island-track">' + (playlist[0].title || "Musik") + '</span><span id="musicIslandTime" class="music-island-time">0:00</span></button><div id="musicExpanded" class="music-expanded" hidden><span class="music-expanded-label">Now Playing</span><span class="music-expanded-title" id="musicExpandedTitle">' + (playlist[0].title || "") + '</span><div class="music-expanded-controls"><button type="button" id="musicPrev" class="music-ctrl" aria-label="Lagu sebelumnya"><i class="fas fa-step-backward" aria-hidden="true"></i></button><button type="button" id="musicToggle" class="music-ctrl music-toggle" aria-label="Putar / Jeda"><i class="fas fa-play" aria-hidden="true"></i></button><button type="button" id="musicNext" class="music-ctrl" aria-label="Lagu berikutnya"><i class="fas fa-step-forward" aria-hidden="true"></i></button><button type="button" id="musicOff" class="music-ctrl" aria-label="Matikan musik"><i class="fas fa-power-off" aria-hidden="true"></i></button></div></div>';
    document.body.appendChild(island);

    var float = document.createElement("button");
    float.type = "button"; float.id = "musicFloatingBtn"; float.className = "music-float-btn";
    float.setAttribute("aria-label", "Putar musik");
    float.setAttribute("aria-pressed", "false");
    float.title = "Putar musik";
    float.innerHTML = '<i class="fas fa-music music-float-icon" aria-hidden="true"></i>';
    document.body.appendChild(float);

    // Three quick taps on the floating button toggle the debug HUD.
    var taps = 0, tapTimer = null;
    float.addEventListener("click", function () {
      if (++taps === 1) tapTimer = setTimeout(function () { taps = 0; }, 600);
      if (taps >= 3) {
        taps = 0;
        clearTimeout(tapTimer);
        if (window.DebugHud) { window.DebugHud.setEnabled(!window.DebugHud.isEnabled()); refreshDebugLoop(); }
        return;
      }
      if (suppressCount > 0) return;
      if (off) wakeUp(false);
      else togglePlay(true);
    });

    document.getElementById("musicIslandBtn").addEventListener("click", toggleExpanded);
    document.getElementById("musicToggle").addEventListener("click", function () { togglePlay(true); });
    document.getElementById("musicNext").addEventListener("click", nextTrack);
    document.getElementById("musicPrev").addEventListener("click", function () { gotoIndex(index - 1); });
    document.getElementById("musicOff").addEventListener("click", musicOff);
  }

  /* ---------------- debug HUD ---------------- */

  function debugLine() {
    var island = document.getElementById("musicIsland"), float = document.getElementById("musicFloatingBtn");
    var l = "";
    l += "suppressCount : " + suppressCount + "\n";
    l += "playing       : " + playing + "\n";
    l += "started       : " + started + "\n";
    l += "off           : " + off + "\n";
    l += "audio         : " + (audio ? (audio.paused ? "paused" : "PLAYING") : "null") + "\n";
    l += "  time        : " + (audio ? Math.floor(audio.currentTime) + "s" : "-") + (audio && !isNaN(audio.duration) ? "/" + Math.floor(audio.duration) + "s" : "") + "\n";
    l += "track         : " + (playlist[index] ? playlist[index].title : "-") + "\n";
    l += "island        : " + (island && island.classList.contains("music-island-suppressed") ? "HIDDEN" : "visible") + "\n";
    l += "float         : " + (float && float.classList.contains("music-float-suppressed") ? "HIDDEN" : "visible");
    return l;
  }

  function updateDebug() {
    if (window.DebugHud) window.DebugHud.update("musicDebugHud", debugLine());
  }

  function refreshDebugLoop() {
    if (window.DebugHud && window.DebugHud.isEnabled()) {
      if (!debugTimer) { debugTimer = setInterval(updateDebug, 300); updateDebug(); }
    } else if (debugTimer) {
      clearInterval(debugTimer);
      debugTimer = null;
    }
  }

  /* ---------------- first interaction + boot ---------------- */

  function handleInteraction(ev) {
    if (document.body && document.body.classList.contains("page-leaving")) return;
    if (!autoStart || suppressCount > 0) return;
    var target = ev.target;
    if (target && target.closest && target.closest("#musicFloatingBtn, #musicExpanded")) return;
    autoStart = false;
    unlockAudio();
    document.removeEventListener("click", handleInteraction);
    document.removeEventListener("keydown", handleInteraction);
    document.removeEventListener("touchstart", handleInteraction);
    started = true;
    if (off) return;
    if (forcePlayMode) {
      if (audio && audio.paused) { playing = true; setToggleIcon(true); syncFloatButton(); }
    } else if (!playing || (audio && audio.paused)) {
      togglePlay(true);
    }
  }

  function boot() {
    buildDom();

    var resumeAfterAdmin = false;
    try {
      resumeAfterAdmin = sessionStorage.getItem("mqResumeMusicAfterAdmin") === "1";
      if (resumeAfterAdmin) sessionStorage.removeItem("mqResumeMusicAfterAdmin");
    } catch (err) {}

    try {
      var raw = sessionStorage.getItem(STATE_KEY);
      var saved = raw ? JSON.parse(raw) : null;
      if (saved) {
        if (typeof saved.trackIndex === "number" && playlist.length) {
          index = Math.min(Math.max(0, saved.trackIndex), playlist.length - 1);
        }
        started = !!saved.started;
        off = !!saved.isOff;
        savedTime = typeof saved.currentTime === "number" && saved.currentTime > 0 ? saved.currentTime : 0;
        if (saved.playing) playing = true;
      }
    } catch (err) {}

    // Back from the admin panel: continue the music automatically.
    if (resumeAfterAdmin && !off) { playing = true; started = true; }

    if (off) {
      musicOff();
    } else if (playing) {
      applyTrack();
      setToggleIcon(true);
      startPlayback(pauseAfterFail);
      syncFloatButton();
    } else if (savedTime || index !== 0) {
      applyTrack();
    }
    if (window.DebugHud) window.DebugHud.register("musicDebugHud", "music");
    refreshDebugLoop();
  }

  window.MusicPlayer = {
    pauseForTransition: function () {
      // Save state with playing still true, then pause audio during the fade
      // so old and new pages never overlap sound.
      try { saveState(); if (audio) audio.pause(); } catch (e) {}
    },
    pauseForVideo: function () {
      if (++suppressCount !== 1) return;
      wasPlayingBeforeVideo = playing;
      if (audio) audio.pause();
      playing = false;
      document.getElementById("musicIsland").classList.add("music-island-suppressed");
      document.getElementById("musicFloatingBtn").classList.add("music-float-suppressed");
      document.getElementById("musicExpanded").hidden = true;
      document.getElementById("musicIslandBtn").setAttribute("aria-expanded", "false");
      setToggleIcon(false);
    },
    resumeFromVideo: function () {
      if (suppressCount === 0 || --suppressCount !== 0) return;
      document.getElementById("musicIsland").classList.remove("music-island-suppressed");
      document.getElementById("musicFloatingBtn").classList.remove("music-float-suppressed");
      syncFloatButton();
      if (wasPlayingBeforeVideo) { started = true; togglePlay(true); }
    },
    isSuppressed: function () { return suppressCount > 0; },
    getState: function () {
      return {
        suppressCount: suppressCount,
        playing: playing, started: started, isOff: off,
        hasAudio: !!audio,
        audioPaused: audio ? audio.paused : null,
        audioTime: audio ? audio.currentTime : null,
        audioDuration: audio ? audio.duration : null,
        trackTitle: playlist[index] ? playlist[index].title : null
      };
    },
    /* Test helper: force the playing state in headless E2E where autoplay is blocked. */
    _forcePlayForTest: function () {
      if (suppressCount > 0 || off) return false;
      ensureAudio();
      audio.muted = false;
      audio.play().catch(function () {});
      forcePlayMode = true;
      playing = true; started = true;
      setToggleIcon(true);
      syncFloatButton();
      return true;
    }
  };

  document.addEventListener("click", handleInteraction);
  document.addEventListener("keydown", handleInteraction);
  document.addEventListener("touchstart", handleInteraction);
  window.addEventListener("pagehide", function () {
    saveState();
    if (audio) { try { audio.pause(); } catch (e) {} }
  });
  window.addEventListener("pageshow", function (ev) {
    if (ev.persisted && playing && !off && audio && audio.paused && !forcePlayMode) {
      var p = audio.play();
      if (p && p.then) p.then(function () { fadeIn(audio); }).catch(function () {});
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") saveState();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}();
