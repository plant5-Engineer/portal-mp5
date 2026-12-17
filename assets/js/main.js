/* Portal Maintenance Plant 5 — perilaku halaman.
   Data dibaca dari config/*.json, jadi situs ini harus dibuka lewat web server (bukan file://). */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'className') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function loadJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' ' + r.status);
      return r.json();
    });
  }

  /* ---------- jam WIB ---------- */
  var fmtTime = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  var fmtDate = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short' });
  function tick() {
    var now = new Date();
    $('[data-clock]').textContent = fmtTime.format(now).replace(/\./g, ':');
    $('[data-date]').textContent = fmtDate.format(now).toUpperCase();
  }
  tick();
  setInterval(tick, 1000);

  /* ---------- suhu (opsional, dari endpoint di content.json) ---------- */
  function initTemperature(cfg) {
    if (!cfg) return;
    if (cfg.label) $('[data-temp-label]').textContent = cfg.label;
    if (cfg.attribution) {
      var credit = $('[data-credit]');
      var link = el('a', { href: cfg.attributionUrl || '#', target: '_blank', rel: 'noopener', text: cfg.attribution });
      credit.appendChild(link);
    }
    var wrap = $('[data-temp-wrap]');
    if (!cfg.endpoint) { wrap.title = 'Sumber data suhu belum diatur (config/content.json)'; return; }
    var load = function () {
      fetch(cfg.endpoint, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        var v = cfg.field ? String(cfg.field).split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, j) : j;
        v = Number(v);
        if (isFinite(v)) { $('[data-temp]').textContent = Math.round(v) + '°C'; wrap.title = 'Suhu udara Bandung, diperbarui ' + fmtTime.format(new Date()) + (cfg.attribution ? ' · ' + cfg.attribution : ''); }
      }).catch(function () { $('[data-temp]').textContent = '--°C'; wrap.title = 'Data suhu tidak dapat dibaca'; });
    };
    load();
    setInterval(load, Math.max(1, cfg.refreshMinutes || 5) * 60000);
  }

  /* ---------- navbar: dropdown Layanan & menu ponsel ---------- */
  var dd = $('[data-dd]');
  var ddBtn = $('.dd-btn', dd);
  var ddTimer = null;
  function setDD(open) {
    clearTimeout(ddTimer);
    dd.classList.toggle('open', open);
    ddBtn.setAttribute('aria-expanded', String(open));
    $$('.dd-item', dd).forEach(function (a) { a.tabIndex = open ? 0 : -1; });
  }
  var hoverable = window.matchMedia('(hover: hover) and (min-width: 901px)');
  dd.addEventListener('mouseenter', function () { if (hoverable.matches) setDD(true); });
  dd.addEventListener('mouseleave', function () { if (hoverable.matches) { clearTimeout(ddTimer); ddTimer = setTimeout(function () { setDD(false); }, 180); } });
  ddBtn.addEventListener('click', function () { setDD(!dd.classList.contains('open')); });
  dd.addEventListener('focusout', function (e) { if (!dd.contains(e.relatedTarget)) setDD(false); });
  document.addEventListener('mousedown', function (e) { if (dd.classList.contains('open') && !dd.contains(e.target)) setDD(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dd.classList.contains('open')) { setDD(false); ddBtn.focus(); } });

  var nav = $('.nav');
  var toggle = $('.nav-toggle');
  toggle.addEventListener('click', function () {
    var open = !nav.classList.contains('menu-open');
    nav.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  $$('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('menu-open'); toggle.setAttribute('aria-expanded', 'false'); }); });

  $$('[data-open-menu]').forEach(function (b) {
    b.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      if (!hoverable.matches) { nav.classList.add('menu-open'); toggle.setAttribute('aria-expanded', 'true'); }
      setDD(true);
      setTimeout(function () { var first = $('.dd-item', dd); if (first) first.focus({ preventScroll: true }); }, 300);
    });
  });

  function renderMenu(items) {
    var box = $('[data-menu]');
    items.forEach(function (it) {
      box.appendChild(el('a', { href: it.url, target: '_blank', rel: 'noopener', className: 'dd-item', tabindex: '-1' }, [
        el('span', { className: 'code', 'aria-hidden': 'true', text: it.code }),
        el('span', { className: 'dd-text' }, [el('span', { className: 'dd-name', text: it.name }), el('span', { className: 'dd-sub', text: it.sub })])
      ]));
    });
  }

  /* ---------- kartu orbit ---------- */
  function orbitCard(c) {
    var a = el('a', { href: c.url, className: 'ocard', 'aria-label': c.name + ', ' + c.sub + (c.external ? ', buka di tab baru' : '') }, [
      el('img', { src: c.image, alt: '', loading: 'lazy' }),
      el('span', { className: 'ocard-row' }, [
        el('span', { className: 'ocard-code', 'aria-hidden': 'true', text: c.code }),
        el('span', {}, [el('span', { className: 'ocard-name', text: c.name }), el('span', { className: 'ocard-sub', text: c.sub })])
      ])
    ]);
    if (c.external) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }

  function initOrbit(cards) {
    var stage = $('[data-orbit]');
    var list = $('[data-orbit-list]');
    var n = cards.length, step = 360 / n;
    var nodes = cards.map(function (c) { var a = orbitCard(c); stage.appendChild(a); return a; });
    cards.forEach(function (c) { list.appendChild(orbitCard(c)); });

    var angle = 0, target = null, dir = 0, holdUntil = 0, hoverIdx = null;
    var secondsPerTurn = 36, frontScale = 1.5;
    var depthOf = function (i) { return (Math.sin((angle + i * step + 90) * Math.PI / 180) + 1) / 2; };

    nodes.forEach(function (node, i) {
      node.addEventListener('mouseenter', function () { hoverIdx = i; });
      node.addEventListener('mouseleave', function () { hoverIdx = null; });
      node.addEventListener('focus', function () { hoverIdx = i; });
      node.addEventListener('blur', function () { hoverIdx = null; });
    });

    function layout() {
      var radius = Math.min(430, stage.clientWidth / 2 - 130);
      nodes.forEach(function (node, i) {
        var rad = (angle + i * step + 90) * Math.PI / 180;
        var d = (Math.sin(rad) + 1) / 2;
        var scale = 0.55 + 0.6 * d + (frontScale - 1.15) * Math.pow(d, 8);
        node.style.transform = 'translate(calc(-50% + ' + Math.round(Math.cos(rad) * radius) + 'px), calc(-50% + ' + Math.round(Math.sin(rad) * 100) + 'px)) scale(' + scale.toFixed(3) + ')';
        node.style.opacity = (0.5 + 0.5 * d).toFixed(2);
        node.style.filter = d > 0.85 ? 'none' : 'blur(' + ((1 - d) * 2.2).toFixed(2) + 'px)';
        node.style.boxShadow = '0 ' + Math.round(8 + d * 22) + 'px ' + Math.round(18 + d * 30) + 'px rgba(2,6,23,' + (0.2 + d * 0.3).toFixed(2) + ')';
        node.style.zIndex = String(10 + Math.round(d * 20));
        node.tabIndex = d > 0.6 ? 0 : -1;
      });
    }

    var norm = function (x) { return ((x % 360) + 360) % 360; };
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(100, now - last); last = now;
      if (target !== null) {
        var diff = dir > 0 ? norm(target - angle) : norm(angle - target);
        var mv = 120 * dt / 1000; // 120°/detik saat panah ditekan
        if (diff <= mv) { angle = target; target = null; holdUntil = now + 2000; }
        else angle = norm(angle + dir * mv);
      } else if (now >= holdUntil && !document.hidden && !reduced) {
        var paused = hoverIdx !== null && depthOf(hoverIdx) > 0.97;
        if (!paused) angle = norm(angle - 360 * dt / 1000 / secondsPerTurn);
      }
      layout();
      requestAnimationFrame(frame);
    }
    layout();
    requestAnimationFrame(frame);

    // kiri: putar balik sampai kartu yang baru lewat kembali ke depan; kanan: maju ke kartu berikutnya. Lalu tahan 2 detik.
    $('[data-orbit-prev]').addEventListener('click', function () {
      var a = target !== null ? target : angle;
      target = norm((Math.floor(a / step + 1e-6) + 1) * step); dir = 1;
    });
    $('[data-orbit-next]').addEventListener('click', function () {
      var a = target !== null ? target : angle;
      target = norm((Math.ceil(a / step - 1e-6) - 1) * step); dir = -1;
    });
    window.addEventListener('resize', layout);
  }

  /* ---------- KPI ---------- */
  var BADGE = {
    ok: ['badge-ok', 'Sesuai target', '<path d="M5 12l5 5L20 7"/>'],
    warn: ['badge-warn', 'Perlu perhatian', '<path d="M12 8v5M12 17h.01"/><circle cx="12" cy="12" r="9"/>'],
    stale: ['badge-stale', 'Data belum diperbarui', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>']
  };
  function renderKPI(items) {
    var box = $('[data-kpi]');
    items.forEach(function (k) {
      var b = BADGE[k.status] || BADGE.stale;
      var badge = el('span', { className: 'badge ' + b[0] });
      badge.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">' + b[2] + '</svg>';
      badge.appendChild(document.createTextNode(b[1]));
      var val = (k.value === null || k.value === undefined) ? '[xx]' : String(k.value);
      box.appendChild(el('div', { className: 'kpi' }, [
        badge,
        el('div', { className: 'kpi-val', text: val + (k.unit || '') }),
        el('div', { className: 'kpi-label', text: k.label }),
        el('div', { className: 'kpi-formula', text: k.formula }),
        el('div', { className: 'kpi-meta', text: 'Periode ' + k.period + ' · data per ' + k.updated })
      ]));
    });
  }

  /* ---------- kontak ---------- */
  function renderContacts(items) {
    var box = $('[data-contacts]');
    items.forEach(function (c) {
      box.appendChild(el('div', { className: 'glass-card contact' }, [el('div', { className: 'contact-l', text: c.label }), el('div', { className: 'contact-v', text: c.value })]));
    });
  }

  /* ---------- tim ---------- */
  function initTeam(team) {
    var box = $('[data-team]');
    var count = $('[data-team-count]');
    var n = team.length;
    if (!n) return;
    var idx = 0, hover = false;
    var cards = team.map(function (p) {
      var initials = p.name.replace(/[\[\]]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
      var photo = el('div', { className: 'pphoto' }, [p.photo ? el('img', { src: p.photo, alt: 'Foto ' + p.name, loading: 'lazy' }) : el('span', { 'aria-hidden': 'true', text: initials })]);
      var card = el('article', { className: 'pcard' }, [photo, el('h3', { text: p.name }), el('div', { className: 'prole', text: p.role + ' · ' + p.area }), el('p', { className: 'pbio', text: p.bio })]);
      box.appendChild(card);
      return card;
    });
    var half = Math.floor(n / 2);
    function layout() {
      var gap = box.clientWidth < 700 ? 200 : 250;
      cards.forEach(function (card, i) {
        var d = ((i - idx + n + half) % n) - half;
        var ad = Math.abs(d);
        var sc = d === 0 ? 1.15 : 1 - 0.08 * ad;
        card.style.left = 'calc(50% + ' + (d * gap) + 'px)';
        card.style.transform = 'translate(-50%, -50%) scale(' + sc.toFixed(2) + ')';
        card.style.opacity = ad <= 2 ? (1 - 0.3 * ad).toFixed(2) : '0';
        card.style.filter = d === 0 ? 'none' : 'blur(' + (ad * 2) + 'px)';
        card.style.zIndex = String(20 - ad);
        card.classList.toggle('is-center', d === 0);
        card.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      });
      count.textContent = (idx + 1) + ' / ' + n;
    }
    var section = $('#tim');
    section.addEventListener('mouseenter', function () { hover = true; });
    section.addEventListener('mouseleave', function () { hover = false; });
    $('[data-team-prev]').addEventListener('click', function () { idx = (idx + n - 1) % n; layout(); });
    $('[data-team-next]').addEventListener('click', function () { idx = (idx + 1) % n; layout(); });
    setInterval(function () { if (!hover && !reduced && !document.hidden) { idx = (idx + 1) % n; layout(); } }, 3500);
    window.addEventListener('resize', layout);
    box.classList.add('no-anim');
    layout();
    box.offsetHeight; // terapkan posisi awal tanpa animasi
    requestAnimationFrame(function () { box.classList.remove('no-anim'); });
  }

  /* ---------- muat konfigurasi ---------- */
  function warn(what, err) {
    console.error('Gagal memuat ' + what + ':', err);
  }
  loadJSON('config/apps.json').then(function (cfg) { renderMenu(cfg.menu || []); initOrbit(cfg.orbit || []); }).catch(function (e) { warn('config/apps.json', e); });
  loadJSON('config/kpi.json').then(function (cfg) { renderKPI(cfg.items || []); }).catch(function (e) { warn('config/kpi.json', e); });
  loadJSON('config/content.json').then(function (cfg) {
    renderContacts(cfg.contacts || []);
    initTeam(cfg.team || []);
    initTemperature(cfg.temperature);
  }).catch(function (e) { warn('config/content.json', e); });
})();
