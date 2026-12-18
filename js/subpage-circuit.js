// =============================================================
// SUB-PAGE CIRCUIT — resume + project pages
// The home page's board, for content pages: traces fan out from a
// HOME entry via below the page header into both margins (geometry in
// js/trace-fans.js, current in js/trace-current.js). All of it stays
// outside the page's measured content, so it never crosses text. Uses
// the shared trace classes from styles.css, so it follows the
// dark/light theme; the saved theme itself is applied by the inline
// snippet in each page's <head>.
// =============================================================
(function () {
  var NS = 'http://www.w3.org/2000/svg';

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
  // The home page's fan design. The signal arrives from the home page at
  // the HOME entry via below the page header. From there one bundle runs
  // down the left margin (its spine the whole page, into a pad) and
  // another runs east along the strip above the content and down the
  // right margin. Traces split off one another, spread apart and end at
  // staggered points in a dot or a ring (js/trace-fans.js); nothing
  // enters the content. A pulse arrives at the via every few seconds
  // and runs down the spine and a random handful of branches.
  var contentEl = document.querySelector('.resume-content, .main-content .content');
  var headerEl  = document.querySelector('.page-header, .resume-header');
  var TF = window.TraceFans;
  if (!contentEl || !TF) return;

  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'subpage-circuit');
  svg.setAttribute('aria-hidden', 'true');
  document.body.appendChild(svg);

  var G = TF.G;
  var PULSE_SPEED  = 340;  // px per second, as on the home page
  var PULSE_EVERY  = 4500; // ms between pulses: a page-tall spine would take ~20 s per lap
  var MAX_PULSES   = 6;
  var BRANCH_SHARE = 0.3;  // share of the branches each pulse lights
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nets = [];   // { path, spine, end }: every end a current can ride to
  var live = [];   // pulses in flight
  var layer = null, entry = null, nextAt = 0;

  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(node);
    return node;
  }
  /** Layout box in page coordinates, immune to the fade-in transforms. */
  function box(node) {
    var x = 0, y = 0, n = node;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x, y: y, w: node.offsetWidth, h: node.offsetHeight };
  }
  function restart(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.getBoundingClientRect(); // restart the CSS animation from the top
    node.classList.add(cls);
  }

  function build() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    live = []; // their currents went with the old drawing
    nets = [];
    entry = null;
    nextAt = 0;
    if (window.innerWidth < 1300) return;

    // Collapse the SVG before measuring, so a previous (taller) build
    // can never inflate the document height it is then sized to.
    svg.setAttribute('height', 0);
    svg.style.height = '0px';
    var W = document.documentElement.clientWidth, H = document.documentElement.scrollHeight;
    var cb = box(contentEl), cs = getComputedStyle(contentEl);
    // Edges of the actual text: the content box has inner padding, so on
    // laptop widths there is still a usable margin beside it.
    var textL = Math.round(cb.x + (parseFloat(cs.paddingLeft) || 0));
    var textR = Math.round(cb.x + cb.w - (parseFloat(cs.paddingRight) || 0));
    var kids = [].slice.call(contentEl.children).map(box).filter(function (b) { return b.w && b.h; });
    if (!kids.length) return;
    var firstTop = Math.min.apply(null, kids.map(function (b) { return b.y; }));
    var hb = headerEl ? box(headerEl) : null;
    var hdrB = hb ? hb.y + hb.h : cb.y;

    var x0 = textL - 22;
    if (x0 - 2 * G < 24) return; // no real margin to draw in
    // The HOME flag goes beside the entry via when it fits, otherwise above it.
    var flagW = Math.round(20 + 4 * 6.1);
    var flagLeft = x0 - 12 - flagW >= 8;
    // The east bundle runs in the strip between the header and the content.
    var xr0 = textR + 22;
    var east = firstTop - hdrB >= (flagLeft ? 34 : 48) && Math.floor((W - 22 - xr0) / G) >= 3;
    var y0 = east ? Math.round(firstTop - 14) : Math.round(hdrB + 30 + (flagLeft ? 0 : 18));
    var endY = H - 60;
    if (endY - y0 < 260) return;

    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.style.height = H + 'px';

    var board = new TF.Board(W, H);
    kids.forEach(function (b) { board.box(b.x - 8, b.y - 8, b.x + b.w + 8, b.y + b.h + 8); });
    if (hb) board.box(hb.x, hb.y, hb.x + hb.w, hdrB + 4);
    if (flagLeft) board.box(x0 - 18 - flagW, y0 - 12, x0, y0 + 12);
    else board.box(x0 - flagW / 2 - 4, y0 - 34, x0 + flagW / 2 + 4, y0 - 4);

    // Left margin, flowing down: the spine runs straight out of the via
    // to a pad at the foot of the page; a second lane leaves the via at
    // 45 degrees, and traces peel off outward (west) as they go.
    var stubs = [], O = [x0, y0 + G];
    var U = Math.floor((endY - O[1]) / G);
    stubs.push([[x0, y0], O], [[x0, y0], [x0 - G, y0 + G]]);
    stubs.forEach(function (p) { board.addSegs(p, 'S'); });
    var L = board.grow({ id: 'L', ignore: ['S'], seed: 17, O: O, fl: [0, 1], cr: [-1, 0],
      U: U, vmin: 0, vmax: Math.floor((x0 - 24) / G), freeEnd: U - 6,
      jog: 0.15, split: 0.12, kMax: 4, life: [14, 90], cap: 12,
      lanes: [{ v: 0, side: 1, pin: true, lead: 'spine', pre: stubs[0] },
              { v: 1, side: 1, pre: stubs[1] }] });

    // East along the strip above the content, then down the right margin,
    // spreading toward the page edge.
    var R = [];
    if (east) {
      var yR0 = y0 + 2 * G, E = [TF.lane([[x0, y0], [xr0, y0, TF.ch(0)], [xr0, yR0]])];
      if (flagLeft) E.push(TF.lane([[x0, y0], [x0 + G, y0 - G], [xr0 + G, y0 - G, TF.ch(1)], [xr0 + G, yR0]]));
      E.forEach(function (p) { board.addSegs(p, 'E'); stubs.push(p); });
      var UR = Math.floor((endY - yR0) / G);
      R = board.grow({ id: 'R', ignore: ['E'], seed: 29, O: [xr0, yR0], fl: [0, 1], cr: [1, 0],
        U: UR, vmin: 0, vmax: Math.floor((W - 22 - xr0) / G), freeEnd: UR - 6,
        jog: 0.25, split: 0.2, kMax: 5, life: [14, 120], cap: 16,
        lanes: E.map(function (p, i) { return { v: i, side: 1, pre: p }; }) });
    }
    draw(W, board.boxes, stubs, L.concat(R));
    entryVia(x0, y0, flagLeft ? 'left' : 'above', flagW);
    layer = el('g', {});
  }

  function draw(W, boxes, stubs, fans) {
    // Faint speckle in the margins: one path of round-capped dots.
    var rand = TF.rng(11), H = +svg.getAttribute('height'), specks = '';
    for (var i = 0, n = Math.round(W * H / 4200); i < n; i++) {
      var x = rand() * W, y = rand() * H, inside = false;
      for (var j = 0; j < boxes.length && !inside; j++) {
        var b = boxes[j];
        inside = x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
      }
      if (!inside) specks += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h0';
    }
    el('path', { d: specks, 'class': 'board-speck' });

    stubs.forEach(function (p) { el('path', { d: TF.dOf(p), 'class': 'trace-line' }); });
    fans.forEach(function (l) {
      el('path', { d: TF.dOf(l.page), 'class': 'trace-line' + (l.lead ? ' trace-line--lead' : '') });
    });
    fans.forEach(function (l) {
      var z = l.page[l.page.length - 1], net = { spine: !!l.lead };
      if (l.lead) net.end = el('rect', { x: z[0] - 5, y: z[1] - 5, width: 10, height: 10, rx: 2, 'class': 'pcb-pad' });
      else if (l.end === 'dot') net.end = el('circle', { cx: z[0], cy: z[1], r: 3, 'class': 'trace-dot' });
      else net.end = el('circle', { cx: z[0], cy: z[1], r: 3.4, 'class': 'trace-ring' });
      net.path = el('path', { d: TF.dOf(TF.routeOf(l)), 'class': 'trace-route' });
      nets.push(net);
    });
  }

  /**
   * Entry via: the signal arrives here from the home page, whose
   * off-page vias lead to this page. A flag pointing at the via says
   * where it came from. Not clickable.
   */
  function entryVia(x, y, side, w) {
    var g = el('g', { 'class': 'offpage offpage--entry' });
    var via = el('circle', { cx: x, cy: y, r: 6, 'class': 'trace-via trace-via--link' }, g);
    var d, tx, ty = y + 3.4, anchor = 'start';
    if (side === 'left') {            // left of the via, tip pointing at it
      var fx = x - 12 - w;
      d = 'M ' + fx + ' ' + (y - 7.5) + ' H ' + (fx + w - 8) + ' L ' + (fx + w) + ' ' + y +
          ' L ' + (fx + w - 8) + ' ' + (y + 7.5) + ' H ' + fx + ' Z';
      tx = fx + 6;
    } else {                          // above the via, tip pointing down at it
      var ax = Math.round(x - w / 2), top = y - 30;
      d = 'M ' + ax + ' ' + top + ' H ' + (ax + w) + ' V ' + (top + 15) + ' H ' + (x + 7) +
          ' L ' + x + ' ' + (top + 22) + ' L ' + (x - 7) + ' ' + (top + 15) + ' H ' + ax + ' Z';
      tx = x; ty = top + 11; anchor = 'middle';
    }
    el('path', { d: d, 'class': 'offpage-flag' }, g);
    el('text', { x: tx, y: ty, 'text-anchor': anchor, 'class': 'offpage-label' }, g).textContent = 'HOME';
    entry = { x: x, y: y, via: via };
  }

  /** Arrival ripple at the entry via — once, after the page settles. */
  function arrive() {
    if (reduceMotion || !entry) return;
    [0, 160].forEach(function (delay) {
      var ring = el('circle', { cx: entry.x, cy: entry.y, r: 6, 'class': 'trace-ripple' });
      ring.style.animationDelay = delay + 'ms';
      ring.addEventListener('animationend', function () { ring.remove(); });
    });
  }

  // ---- Current -------------------------------------------------------
  function fire(t0) {
    if (!nets.length || live.length >= MAX_PULSES) return;
    restart(entry.via, 'is-hit');
    var others = nets.filter(function (n) { return !n.spine; });
    for (var i = others.length - 1; i > 0; i--) { // shuffle
      var j = Math.floor(Math.random() * (i + 1)), t = others[i];
      others[i] = others[j]; others[j] = t;
    }
    var pick = nets.filter(function (n) { return n.spine; })
      .concat(others.slice(0, Math.max(3, Math.round(others.length * BRANCH_SHARE))));
    live.push({ t0: t0, items: pick.map(function (n) {
      return { n: n, c: TraceCurrent.create(layer, n.path, n.spine ? 'main' : 'branch'), hit: false };
    }) });
  }

  function tick(now) {
    if (now >= nextAt) { nextAt = now + PULSE_EVERY; fire(now); }
    for (var i = live.length - 1; i >= 0; i--) {
      var p = live[i], dist = ((now - p.t0) / 1000) * PULSE_SPEED, any = false;
      p.items.forEach(function (it) {
        if (!it.c) return;
        if (!it.hit && dist >= it.c.len) { it.hit = true; restart(it.n.end, 'is-hit'); }
        if (it.c.at(dist)) any = true;
        else { it.c.remove(); it.c = null; }
      });
      if (!any) live.splice(i, 1);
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
  if (!reduceMotion && window.TraceCurrent) requestAnimationFrame(tick);
})();
