// =============================================================
// PORTFOLIO — main.js
// Handles: boot sequence, PCB trace layer, navigation
//          state, sidebar toggle, timeline animation, skill bar
//          animation, image parallax, and the project coverflow
//          carousel.
// =============================================================


// =============================================================
// BOOT SEQUENCE
// A BIOS/POST-style intro that plays once per browser tab
// session before the site is revealed. Click/keypress skips it
// instantly; prefers-reduced-motion skips it automatically.
// =============================================================
(function () {
  const screen = document.getElementById('bootScreen');
  if (!screen) return; // Guard: only run on pages that include the overlay

  // Once per tab session: replaying it on every return to the homepage
  // also blocked Back from restoring the scroll position. RST clears the flag.
  if (document.documentElement.classList.contains('booted')) { screen.remove(); return; }
  try { sessionStorage.setItem('booted', '1'); } catch (e) {}

  const log    = document.getElementById('bootLog');
  const hint   = screen.querySelector('.boot-hint');
  const cursor = document.createElement('span');
  cursor.className = 'boot-cursor';
  log.appendChild(cursor);

  const LINES = [
    { text: 'christian-os v1.0' },
    { text: '' },
    { text: 'initializing kernel',          ok: true },
    { text: 'mounting /home/experience',    ok: true },
    { text: 'loading skills.so',            ok: true },
    { text: 'linking projects.bin',         ok: true },
    { text: 'establishing display output',  ok: true },
    { text: '' },
    { text: 'boot complete — welcome' },
  ];

  function finish() {
    if (screen.classList.contains('boot-done')) return; // skip + timer both call this
    document.documentElement.classList.remove('boot-lock');
    screen.classList.add('boot-done');
    document.removeEventListener('keydown', finish);
    screen.removeEventListener('click', finish);
    // The scroll lock swallowed the browser's jump to #section links from the subpages — redo it now.
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    setTimeout(() => screen.remove(), 650);
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    return;
  }

  document.documentElement.classList.add('boot-lock');
  document.addEventListener('keydown', finish);
  screen.addEventListener('click', finish);

  // Circuit motif behind the boot log — the same board style as the
  // page (45-degree branches, pads and vias) in muted copper so the
  // log stays readable, with current running along the buses while
  // the screen is up. Placed in the top,
  // bottom, and right regions, clear of the centered log text.
  (function buildBootCircuit() {
    const NS  = 'http://www.w3.org/2000/svg';
    const F   = 12;
    const W   = window.innerWidth;
    const H   = window.innerHeight;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'boot-circuit');
    svg.setAttribute('aria-hidden', 'true');
    screen.insertBefore(svg, screen.firstChild);

    const mkPath = (d) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', 'boot-trace');
      svg.appendChild(p);
      return p;
    };
    const mkDot = (x, y, hollow) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x);
      c.setAttribute('cy', y);
      c.setAttribute('r', hollow ? 4.6 : 4.2);
      c.setAttribute('class', hollow ? 'boot-pad--ring' : 'boot-pad--dot');
      svg.appendChild(c);
    };

    const buses = [];

    // Top bus: in from the left edge, two departing twigs, dot end.
    const y1 = Math.round(H * 0.13);
    const e1 = Math.round(W * 0.66);
    buses.push(mkPath(`M -2 ${y1} H ${e1}`));
    mkDot(e1, y1, false);
    const t1 = Math.round(W * 0.22);
    mkPath(`M ${t1} ${y1} L ${t1 + F} ${y1 - F} H ${t1 + F + Math.round(W * 0.18)}`);
    mkDot(t1 + F + Math.round(W * 0.18), y1 - F, true);
    const t2 = Math.round(W * 0.38);
    mkPath(`M ${t2} ${y1} L ${t2 + F} ${y1 + F} H ${t2 + F + Math.round(W * 0.12)}`);
    mkDot(t2 + F + Math.round(W * 0.12), y1 + F, false);

    // Bottom bus: in from the right edge, one twig, dot end.
    const y2 = Math.round(H * 0.87);
    const e2 = Math.round(W * 0.30);
    buses.push(mkPath(`M ${W + 2} ${y2} H ${e2}`));
    mkDot(e2, y2, false);
    const t3 = Math.round(W * 0.60);
    mkPath(`M ${t3} ${y2} L ${t3 - F} ${y2 - F} H ${t3 - F - Math.round(W * 0.14)}`);
    mkDot(t3 - F - Math.round(W * 0.14), y2 - F, true);

    // Right vertical bus with a parallel vertical twig.
    const x3 = Math.round(W * 0.88);
    const v1 = Math.round(H * 0.70);
    buses.push(mkPath(`M ${x3} -2 V ${v1}`));
    mkDot(x3, v1, false);
    const tv = Math.round(H * 0.34);
    mkPath(`M ${x3} ${tv} L ${x3 + F} ${tv + F} V ${tv + F + Math.round(H * 0.16)}`);
    mkDot(x3 + F, tv + F + Math.round(H * 0.16), true);

    // Current riding each bus at staggered phases, until the boot
    // screen is removed from the DOM.
    const currents = window.TraceCurrent ? buses.map(p => TraceCurrent.create(svg, p)) : [];

    function tick(ts) {
      if (!document.body.contains(screen)) return; // boot done — stop
      currents.forEach((c, i) => {
        const cycle = c.len + 260; // let the tail drain before the next lap
        c.at(((ts / 1000) * 480 + cycle * i * 0.37) % cycle);
      });
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })();

  const LINE_GAP = 220; // ms between each line appearing
  const OK_GAP   = 160; // ms after a line before its [ OK ] tag lights up
  let delay = 0;

  LINES.forEach(line => {
    const el = document.createElement('div');
    el.className = 'boot-line';
    el.innerHTML = line.text
      ? (line.ok ? `${line.text} <span class="boot-ok">[ OK ]</span>` : line.text)
      : '&nbsp;';
    log.insertBefore(el, cursor);

    setTimeout(() => el.classList.add('boot-line-visible'), delay);
    if (line.ok) setTimeout(() => el.classList.add('boot-ok-visible'), delay + OK_GAP);
    delay += LINE_GAP;
  });

  setTimeout(() => hint.classList.add('boot-hint-visible'), 300);
  setTimeout(finish, delay + 600);
})();


// =============================================================
// PCB TRACE LAYER (board style)
// The portrait is the board's power source. Small bundles of copper
// traces leave it through the open channels (Home's top padding, the
// gutter beside Skills, the left margin) and fan out where they reach
// open space (js/trace-fans.js): traces spread apart, split off each
// other and end at staggered points in a dot or a ring. Three leads
// land on the U1/U2/U3 section tags (square pads); the RESUME and
// project connectors sit at the ends of branches. Nothing crosses
// content. Each pulse (js/trace-current.js) rides every lead plus a
// random handful of branches; the portrait glows as it leaves.
//
// All measurement uses offsetLeft/offsetTop chains, NOT
// getBoundingClientRect: the sections animate in with a translateY +
// scale transform, and rect-based measurement taken while that runs
// bakes the transform into the geometry.
// =============================================================
(function () {
  const container  = document.getElementById('portfolioSections');
  const netGroup   = document.getElementById('traceNetwork');
  const pulseLayer = document.getElementById('tracePulseLayer');
  const TF = window.TraceFans;
  if (!container || !netGroup || !pulseLayer || !TF || !window.TraceCurrent) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const { G, C0, J, ch, lane, dOf } = TF;
  const PAD = 10; // square pad at each section tag

  // Pages the off-page connectors lead to (order matches the carousel).
  const LINK_PAGES = {
    resume:  { label: 'RESUME',  url: 'resume.html' },
    argus:   { label: 'ARGUS',   url: 'projects/Project-Argus.html' },
    qxq:     { label: 'QXQ',     url: 'projects/QxQ.html' },
    homelab: { label: 'HOMELAB', url: 'projects/Home-Infrastructure.html' },
  };
  const LINK_VIA_R = 6;
  const flagWidth = (key) => Math.round(20 + LINK_PAGES[key].label.length * 6.1);

  // Content the traces keep clear of.
  const CONTENT = ['.home-skills-strip', '.home-greeting', '.datasheet', '#home p', '.home-cta-buttons',
                   '#experience .section-tag', '#experience .doctimeline-item',
                   '#projects .section-tag', '#projects .proj-layout'];

  let nets = [];       // every end a current can ride to: { path, lead, pad, span, end, link }
  let linkRoutes = {}; // key -> { path, x, y, group }: a connector's own trace, for hover pulses
  let leadLen = 0;     // the longest lead: one pulse cycle
  let builtSig = null; // geometry of the current build, to skip identical rebuilds

  const q  = (s) => document.querySelector(s);
  const qa = (s) => [...document.querySelectorAll(s)];

  /** Layout box of `el` relative to the container, immune to CSS transforms. */
  function box(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== container) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(SVG_NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  // ---- Layout ---------------------------------------------------------

  function layout() {
    const sel = ['#home .section-inner', '#projects', '.profile-pic-frame', '#batteryPositive',
                 '#home .home-skills-strip-label', '#experience .section-tag', '#projects .section-tag',
                 '.home-skills-strip', '.home-cta-buttons', '.home-cta-secondary', '.datasheet'];
    if (sel.some(s => !q(s)) || !q('#experience .doctimeline-item')) return null;

    const W = container.clientWidth, H = container.clientHeight;
    const hi = box(q('#home .section-inner'));
    const hc = { l: hi.x + 32, r: hi.x + hi.w - 32, t: hi.y };
    const projB = box(q('#projects'));
    const frame = box(q('.profile-pic-frame'));
    const cx = frame.x + frame.w / 2, cy = frame.y + frame.h / 2;
    const R0 = 121 * (frame.w + 60) / 250 + 7; // just outside the charge ring's ticks
    const onRing = (x, below) => {
      const h = Math.sqrt(Math.max(0, R0 * R0 - (x - cx) ** 2));
      return below ? cy + h : cy - h;
    };
    const tagPoint = (s) => { const b = box(q(s)); return { x: b.x - 12, y: Math.round(b.y + b.h / 2) }; };
    const plus = box(q('#batteryPositive'));
    const u1 = tagPoint('#home .home-skills-strip-label');
    const u2 = tagPoint('#experience .section-tag');
    const u3 = tagPoint('#projects .section-tag');
    const skills = box(q('.home-skills-strip')), cta = box(q('.home-cta-buttons'));
    const resBtn = box(q('.home-cta-secondary')), sheet = box(q('.datasheet'));
    const expTag = box(q('#experience .section-tag'));
    const itemsBottom = Math.max(...qa('#experience .doctimeline-item').map(n => { const b = box(n); return b.y + b.h; }));

    // The left margin carries three lanes beside the U1 lead; on narrower
    // screens there is no room for them, so the board stays bare.
    const mx0 = u1.x - 13;
    if (mx0 - 2 * G < 16) return null;

    const board = new TF.Board(W, H);
    CONTENT.forEach(s => qa(s).forEach(n => {
      const b = box(n);
      board.box(b.x - 8, b.y - 8, b.x + b.w + 8, b.y + b.h + 8);
    }));
    // Corner marks are SVGs (no offsetTop): measure them against their section.
    qa('.board-mark').forEach(m => {
      const sec = m.closest('section');
      const sb = box(sec), sr = sec.getBoundingClientRect(), r = m.getBoundingClientRect();
      const x = sb.x + r.left - sr.left, y = sb.y + r.top - sr.top;
      board.box(x - 8, y - 8, x + r.width + 8, y + r.height + 8);
    });
    board.circle(cx, cy, R0 + 4);

    const Yin = hc.t - 8; // lowest row of the top strip
    const rows = [0, 1, 2, 3].map(i => Yin - i * G);

    // ---- Bundles out of the portrait ----
    // T1: from the "+" terminal, west along the top strip, down the left margin.
    const px0 = plus.x + plus.w / 2, yM0 = Yin + 2 * G;
    const T1 = [0, 1, 2, 3].map(i => {
      const x = px0 + i * G;
      const c = [i === 0 ? [x, plus.y] : [x, onRing(x)], [x, rows[i], ch(i)]];
      if (i === 0) c.push([u1.x, rows[i], C0], [u1.x, u1.y]);
      else c.push([mx0 - (i - 1) * G, rows[i], ch(i - 1)], [mx0 - (i - 1) * G, yM0]);
      return lane(c);
    });
    // T2: from the ring's top right, east along the top strip, down beside the datasheet.
    const xt0 = cx + 75, xr0 = Math.round((sheet.x + sheet.w + hc.r) / 2) - 12, yR0 = Yin + 2 * G;
    const T2 = [0, 1, 2].map(t => {
      const x = xt0 - t * G, xr = xr0 + t * G;
      return lane([[x, onRing(x)], [x, rows[t], ch(t)], [xr, rows[t], ch(t)], [xr, yR0]]);
    });
    // T3: from the ring's lower left, down the gutter between Skills and the
    // intro. Two lanes turn west under Skills, two turn east below the buttons.
    const S = 3, x3 = cx - (R0 - 11);
    const st = [0, 1, 2, 3].map(j => { const x = x3 + j * G; return [x, onRing(x, true)]; });
    const a0 = Math.max(...st.map((p, j) => p[1] - J * G * j)) + 3;
    const yW = skills.y + skills.h + 18, yE = cta.y + cta.h + 16;
    const flX = x3 - S * G - 14, feX = x3 - S * G + 3 * G + 14;
    const T3 = st.map((p, j) => {
      const a = a0 + J * G * j, gx = p[0] - S * G;
      const c = [p, [p[0], a], [gx, a + S * G]];
      if (j < 2) c.push([gx, yW + j * G, ch(j)], [flX, yW + j * G]);
      else c.push([gx, yE + (3 - j) * G, ch(3 - j)], [feX, yE + (3 - j) * G]);
      return lane(c);
    });
    T1.forEach(p => board.addSegs(p, 'T1'));
    T2.forEach(p => board.addSegs(p, 'T2'));
    T3.forEach(p => board.addSegs(p, 'T3'));

    // ---- Connectors: placed first so every fan keeps clear of the flags ----
    const flagBox = (x, y, key) => board.box(x - 10, y - 15, x + 12 + flagWidth(key) + 8, y + 15);
    const gapRow = Math.round((itemsBottom + projB.y) / 2), fpX0 = mx0 - G + 16;
    const fpAt = (frac) => Math.round((frac * W - fpX0) / G);
    const uA = fpAt(0.28), uQ = fpAt(0.5), uH = fpAt(0.72);
    const uRes = Math.round((resBtn.x + resBtn.w + 24 - feX) / G);
    flagBox(feX + uRes * G, yE, 'resume');
    flagBox(fpX0 + uA * G, gapRow - 2 * G, 'argus');
    flagBox(fpX0 + uQ * G, gapRow + 2 * G, 'qxq');
    flagBox(fpX0 + uH * G, gapRow - 2 * G, 'homelab');

    // ---- Fans ----
    // Left margin, flowing down: the U2/U3 leads and the project feeder,
    // with traces peeling off outward (west) and stopping at staggered heights.
    const exitAt = (y) => Math.floor((y - C0 - 3 - yM0) / G);
    const u3Bend = u3.y - (mx0 - 2 * G - u3.x);
    const M = board.grow({ id: 'M', ignore: ['T1'], seed: 3, O: [mx0, yM0], fl: [0, 1], cr: [-1, 0],
      U: exitAt(u3Bend), vmin: 0, vmax: Math.floor((mx0 - 24) / G), freeEnd: exitAt(u3Bend) - 6,
      jog: 0.15, split: 0.09, kMax: 4, life: [14, 90], cap: 12,
      lanes: [
        { v: 0, side: 1, pin: true, endAt: exitAt(u2.y), tail: [[mx0, u2.y, C0], [u2.x, u2.y]], lead: 'u2', pre: T1[1] },
        { v: 1, side: 1, pin: true, endAt: exitAt(gapRow), tail: [[mx0 - G, gapRow, C0], [fpX0, gapRow]], feeds: true, pre: T1[2] },
        { v: 2, side: 1, pin: true, tail: [[mx0 - 2 * G, u3Bend], [u3.x, u3.y]], lead: 'u3', pre: T1[3] },
      ] });
    const feeder = M.find(l => l.feeds);

    // Experience -> Projects gap, flowing east: the feeder splits into the
    // three project connectors, plus a few loose branches.
    const flagU = Math.ceil((12 + flagWidth('argus') + 10) / G);
    const FP = board.grow({ id: 'FP', ignore: ['M', 'T1'], seed: 7, O: [fpX0, gapRow], fl: [1, 0], cr: [0, 1],
      U: Math.floor((hc.r - 10 - fpX0) / G),
      vmin: -Math.floor((gapRow - itemsBottom - 10) / G), vmax: Math.floor((projB.y - 6 - gapRow) / G),
      jog: 0.15, split: 0.2, kMax: 3, life: [10, 50], cap: 12,
      lanes: [{ v: 0, side: 0, pin: true, key: 'fp', end: 'ring', pre: TF.routeOf(feeder) }],
      splits: [
        { key: 'fp', at: 3,              side: -1, k: 2, endAt: uA, link: 'argus' },
        { key: 'fp', at: 8,              side: 1,  k: 2, endAt: uQ, link: 'qxq' },
        { key: 'fp', at: uA + flagU + 2, side: -1, k: 2, endAt: uH, link: 'homelab' },
      ] });

    // Right of the datasheet, flowing down: one lane spreads west and stops
    // above the intro; two are steered into the right margin and run on down it.
    const vt = Math.max(10, Math.ceil((hc.r + 10 - xr0) / G) + 1); // first margin column for the outer lane
    const FR = board.grow({ id: 'FR', ignore: ['T2'], seed: 21, O: [xr0, yR0], fl: [0, 1], cr: [1, 0],
      U: Math.floor((itemsBottom - yR0) / G),
      vmin: -Math.floor((xr0 - sheet.x - sheet.w - 10) / G), vmax: Math.floor((W - 22 - xr0) / G),
      jog: 0.3, split: 0.3, kMax: 6, life: [10, 170], cap: 28,
      lanes: [{ v: 0, side: -1, pre: T2[0] },
              { v: 1, side: 1, pre: T2[1], jogs: [{ at: 5, k: 6 }, { at: 15, k: vt - 8 }] },
              { v: 2, side: 1, pre: T2[2], jogs: [{ at: 3, k: 6 }, { at: 13, k: vt - 8 }] }] });

    // Home -> Experience gap, flowing east: the top lane is the RESUME connector.
    const FE = board.grow({ id: 'FE', ignore: ['T3'], seed: 5, O: [feX, yE], fl: [1, 0], cr: [0, 1],
      U: Math.floor((hc.r - 10 - feX) / G), vmin: 0, vmax: Math.floor((expTag.y - 10 - yE) / G),
      jog: 0.2, split: 0.16, kMax: 5, life: [12, 80], cap: 18,
      lanes: [{ v: 0, side: 0, pin: true, endAt: uRes, link: 'resume', pre: T3[3] }, { v: 1, side: 1, pre: T3[2] }] });

    // Under Skills, flowing west into Home's bottom-left corner.
    const FL = board.grow({ id: 'FL', ignore: ['T3'], seed: 13, O: [flX, yW], fl: [-1, 0], cr: [0, 1],
      U: Math.floor((flX - mx0 - 14) / G), vmin: 0, vmax: Math.floor((expTag.y - 10 - yW) / G),
      jog: 0.22, split: 0.2, kMax: 6, life: [10, 50], cap: 22,
      lanes: [{ v: 0, side: 1, pre: T3[0] }, { v: 1, side: 1, pre: T3[1] }] });

    return { W, H, bandTop: projB.y, boxes: board.boxes, trunks: [T1, T2, T3],
             fans: [...M, ...FP, ...FR, ...FE, ...FL], pads: { u1, u2, u3 } };
  }

  // ---- Drawing --------------------------------------------------------

  function draw(geo) {
    netGroup.replaceChildren();
    nets = [];
    linkRoutes = {};
    const { W, bandTop, boxes, trunks, fans, pads } = geo;
    const T1 = trunks[0];
    const board = svgEl('g', {}, netGroup);

    // Faint speckle across the board, kept out from behind content:
    // one path of round-capped dots.
    const rand = TF.rng(11);
    let specks = '';
    for (let i = 0, n = Math.round(W * bandTop / 4200); i < n; i++) {
      const x = rand() * W, y = rand() * bandTop;
      if (boxes.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)) continue;
      specks += `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
    }
    svgEl('path', { d: specks, class: 'board-speck' }, board);

    // A trace; the part inside the dark Projects band takes the band colour.
    const stroke = (pts, lead) => {
      const cls = 'trace-line' + (lead ? ' trace-line--lead' : '');
      const k = pts.findIndex((p, i) => i && pts[i - 1][1] < bandTop && p[1] >= bandTop);
      if (k < 0) {
        svgEl('path', { d: dOf(pts), class: cls + (pts[0][1] >= bandTop ? ' trace-line--band' : '') }, board);
        return;
      }
      const a = pts[k - 1], b = pts[k], f = (bandTop - a[1]) / (b[1] - a[1]);
      const m = [a[0] + (b[0] - a[0]) * f, bandTop];
      svgEl('path', { d: dOf([...pts.slice(0, k), m]), class: cls }, board);
      svgEl('path', { d: dOf([m, ...pts.slice(k)]), class: cls + ' trace-line--band' }, board);
    };
    trunks.forEach(T => T.forEach((p, i) => stroke(p, T === T1 && i !== 2)));
    fans.forEach(l => stroke(l.page, !!l.lead));

    // The "-" terminal's return path: a short lead into a ground symbol.
    const minus = q('.battery-terminal--minus');
    if (minus) {
      const m = box(minus), gx = Math.round(m.x + m.w / 2), gt = m.y + m.h + 2;
      svgEl('path', { d: `M ${gx} ${gt} v 12 M ${gx - 9} ${gt + 12} h 18 M ${gx - 5.5} ${gt + 16} h 11 M ${gx - 2} ${gt + 20} h 4`,
                      class: 'trace-ground' }, board);
    }

    const pad = (p, band) => svgEl('rect', { x: p.x - PAD / 2, y: p.y - PAD / 2, width: PAD, height: PAD, rx: 2,
                                             class: 'pcb-pad' + (band ? ' pcb-pad--band' : '') }, netGroup);
    const spans = {
      u1: q('#home .home-skills-strip-label span'),
      u2: q('#experience .section-tag span'),
      u3: q('#projects .section-tag span'),
    };
    const routes = [{ route: T1[0], net: { lead: 'u1', pad: pad(pads.u1), span: spans.u1 } }];

    fans.forEach(l => {
      const z = l.page[l.page.length - 1];
      const net = { lead: l.lead };
      if (l.lead) {
        net.pad = pad(pads[l.lead], l.lead === 'u3');
        net.span = spans[l.lead];
      } else if (l.link) {
        net.link = l.link;
        offPage(l.link, z[0], z[1], l.page);
      } else if (l.end) {
        net.end = l.end === 'dot'
          ? svgEl('circle', { cx: z[0], cy: z[1], r: 3, class: 'trace-dot' }, board)
          : svgEl('circle', { cx: z[0], cy: z[1], r: 3.4, class: 'trace-ring' }, board);
      } else return; // the project feeder: its branches carry the current on
      routes.push({ route: TF.routeOf(l), net });
    });

    // Invisible routes the currents ride, from the portrait to each end.
    leadLen = 0;
    routes.forEach(({ route, net }) => {
      net.path = svgEl('path', { d: dOf(route), class: 'trace-route' }, netGroup);
      if (net.lead) leadLen = Math.max(leadLen, net.path.getTotalLength());
      nets.push(net);
    });
  }

  /**
   * Off-page connector: a via plus a flag naming the page the trace
   * leads to. Clicking opens that page (a mouse extra; the buttons and
   * cards stay the main way in); hovering it sends a pulse along its
   * own trace, `own` (from where it split off to the via).
   */
  function offPage(key, x, y, own) {
    const page = LINK_PAGES[key];
    const w  = flagWidth(key);
    const fx = x + LINK_VIA_R + 6;
    const g  = svgEl('g', { class: 'offpage', 'data-link': key }, netGroup);
    svgEl('circle', { cx: x, cy: y, r: LINK_VIA_R, class: 'trace-via trace-via--link' }, g);
    svgEl('path', {
      d: `M ${fx} ${y - 7.5} H ${fx + w - 8} L ${fx + w} ${y} L ${fx + w - 8} ${y + 7.5} H ${fx} Z`,
      class: 'offpage-flag',
    }, g);
    svgEl('text', { x: fx + 6, y: y + 3.4, class: 'offpage-label' }, g).textContent = page.label;
    g.addEventListener('click', () => { location.href = page.url; });
    g.addEventListener('mouseenter', () => sendLinkPulse(key));
    const path = svgEl('path', { d: dOf(own), class: 'trace-route' }, netGroup);
    linkRoutes[key] = { path, x, y, group: g };
  }

  // ---- Current ----------------------------------------------------
  //
  // Each pulse leaves the portrait along every lead and a random
  // handful of branches; branches share their start with the trace
  // they split from, so the pulse visibly splits at each junction.
  // When a lead's current reaches its tag, the pad flashes and the
  // U-header text lights up; a branch's dot or ring flashes, and a
  // connector's via drops the signal through. Clicking the portrait
  // adds a pulse.

  const PULSE_SPEED  = 340; // px per second
  const PULSE_REST   = 2.2; // idle seconds between automatic pulses
  const MAX_PULSES   = 6;   // clicks are additive; uncapped spamming lagged the page
  const BRANCH_SHARE = 0.3; // share of the branches each pulse lights
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const livePulses = [];
  let nextAutoAt   = 0;

  function restartAnim(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.getBoundingClientRect(); // restart the CSS animation from the top
    node.classList.add(cls);
  }

  function igniteTag(span) {
    if (!span) return;
    restartAnim(span, 'tag-pulse-wave');
    span.addEventListener('animationend', () => span.classList.remove('tag-pulse-wave'), { once: true });
  }

  // Glow around the portrait: swells as a pulse leaves, fades as the ring refills.
  const portraitFrame = q('.profile-pic-frame');
  const glow = document.createElement('div');
  glow.className = 'pulse-glow';
  if (portraitFrame) portraitFrame.appendChild(glow);

  // Charge gauge around the portrait: ticks fill between automatic
  // pulses and empty when one leaves. Gaps where the "+" lead (upper
  // left) and the ground lead (lower right) cross the ring.
  const ring  = document.getElementById('chargeRing');
  const ticks = [];
  if (ring) {
    const N = 48;
    for (let i = 0; i < N; i++) {
      const deg = 270 + (i / N) * 360; // from 12 o'clock, clockwise (SVG y points down)
      const a = deg % 360;
      if ((a > 212 && a < 248) || (a > 32 && a < 68)) continue;
      const cos = Math.cos(deg * Math.PI / 180), sin = Math.sin(deg * Math.PI / 180);
      ticks.push(svgEl('line', { x1: cos * 111, y1: sin * 111, x2: cos * 121, y2: sin * 121, class: 'charge-tick' }));
    }
    ring.append(...ticks);
    if (reduceMotion) ticks.forEach(t => t.classList.add('is-on'));
  }
  let lastFire = 0, litTicks = -1;

  function drawCharge(now) {
    const f = Math.max(0, Math.min(1, (now - lastFire) / Math.max(1, nextAutoAt - lastFire)));
    const n = Math.round(f * ticks.length);
    if (n === litTicks) return;
    litTicks = n;
    ticks.forEach((t, i) => t.classList.toggle('is-on', i < n));
  }

  function spawnPulse(t0) {
    lastFire = t0;
    restartAnim(glow, 'is-firing');
    if (!nets.length || livePulses.length >= MAX_PULSES) return;
    const others = nets.filter(n => !n.lead);
    for (let i = others.length - 1; i > 0; i--) { // shuffle
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    const pick = nets.filter(n => n.lead).concat(others.slice(0, Math.max(4, Math.round(others.length * BRANCH_SHARE))));
    livePulses.push({ t0, items: pick.map(n => ({ n, c: TraceCurrent.create(pulseLayer, n.path, n.lead ? 'main' : 'branch'), hit: false })) });
  }

  function arrive(n) {
    if (n.lead) {
      restartAnim(n.pad, 'is-hit');
      igniteTag(n.span);
    } else if (n.link) dropThrough(linkRoutes[n.link]);
    else restartAnim(n.end, 'is-hit');
  }

  function pulseTick(now) {
    // The supply keeps its rhythm even where the traces are hidden
    // (narrow screens), so the charge ring still fills and fires.
    if (now >= nextAutoAt) {
      nextAutoAt = now + ((leadLen ? leadLen / PULSE_SPEED : 4) + PULSE_REST) * 1000;
      spawnPulse(now);
    }
    drawCharge(now);
    for (let i = livePulses.length - 1; i >= 0; i--) {
      const p = livePulses[i];
      const dist = ((now - p.t0) / 1000) * PULSE_SPEED;
      let visible = false;
      for (const it of p.items) {
        if (!it.c) continue;
        if (!it.hit && dist >= it.c.len) { it.hit = true; arrive(it.n); }
        if (it.c.at(dist)) visible = true;
        else { it.c.remove(); it.c = null; }
      }
      if (!visible) livePulses.splice(i, 1);
    }

    for (let i = linkPulses.length - 1; i >= 0; i--) {
      const lp = linkPulses[i];
      const dist = ((now - lp.t0) / 1000) * LINK_SPEED;
      if (!lp.hit && dist >= lp.c.len) {
        lp.hit = true;
        dropThrough(lp.r);
      }
      if (!lp.c.at(dist)) {
        lp.c.remove();
        linkPulses.splice(i, 1);
      }
    }
    requestAnimationFrame(pulseTick);
  }

  // ---- Link pulses -------------------------------------------------
  // Hovering a link to another page (View Resume, a project card, or
  // the off-page flag itself) sends one quick pulse along that page's
  // trace; it drops through the via with a flash and a ripple, as if
  // the signal continued on the next page.

  const LINK_SPEED = 620; // px per second — snappier than the trunk pulses
  const linkPulses = [];
  const lastLinkPulse = {};

  function sendLinkPulse(key) {
    if (reduceMotion) return;
    const r = linkRoutes[key];
    if (!r) return;
    const now = performance.now();
    if (now - (lastLinkPulse[key] || 0) < 700) return; // one per hover
    lastLinkPulse[key] = now;
    linkPulses.push({ r, t0: now, c: TraceCurrent.create(pulseLayer, r.path), hit: false });
  }

  function dropThrough(r) {
    if (!r || !r.path.isConnected) return; // the wiring was rebuilt meanwhile
    restartAnim(r.group.querySelector('.trace-via--link'), 'is-hit');
    for (const delay of [0, 160]) {
      const ripple = svgEl('circle', { cx: r.x, cy: r.y, r: LINK_VIA_R, class: 'trace-ripple' });
      ripple.style.animationDelay = delay + 'ms';
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      pulseLayer.appendChild(ripple);
    }
  }

  // ---- Rebuild wiring ----------------------------------------------

  function rebuildAll() {
    const geo = window.innerWidth < 1300 ? null : layout(); // matches CSS hide breakpoint
    const sig = geo ? geo.fans.map(l => dOf(l.page)).join('') + geo.trunks.flat().join() : '';
    if (sig === builtSig) return;
    builtSig = sig;
    // In-flight currents ride the old routes: drop them, and send a
    // fresh pulse now rather than waiting out a full cycle.
    livePulses.splice(0).forEach(p => p.items.forEach(it => it.c && it.c.remove()));
    linkPulses.splice(0).forEach(lp => lp.c.remove());
    nextAutoAt = 0;
    if (geo) draw(geo);
    else {
      netGroup.replaceChildren();
      nets = [];
      linkRoutes = {};
      leadLen = 0;
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(rebuildAll, 150);
  });

  // Re-measure whenever the container's laid-out size changes (images
  // loading, fonts settling). The SVG overlay is inset:0 so redrawing
  // it can never itself resize the container (no feedback loop).
  if ('ResizeObserver' in window) {
    let roTimer = null;
    new ResizeObserver(() => {
      clearTimeout(roTimer);
      roTimer = setTimeout(rebuildAll, 120);
    }).observe(container);
  }

  window.addEventListener('load', rebuildAll);
  rebuildAll();
  setTimeout(rebuildAll, 500); // belt-and-braces after fonts/images settle

  if (!reduceMotion) requestAnimationFrame(pulseTick);

  // The portrait is the circuit's power source — each click sends one
  // more pulse down the wires, additive with whatever is already in flight.
  if (portraitFrame && !reduceMotion) {
    portraitFrame.classList.add('pulse-clickable');
    portraitFrame.title = 'Send a pulse through the circuit';
    portraitFrame.addEventListener('click', () => spawnPulse(performance.now()));
  }

  // Real links to other pages send a pulse to their off-page via.
  qa('a[href="resume.html"]').forEach((a) => {
    a.addEventListener('mouseenter', () => sendLinkPulse('resume'));
  });
  const CARD_LINKS = ['argus', 'qxq', 'homelab']; // carousel order
  qa('.wheel-card').forEach((card) => {
    const key = CARD_LINKS[Number(card.dataset.index)];
    if (key) card.addEventListener('mouseenter', () => sendLinkPulse(key));
  });
})();


// =============================================================
// IMAGE PARALLAX
// Subtle scroll-linked drift on timeline photos, updated from a
// single rAF-throttled scroll handler.
// =============================================================

const parallaxImages  = Array.from(document.querySelectorAll('[data-parallax]'));
let   scrollFxTicking = false;

function updateScrollFx() {
  // Drift each photo within its fixed-size frame based on
  // how far its center is from the viewport center. The frame is 30% taller
  // than its box (see .doctimeline-thumb CSS) so this never reveals empty edges.
  const viewportCenter = window.innerHeight / 2;
  parallaxImages.forEach(img => {
    const rect = img.parentElement.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return; // skip offscreen images
    const elCenter = rect.top + rect.height / 2;
    const delta = (elCenter - viewportCenter) * 0.08;
    const clamped = Math.max(-22, Math.min(22, delta));
    img.style.transform = `translateY(${clamped}px)`;
  });

  scrollFxTicking = false;
}

window.addEventListener('scroll', () => {
  if (!scrollFxTicking) {
    requestAnimationFrame(updateScrollFx);
    scrollFxTicking = true;
  }
});
window.addEventListener('load', updateScrollFx);
updateScrollFx();


// =============================================================
// MOBILE MENU
// =============================================================

/** Toggle the mobile nav panel open/closed. */
function toggleSidebar() {
  document.getElementById('mobileNav').classList.toggle('active');
}


// =============================================================
// ACTIVE NAV LINK ON SCROLL
// Highlights the nav link that corresponds to the section
// currently in view.
// =============================================================

const sections = document.querySelectorAll('.content-section');
const navLinks = document.querySelectorAll('.nav-link');

window.addEventListener('scroll', () => {
  let current = '';
  const scrollPosition = pageYOffset + 200;

  sections.forEach(section => {
    const sectionTop    = section.offsetTop;
    const sectionBottom = sectionTop + section.offsetHeight;
    if (scrollPosition >= sectionTop && scrollPosition < sectionBottom) {
      current = section.getAttribute('id');
    }
  });

  // Snap to last section when scrolled to the very bottom
  if ((window.innerHeight + window.pageYOffset) >= document.body.offsetHeight - 50) {
    current = sections[sections.length - 1].getAttribute('id');
  }

  navLinks.forEach(link => {
    link.classList.remove('active');
    const href = link.getAttribute('href');
    if (href && href.substring(1) === current) {
      link.classList.add('active');
    }
  });

  checkTimelineItems();
});

// Close mobile nav when clicking outside of it
document.addEventListener('click', (e) => {
  const mobileNav = document.getElementById('mobileNav');
  const toggle    = document.querySelector('.mobile-menu-toggle');

  if (
    window.innerWidth <= 768 &&
    mobileNav &&
    !mobileNav.contains(e.target) &&
    !toggle.contains(e.target) &&
    mobileNav.classList.contains('active')
  ) {
    mobileNav.classList.remove('active');
  }
});

// Close the mobile nav when a nav link is clicked
navLinks.forEach(link => {
  link.addEventListener('click', () => {
    document.getElementById('mobileNav').classList.remove('active');
  });
});


// =============================================================
// EXPERIENCE TIMELINE
// Two-column document-style list: each row fades in and its rule
// lights up (via the .visible class) as it scrolls into view.
// =============================================================

const timelineItems = document.querySelectorAll('.doctimeline-item');

/** Mark timeline items visible as they scroll into the viewport. */
function checkTimelineItems() {
  timelineItems.forEach(item => {
    if (item.classList.contains('visible')) return;
    const rect = item.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.75) {
      item.classList.add('visible');
    }
  });
}


// =============================================================
// SECTION SCROLL ANIMATIONS
// Fades content sections in as they enter the viewport.
// =============================================================

const contentSections = document.querySelectorAll('.content-section:not(#home)');

function checkSections() {
  contentSections.forEach(section => {
    if (section.getBoundingClientRect().top < window.innerHeight * 0.8) {
      section.classList.add('visible');
    }
  });
}

window.addEventListener('scroll', checkSections);
window.addEventListener('load', checkSections);
checkSections();


// =============================================================
// SKILL BAR ANIMATIONS
// Extends the progress fill bar when a skill category
// scrolls into view (runs once per category via IntersectionObserver).
// =============================================================

const skillObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.skill-row').forEach((bar, index) => {
        setTimeout(() => bar.classList.add('animated'), index * 100);
      });
      skillObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.skill-category').forEach(cat => skillObserver.observe(cat));


// =============================================================
// PROJECT COVERFLOW CAROUSEL
// Flanking cards are visible peeking beside the active one (bold
// 3D depth + rotation), auto-advance, dot navigation, and a synced
// detail panel on the right. The scene clips at its own column
// edge (see .wheel-scene overflow:hidden in CSS), so a flanking
// card can never bleed into the detail panel — the carousel column
// is also given more relative width (see .proj-layout) for room.
// =============================================================
(function () {
  const stage = document.getElementById('wheelStage');
  if (!stage) return; // Guard: only run on pages with the carousel

  const cards   = Array.from(stage.querySelectorAll('.wheel-card'));
  const details = Array.from(document.querySelectorAll('.proj-detail'));
  const dots    = Array.from(document.querySelectorAll('.proj-dot'));
  const btnPrev = document.getElementById('projPrev');
  const btnNext = document.getElementById('projNext');
  const scene   = document.getElementById('wheelScene');

  const TOTAL      = cards.length;
  const AUTO_DELAY = 3500; // ms between auto-advances

  // Coverflow depth constants — bolder than a subtle carousel on purpose
  const FLANK_Z       = -260;  // translateZ for non-active cards (px)
  const FLANK_ROT     = 52;    // rotateY for non-active cards (deg)
  const FLANK_SCALE   = 0.8;   // scale for non-active cards
  const FLANK_OPACITY = 0.62;  // opacity for non-active cards — visible, not washed out
  const BACK_OPACITY  = 0;     // cards further back are fully hidden

  let current   = 0;
  let autoTimer = null;

  const flankX = () => cards[0].offsetWidth * 0.68; // horizontal offset for flanking cards

  /** Apply transform/opacity/zIndex to every card based on current index. */
  function render() {

    cards.forEach((card, i) => {
      // Relative position: 0 = active, negative = left, positive = right
      let rel = i - current;
      if (rel >  Math.floor(TOTAL / 2)) rel -= TOTAL;
      if (rel < -Math.floor(TOTAL / 2)) rel += TOTAL;

      let tx, tz, ry, scale, opacity, zIndex;

      if (rel === 0) {
        // Active card — front and center
        tx = 0; tz = 0; ry = 0;
        scale = 1; opacity = 1; zIndex = 10;
        card.classList.add('is-active');
      } else if (rel === -1) {
        // Left flanking card
        tx = -flankX(); tz = FLANK_Z; ry = FLANK_ROT;
        scale = FLANK_SCALE; opacity = FLANK_OPACITY; zIndex = 5;
        card.classList.remove('is-active');
      } else if (rel === 1) {
        // Right flanking card
        tx = flankX(); tz = FLANK_Z; ry = -FLANK_ROT;
        scale = FLANK_SCALE; opacity = FLANK_OPACITY; zIndex = 5;
        card.classList.remove('is-active');
      } else {
        // Back card — hidden behind the active card
        tx = 0; tz = FLANK_Z * 2; ry = 0;
        scale = 0.6; opacity = BACK_OPACITY; zIndex = 1;
        card.classList.remove('is-active');
      }

      card.style.transform = `translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) scale(${scale})`;
      card.style.opacity   = opacity;
      card.style.zIndex    = zIndex;
    });

    // Sync dot indicators
    dots.forEach((d, i) => d.classList.toggle('active', i === current));

    // Show matching detail panel
    details.forEach(d => {
      d.classList.toggle('is-visible', +d.dataset.detail === current);
    });
  }

  /** Navigate to a specific card index (wraps around). */
  function goTo(index) {
    current = ((index % TOTAL) + TOTAL) % TOTAL;
    render();
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  function startAuto() {
    stopAuto();
    autoTimer = setInterval(next, AUTO_DELAY);
  }

  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }

  // Arrow and dot click handlers — restart auto-advance after manual interaction
  btnNext.addEventListener('click', () => { next(); stopAuto(); startAuto(); });
  btnPrev.addEventListener('click', () => { prev(); stopAuto(); startAuto(); });
  dots.forEach(d => d.addEventListener('click', () => {
    goTo(+d.dataset.index); stopAuto(); startAuto();
  }));

  /**
   * URLs for each project card, index-matched.
   * Use null for cards that don't yet have a page (e.g. WIP).
   */
  const PROJECT_URLS = [
    'projects/Project-Argus.html',
    'projects/QxQ.html',
    'projects/Home-Infrastructure.html'
  ];

  cards.forEach((card, i) => {
    card.addEventListener('click', () => {
      if (i !== current) {
        // Flanking card clicked: bring it to center
        goTo(i); stopAuto(); startAuto();
      } else {
        // Active card clicked: navigate to project page if available
        const url = PROJECT_URLS[i];
        if (url) location.href = url;
      }
    });
  });

  // Pause auto-advance while hovering the carousel
  scene.addEventListener('mouseenter', stopAuto);
  scene.addEventListener('mouseleave', startAuto);

  // ...and while keyboard focus is inside, so the focused "View project" link can't rotate away
  const layout = scene.closest('.proj-layout') || scene;
  layout.addEventListener('focusin', stopAuto);
  layout.addEventListener('focusout', (e) => { if (!layout.contains(e.relatedTarget)) startAuto(); });

  // Initialize once fonts/images are loaded so flankX() is accurate
  window.addEventListener('load', () => {
    goTo(0);
    startAuto();
  });

  window.addEventListener('resize', () => {
    render();
  });

  // Also initialize the timeline alongside the carousel
  window.addEventListener('load', checkTimelineItems);
  window.addEventListener('scroll', checkTimelineItems);
})();


// =============================================================
// POWER TOGGLE (theme)
// The nav's power button toggles html.dark, which flips the whole
// stone color ramp in CSS — a real theme swap, NOT a filter
// inversion, so images are never altered. A transient .theme-fade
// class makes the swap ease instead of hard-cutting. Persisted per
// browser; every page applies the saved theme in its <head>.
// =============================================================
(function () {
  const btn = document.getElementById('powerToggle');
  if (!btn) return;

  const KEY  = 'siteTheme';
  const root = document.documentElement;

  let fadeTimer = null;
  btn.addEventListener('click', () => {
    root.classList.add('theme-fade');
    const dark = root.classList.toggle('dark');
    localStorage.setItem(KEY, dark ? 'dark' : 'light');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 650);
  });

  // RST — reboot: back to the top and reload, clearing the once-per-session
  // flag so the BIOS boot sequence replays.
  const rst = document.getElementById('resetButton');
  if (rst) {
    rst.addEventListener('click', () => {
      try { sessionStorage.removeItem('booted'); } catch (e) {}
      window.scrollTo(0, 0);
      location.reload();
    });
  }
})();


// =============================================================
// FOOTER TITLE BLOCK — REV
// Shows the page's last-modified month (GitHub Pages sends it
// with each deploy), so the revision updates itself. Keeps the
// hardcoded fallback if the date can't be read.
// =============================================================
(function setTitleBlockRev() {
  const el = document.getElementById('titleBlockRev');
  if (!el) return;
  const d = new Date(document.lastModified);
  if (isNaN(d)) return;
  el.textContent = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0');
})();
