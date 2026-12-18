// =============================================================
// SUB-PAGE CIRCUIT — resume + project pages
// The home page's board style, scaled down for content pages: a
// straight trunk in the left margin starting below the page header
// at a HOME entry via, a thinner companion trace beside it ending in
// vias, a few small parts with silkscreen labels, and a terminal pad.
// Current (js/trace-current.js) runs down the trunk. All geometry is
// confined to the margin (measured from the page's real content box)
// so it can never cross text. Uses the shared trace classes from
// styles.css, so it follows the dark/light theme; the saved theme
// itself is applied by the inline snippet in each page's <head>.
// =============================================================
(function () {
  var NS  = 'http://www.w3.org/2000/svg';
  var BUS  = 10; // companion trace offset, left of the trunk
  var SPUR = 14; // 45-degree leg of a spur leaving the trunk

  // ---- Theme wiring -------------------------------------------------
  // Each subpage gets its own PWR/RST panel, injected into its nav.
  var fadeTimer = null;
  function applyTheme(dark, fade) {
    var root = document.documentElement;
    if (fade) {
      root.classList.add('theme-fade');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { root.classList.remove('theme-fade'); }, 650);
    }
    root.classList.toggle('dark', dark);
    try { localStorage.setItem('siteTheme', dark ? 'dark' : 'light'); } catch (e) {}
  }

  var actions = document.querySelector('.site-nav-actions');
  if (actions && !document.getElementById('powerToggle')) {
    var group = document.createElement('div');
    group.className = 'panel-buttons';
    group.innerHTML =
      '<button class="panel-btn" id="powerToggle" aria-label="Toggle dark mode" title="PWR — dark/light mode">' +
        '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
          '<path d="M12 3v8"/><path d="M6.3 6.6a8 8 0 1 0 11.4 0"/></svg></button>' +
      '<button class="panel-btn" id="resetButton" aria-label="Reboot" title="RST — reboot">' +
        '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M18 2v4.5h-4.5"/></svg></button>';
    actions.insertBefore(group, actions.firstChild);
    group.querySelector('#powerToggle').addEventListener('click', function () {
      applyTheme(!document.documentElement.classList.contains('dark'), true);
    });
    group.querySelector('#resetButton').addEventListener('click', function () {
      window.scrollTo(0, 0);
      location.reload();
    });
  }

  // ---- Decorative circuit -------------------------------------------
  var contentEl = document.querySelector('.resume-content, .main-content .content');
  var headerEl  = document.querySelector('.page-header, .resume-header');
  if (!contentEl) return;

  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'subpage-circuit');
  svg.setAttribute('aria-hidden', 'true');
  document.body.appendChild(svg);

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var trunkPath = null;
  var current = null;
  var spurs = [];      // { path, via, offset } — fed by the trunk current
  var layer = null;    // where the currents are drawn
  var lastDist = 0;
  var entryPos = null; // where the entry via sits in the current build

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }
  function silk(text, x, y) {
    var t = el('text', { x: x, y: y, 'class': 'pcb-silk' });
    t.textContent = text;
    svg.appendChild(t);
  }
  /** A small two-pad part sitting on the trunk, centered at `cy`. */
  function part(x, cy, name) {
    svg.appendChild(el('rect', { x: x - 6, y: cy - 14, width: 12, height: 7, rx: 1, 'class': 'pcb-smd' }));
    svg.appendChild(el('rect', { x: x - 5, y: cy - 7, width: 10, height: 14, rx: 1, 'class': 'pcb-part' }));
    svg.appendChild(el('rect', { x: x - 6, y: cy + 7, width: 12, height: 7, rx: 1, 'class': 'pcb-smd' }));
    silk(name, x + 11, cy + 3);
  }

  function build() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    trunkPath = null;
    current = null;
    spurs = [];
    entryPos = null;

    if (window.innerWidth < 1300) return;

    // Collapse the SVG before measuring, so a previous (taller) build
    // can never inflate the document height it is then sized to.
    svg.setAttribute('height', 0);
    svg.style.height = '0px';
    var docH = document.documentElement.scrollHeight;
    var rect = contentEl.getBoundingClientRect();
    // Left edge of the actual text: the content box has inner padding,
    // so on laptop widths there is still a usable margin beside it.
    var padL = parseFloat(getComputedStyle(contentEl).paddingLeft) || 0;
    var contentLeft = Math.round(rect.left + window.scrollX + padL);
    if (contentLeft < 56) return; // no real margin to draw in
    var trunkX = Math.max(16, Math.round(contentLeft / 2));

    // The HOME flag goes beside the entry via when it fits, otherwise
    // above it (the trunk then starts a little lower to make room).
    var flagW = Math.round(20 + 4 * 6.1);
    var flagSide = trunkX - 12 - flagW >= 8 ? 'left'
      : (trunkX + 12 + flagW <= contentLeft - 40 ? 'right' : 'above');

    var startY = 28;
    if (headerEl) {
      var hr = headerEl.getBoundingClientRect();
      startY = Math.round(hr.bottom + window.scrollY) + 30 + (flagSide === 'above' ? 18 : 0);
    }
    var endY = docH - 60;
    if (endY - startY < 260) return;

    svg.setAttribute('width', window.innerWidth);
    svg.setAttribute('height', docH);
    svg.style.height = docH + 'px';

    // Companion trace: one length per ~900px of page, each ending in vias.
    var bx = trunkX - BUS;
    if (bx >= 8) {
      var span = endY - startY;
      var n = Math.max(1, Math.round(span / 900));
      for (var i = 0; i < n; i++) {
        var a = Math.round(startY + 40 + (span * i) / n);
        var b = Math.round(startY + (span * (i + 1)) / n) - 40;
        if (b - a < 120) continue;
        svg.appendChild(el('path', { d: 'M ' + bx + ' ' + a + ' V ' + b, 'class': 'pcb-bus' }));
        svg.appendChild(el('circle', { cx: bx, cy: a, r: 3.6, 'class': 'trace-via' }));
        svg.appendChild(el('circle', { cx: bx, cy: b, r: 3.6, 'class': 'trace-via' }));
      }
    }

    trunkPath = el('path', { d: 'M ' + trunkX + ' ' + startY + ' V ' + endY, fill: 'none', 'class': 'section-trace-path section-trace-path--black' });
    svg.appendChild(trunkPath);
    svg.appendChild(el('rect', { x: trunkX - 5, y: endY - 5, width: 10, height: 10, rx: 2, 'class': 'pcb-pad' }));

    // A few parts spaced down the trunk (one per ~1100px, at most three).
    var names = ['R1', 'C2', 'R3'];
    var parts = Math.min(3, Math.floor((endY - startY) / 1100));
    var partYs = [];
    for (var q = 0; q < parts; q++) {
      var py = Math.round(startY + ((endY - startY) * (q + 1)) / (parts + 1));
      partYs.push(py);
      part(trunkX, py, names[q]);
    }

    // Spurs: short traces leaving the trunk into the gutter, each ending
    // in a via, spaced down the page and kept clear of the parts.
    // Spurs alternate between two lane depths where the gutter allows.
    if (trunkX + SPUR + 4 <= contentLeft - 14) {
      var deep = trunkX + 2 * SPUR + 4 <= contentLeft - 14;
      var gap = 300;
      var count = Math.floor((endY - startY) / gap);
      for (var k = 0; k < count; k++) {
        var ys = Math.round(startY + gap * (k + 0.35));
        var leg = deep && k % 2 ? 2 * SPUR : SPUR;
        var len = 130;
        var clear = true;
        for (var m = 0; m < partYs.length; m++) {
          if (partYs[m] > ys - 30 && partYs[m] < ys + leg + len + 30) clear = false;
        }
        if (!clear || ys + leg + len > endY - 40) continue;
        var sp = el('path', { d: 'M ' + trunkX + ' ' + ys + ' L ' + (trunkX + leg) + ' ' + (ys + leg) + ' V ' + (ys + leg + len),
                              'class': 'trace-net-line trace-net-line--black' });
        var via = el('circle', { cx: trunkX + leg, cy: ys + leg + len, r: 3.6, 'class': 'trace-via' });
        svg.appendChild(sp);
        svg.appendChild(via);
        spurs.push({ path: sp, via: via, offset: ys - startY });
      }
    }
    entryVia(trunkX, startY, flagSide, flagW);

    if (!reduceMotion && window.TraceCurrent) {
      layer = el('g', {});
      svg.appendChild(layer);
      current = TraceCurrent.create(layer, trunkPath, 'main');
    }
  }

  /**
   * Entry via: the signal arrives here from the home page, whose
   * off-page vias lead to this page. A flag pointing at the via says
   * where it came from. Not clickable.
   */
  function entryVia(x, y, side, w) {
    var g = el('g', { 'class': 'offpage offpage--entry' });
    g.appendChild(el('circle', { cx: x, cy: y, r: 6, 'class': 'trace-via trace-via--link' }));
    var d, tx, ty = y + 3.4, anchor = 'start';
    if (side === 'left') {            // left of the via, tip pointing at it
      var fx = x - 12 - w;
      d = 'M ' + fx + ' ' + (y - 7.5) + ' H ' + (fx + w - 8) + ' L ' + (fx + w) + ' ' + y +
          ' L ' + (fx + w - 8) + ' ' + (y + 7.5) + ' H ' + fx + ' Z';
      tx = fx + 6;
    } else if (side === 'right') {    // right of the via, tip pointing back at it
      var rx = x + 12;
      d = 'M ' + (rx + w) + ' ' + (y - 7.5) + ' H ' + (rx + 8) + ' L ' + rx + ' ' + y +
          ' L ' + (rx + 8) + ' ' + (y + 7.5) + ' H ' + (rx + w) + ' Z';
      tx = rx + 12;
    } else {                          // above the via, tip pointing down at it
      var ax = Math.round(x - w / 2), top = y - 30;
      d = 'M ' + ax + ' ' + top + ' H ' + (ax + w) + ' V ' + (top + 15) + ' H ' + (x + 7) +
          ' L ' + x + ' ' + (top + 22) + ' L ' + (x - 7) + ' ' + (top + 15) + ' H ' + ax + ' Z';
      tx = x; ty = top + 11; anchor = 'middle';
    }
    g.appendChild(el('path', { d: d, 'class': 'offpage-flag' }));
    var t = el('text', { x: tx, y: ty, 'text-anchor': anchor, 'class': 'offpage-label' });
    t.textContent = 'HOME';
    g.appendChild(t);
    svg.appendChild(g);
    entryPos = { x: x, y: y };
  }

  /** Arrival ripple at the entry via — once, after the page settles. */
  function arrive() {
    if (reduceMotion || !entryPos) return;
    [0, 160].forEach(function (delay) {
      var ring = el('circle', { cx: entryPos.x, cy: entryPos.y, r: 6, 'class': 'trace-ripple' });
      ring.style.animationDelay = delay + 'ms';
      ring.addEventListener('animationend', function () { ring.remove(); });
      svg.appendChild(ring);
    });
  }

  function tick(ts) {
    if (current) {
      var cycle = current.len + 600; // tail drains, then a short rest
      var dist = ((ts / 1000) * 340) % cycle;
      if (dist < lastDist) spurs.forEach(function (sp) { sp.done = false; }); // new lap
      lastDist = dist;
      current.at(dist);
      // Side currents peel off as the pulse passes each spur and
      // disappear into its via.
      spurs.forEach(function (sp) {
        var bd = dist - sp.offset;
        if (bd < 0 || sp.done) return;
        if (!sp.c) { sp.c = TraceCurrent.create(layer, sp.path, 'branch'); sp.hit = false; }
        if (!sp.hit && bd >= sp.c.len) {
          sp.hit = true;
          sp.via.classList.remove('is-hit');
          void sp.via.getBoundingClientRect(); // restart the flash
          sp.via.classList.add('is-hit');
        }
        if (!sp.c.at(bd)) { sp.c.remove(); sp.c = null; sp.done = true; }
      });
    }
    requestAnimationFrame(tick);
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 150);
  });
  if ('ResizeObserver' in window) {
    var roTimer = null;
    new ResizeObserver(function () {
      clearTimeout(roTimer);
      roTimer = setTimeout(build, 150);
    }).observe(document.body);
  }

  window.addEventListener('load', function () {
    build();
    setTimeout(arrive, 350);
  });
  build();
  if (!reduceMotion) requestAnimationFrame(tick);
})();
