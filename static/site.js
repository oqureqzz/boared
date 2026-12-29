/* BoarED portal logic — home catalogue, details dialog and the full-window player. */
(function () {
  'use strict';

  var GAMES = window.GAMES || [];
  var HOSTS = window.BOARED_HOSTS || {};
  var byId = {};
  GAMES.forEach(function (g) { byId[g.id] = g; });

  var LOAD_HINTS = {
    postal2: 'POSTAL 2 starts loading on its own. First launch streams up to 4.8 GB of game data from mirror CDNs — usually a few minutes; downloaded chunks are saved in your browser, so later launches start much faster. Click the game window or the Capture mouse button to lock the mouse; Esc releases it.',
    'gta-v': 'Loading the GTA V browser port from gta5-87g.pages.dev — use the settings bar to change FPS, resolution, shadows and the graphics profile. Changing a setting reloads the game.',
    cs2: 'The 15 MB frontend lives on the game host; map models, textures and weapons stream from the CS2GO CDN as a match loads. Desktop Chromium only.',
    codz: 'Loading Kino der Toten — maps, textures, models and audio (799 MB) come from the game host.',
    celeste: 'Celeste downloads its 30 game-asset parts (613 MB) from the game host and unpacks them in memory — this can take a moment. Keep this tab open.',
    cruelty: 'Loading Cruelty Squad — the 586 MB Godot export (28 pack parts) is fetched from the game host and merged in memory. Keep this tab open.',
    minecraft: 'Loading EaglercraftX from the game host (20 MB). Singleplayer is fully local once the page is loaded.',
    happywheels: 'Loading Happy Wheels from the game host (122 MB). The game, levels and audio are all served locally.',
    sanandreas: 'Loading San Andreas from the game host — the 986 MB static build is fetched on demand. Start Game → New Game begins the campaign, or Load Game picks a save. Click the game once so keyboard and mouse input reach the frame.',
    gangbeasts: 'Loading Gang Beasts — the 489 MB Unity WebGL build streams from the game host in 20 MiB parts; this takes a few seconds. Press Space to advance the splash and menus, Esc to go back.',
    geometrydash: 'Loading Geometry Dash — the 305 MB payload is fetched and cached by the service worker on first launch. Click the canvas and press Space or click to jump; Chrome or Edge 137+ with WebAssembly JSPI is required.'
  };

  var FILTERS = [
    { id: 'all', label: 'All', test: function () { return true; } },
    { id: 'fps', label: 'FPS', test: function (g) { return g.tags.indexOf('FPS') !== -1; } },
    { id: 'open-world', label: 'Open World', test: function (g) { return g.tags.indexOf('Open World') !== -1; } },
    { id: 'zombies', label: 'Zombies', test: function (g) { return g.tags.indexOf('Zombies') !== -1; } },
    { id: 'physics', label: 'Physics', test: function (g) { return g.tags.indexOf('Physics') !== -1; } },
    { id: 'platformer', label: 'Platformer', test: function (g) { return g.tags.indexOf('Platformer') !== -1; } },
    { id: 'sandbox', label: 'Sandbox', test: function (g) { return g.tags.indexOf('Sandbox') !== -1; } }
  ];

  /* ------------------------------------------------------------------ utils */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Resolve a game entry against the hosting map (see static/hosting.js). */
  function gameURL(g) {
    var base = HOSTS[g.id];
    var url = base
      ? String(base).replace(/\/+$/, '') + '/' + (g.hostPath || 'index.html')
      : g.path;
    if (g.autostart) url += (url.indexOf('?') === -1 ? '?' : '&') + 'autostart';
    return url;
  }

  function controlsHTML(g) {
    return (g.controls || []).map(function (c) {
      return '<div class="control"><span class="keys">' + esc(c[0]) + '</span><span class="act">' + esc(c[1]) + '</span></div>';
    }).join('');
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  /* Copy buttons work anywhere a command block is rendered. */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    var source = document.getElementById(btn.getAttribute('data-copy'));
    if (!source) return;
    copyText(source.textContent).then(function (ok) {
      btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
      window.setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
    });
  });

  /* ------------------------------------------------------------- components */

  function cardHTML(g) {
    var tags = g.tags.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    return '<article class="card" data-id="' + esc(g.id) + '">' +
      '<button class="card-cover" type="button" data-action="details" aria-label="View details for ' + esc(g.title) + '">' +
        '<img src="' + esc(g.cover) + '" alt="' + esc(g.title) + ' key art" width="1280" height="720" loading="lazy">' +
        '<span class="rank-chip">' + esc(g.rank) + '</span>' +
      '</button>' +
      '<div class="card-body">' +
        '<h3 class="card-title"><button type="button" data-action="details">' + esc(g.title) + '</button></h3>' +
        '<p class="card-meta">' + esc(g.year) + ' · ' + esc(g.genre) + ' · ' + esc(g.studio) + '</p>' +
        '<p class="card-short">' + esc(g.short) + '</p>' +
        '<ul class="tags" aria-label="Tags">' + tags + '</ul>' +
        '<div class="card-actions">' +
          '<a class="btn btn-red btn-sm" href="play.html?game=' + encodeURIComponent(g.id) + '">Play now</a>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-action="details">Details</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function factHTML(label, value, wide) {
    return '<div class="fact' + (wide ? ' wide' : '') + '"><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>';
  }

  function detailsHTML(g) {
    var gallery = '';
    if (g.shots && g.shots.length) {
      gallery = '<div class="dlg-gallery">' + g.shots.map(function (src, i) {
        return '<img src="' + esc(src) + '" alt="' + esc(g.title) + ' screenshot ' + (i + 1) + '" loading="lazy">';
      }).join('') + '</div>';
    }
    var facts =
      factHTML('Hosted size', g.size) +
      factHTML('Studio', g.studio) +
      factHTML('Year & genre', g.year + ' · ' + g.genre) +
      factHTML('Catalog entry', g.catalog) +
      factHTML('Requirements', g.requirements, true);
    var controls = '';
    if (g.controls && g.controls.length) {
      controls = '<h4 class="dlg-subhead">Controls</h4><div class="controls">' + controlsHTML(g) + '</div>';
    }
    return '<button class="modal-close" type="button" data-action="dlg-close" aria-label="Close details">×</button>' +
      gallery +
      '<div class="dlg-top"><span class="rank-chip">' + esc(g.rank) + '</span></div>' +
      '<h2 class="dlg-title" id="dlg-title">' + esc(g.title) + '</h2>' +
      '<p class="dlg-meta">' + esc(g.studio) + ' · ' + esc(g.year) + ' · ' + esc(g.genre) + '</p>' +
      '<p class="dlg-long">' + esc(g.long) + '</p>' +
      '<dl class="facts">' + facts + '</dl>' +
      controls +
      '<div class="dlg-actions">' +
        '<a class="btn btn-red" href="play.html?game=' + encodeURIComponent(g.id) + '">Play now</a>' +
        '<a class="btn btn-ghost" href="' + esc(g.source) + '" target="_blank" rel="noopener">Source · ' + esc(g.sourceLabel) + '</a>' +
      '</div>';
  }

  /* ------------------------------------------------------------------- home */

  function initHome() {
    var grid = document.getElementById('game-grid');
    var chips = document.getElementById('chips');
    var search = document.getElementById('search');
    var resultCount = document.getElementById('result-count');
    var empty = document.getElementById('empty');
    var clearBtn = document.getElementById('clear-filters');
    var dialog = document.getElementById('game-dialog');
    var dialogContent = document.getElementById('game-dialog-content');
    var state = { filter: 'all', query: '' };
    var currentGame = null;

    chips.innerHTML = FILTERS.map(function (f) {
      return '<button class="chip" type="button" data-filter="' + f.id + '" aria-pressed="' + (f.id === 'all') + '">' + esc(f.label) + '</button>';
    }).join('');

    function apply() {
      var query = state.query.trim().toLowerCase();
      var active = FILTERS.filter(function (f) { return f.id === state.filter; })[0] || FILTERS[0];
      var terms = query ? query.split(/\s+/) : [];
      var list = GAMES.filter(function (g) {
        if (!active.test(g)) return false;
        if (!terms.length) return true;
        var haystack = [g.title, g.studio, g.genre, g.year, g.catalog, g.short, g.tags.join(' ')].join(' ').toLowerCase();
        return terms.every(function (t) { return haystack.indexOf(t) !== -1; });
      });
      grid.innerHTML = list.map(cardHTML).join('');
      grid.hidden = list.length === 0;
      empty.hidden = list.length !== 0;
      resultCount.innerHTML = 'Showing <strong>' + list.length + '</strong> of ' + GAMES.length + ' games';
      Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === state.filter));
      });
    }

    chips.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.filter = chip.getAttribute('data-filter');
      apply();
    });

    search.addEventListener('input', function () {
      state.query = search.value;
      apply();
    });

    clearBtn.addEventListener('click', function () {
      state.filter = 'all';
      state.query = '';
      search.value = '';
      apply();
      search.focus();
    });

    function openDialog(g) {
      if (!dialog || typeof dialog.showModal !== 'function') return;
      currentGame = g;
      dialogContent.innerHTML = detailsHTML(g);
      dialog.showModal();
      dialogContent.scrollTop = 0;
    }

    grid.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-action="details"]');
      if (!trigger) return;
      var card = trigger.closest('.card');
      if (!card) return;
      var g = byId[card.getAttribute('data-id')];
      if (g) openDialog(g);
    });

    if (dialog) {
      dialogContent.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        if (btn.getAttribute('data-action') === 'dlg-close') dialog.close();
      });
      /* Click on the backdrop (the dialog element itself) closes it. */
      dialog.addEventListener('click', function (e) {
        if (e.target === dialog) dialog.close();
      });
    }

    apply();
  }

  /* ----------------------------------------------------------------- player */

  function initPlayer() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get('game') || '';
    var g = byId[id];

    var frame = document.getElementById('game-frame');
    var loading = document.getElementById('stage-loading');
    var loadingTitle = document.getElementById('loading-title');
    var loadingHint = document.getElementById('loading-hint');
    var stagePanel = document.getElementById('stage-panel');
    var infoPanel = document.getElementById('info-panel');
    var scrim = document.getElementById('panel-scrim');
    var btnInfo = document.getElementById('btn-info');
    var btnReload = document.getElementById('btn-reload');
    var btnTab = document.getElementById('btn-tab');
    var btnFull = document.getElementById('btn-full');
    var stage = document.getElementById('stage');
    var titleEl = document.getElementById('p-title');
    var rankEl = document.getElementById('p-rank');

    function showNotFound(message) {
      document.title = 'Game not found — BoarED';
      titleEl.textContent = 'Game not found';
      rankEl.textContent = '';
      loading.hidden = true;
      frame.hidden = true;
      btnInfo.hidden = true;
      btnReload.hidden = true;
      btnTab.hidden = true;
      btnFull.hidden = true;
      stagePanel.hidden = false;
      stagePanel.innerHTML = '<div class="stage-panel-inner"><div class="stage-error">' +
        '<strong>Game not found</strong>' +
        '<p>' + esc(message) + ' Pick a title from the catalogue and it will open right here.</p>' +
        '<div class="stage-error-actions"><a class="btn btn-red" href="index.html#games">Back to the catalogue</a></div>' +
      '</div></div>';
    }

    if (!g) {
      showNotFound(id ? 'There is no game called “' + id + '” on this portal.' : 'No game was selected.');
      return;
    }

    var hint = LOAD_HINTS[g.id] || 'Loading from the game host…';
    var url = gameURL(g);

    document.title = g.title + ' — BoarED';
    titleEl.textContent = g.title;
    rankEl.textContent = g.rank;

    /* ---- info panel ---- */

    function infoHTML() {
      var controls = (g.controls && g.controls.length)
        ? '<h3>Controls</h3><div class="controls">' + controlsHTML(g) + '</div>'
        : '';
      return '<div class="info-panel-head">' +
          '<div><p class="kicker">Info &amp; controls</p><h2>' + esc(g.title) + '</h2></div>' +
          '<button class="panel-close" type="button" data-panel="close" aria-label="Close info panel">×</button>' +
        '</div>' +
        '<p class="panel-meta">' + esc(g.studio) + ' · ' + esc(g.year) + ' · ' + esc(g.genre) + '</p>' +
        '<h3>About</h3><p class="panel-text">' + esc(g.long) + '</p>' +
        controls +
        '<h3>Details</h3>' +
        '<div class="fact-grid">' +
          '<div class="fact"><dt>Hosted size</dt><dd>' + esc(g.size) + '</dd></div>' +
          '<div class="fact"><dt>Requirements</dt><dd>' + esc(g.requirements) + '</dd></div>' +
          '<div class="fact"><dt>Source</dt><dd><a href="' + esc(g.source) + '" target="_blank" rel="noopener">' + esc(g.sourceLabel) + '</a></dd></div>' +
        '</div>' +
        '<div class="panel-actions">' +
          '<a class="btn btn-ghost btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener">Open in new tab</a>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-panel="reload">Reload game</button>' +
        '</div>';
    }

    infoPanel.innerHTML = infoHTML();

    function setPanelOpen(open) {
      infoPanel.hidden = !open;
      scrim.hidden = !open;
      btnInfo.setAttribute('aria-expanded', String(open));
    }

    btnInfo.addEventListener('click', function () {
      setPanelOpen(infoPanel.hidden);
    });

    scrim.addEventListener('click', function () {
      setPanelOpen(false);
    });

    infoPanel.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-panel]');
      if (!trigger) return;
      var action = trigger.getAttribute('data-panel');
      if (action === 'close') setPanelOpen(false);
      if (action === 'reload') {
        setPanelOpen(false);
        reloadGame();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !infoPanel.hidden) setPanelOpen(false);
    });

    /* ---- player ---- */

    function showLoading(title, text) {
      loadingTitle.textContent = title;
      loadingHint.textContent = text;
      loading.hidden = false;
    }

    function reloadGame() {
      showLoading('Reloading ' + g.title + '…', hint);
      try {
        frame.contentWindow.location.reload();
      } catch (err) {
        /* Cross-origin game host: navigate the frame away and back. */
        frame.src = 'about:blank';
        window.setTimeout(function () { frame.src = url; }, 30);
      }
    }

    frame.addEventListener('load', function () {
      var src = frame.getAttribute('src');
      if (!frame.hidden && src && src !== 'about:blank') {
        loading.hidden = true;
      }
    });

    frame.title = g.title + ' — game player';
    frame.hidden = false;
    stagePanel.hidden = true;
    loading.hidden = true;
    showLoading('Loading ' + g.title + '…', hint);
    frame.src = url;
    btnTab.href = url;
    btnReload.addEventListener('click', reloadGame);

    /* ---- fullscreen ---- */

    btnFull.addEventListener('click', function () {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (stage.requestFullscreen) {
        var result = stage.requestFullscreen();
        if (result && result.catch) result.catch(function () {});
      }
    });

    document.addEventListener('fullscreenchange', function () {
      btnFull.textContent = document.fullscreenElement === stage ? 'Exit full' : 'Fullscreen';
    });
  }

  /* ------------------------------------------------------------------- boot */

  if (document.getElementById('game-grid')) initHome();
  if (document.body.classList.contains('player-body')) initPlayer();
})();
