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
// One connecting trace, drawn like a real board: the portrait's "+"
// terminal leads across Home's top padding into a straight trunk in
// the left gutter. The trunk Y-splits into the U1/U2/U3 section tags
// (each ending in a square pad) and into the two gaps between
// sections, where traces run to off-page connectors for the resume
// and the three project pages. A thinner companion trace runs beside
// the trunk and ends in vias; two small parts with silkscreen labels
// sit on the trunk. Current (js/trace-current.js) lights the trace
// copper as it passes. Only 45-degree direction changes, and nothing
// crosses content.
//
// All measurement uses offsetLeft/offsetTop chains, NOT
// getBoundingClientRect: the sections animate in with a translateY +
// scale transform, and rect-based measurement taken while that runs
// bakes the transform into the geometry.
// =============================================================
(function () {
  const container  = document.getElementById('portfolioSections');
  const blackPath  = document.getElementById('sectionTraceBlack');
  const whitePath  = document.getElementById('sectionTraceWhite');
  const padU1      = document.getElementById('sectionTracePadU1');
  const padU2      = document.getElementById('sectionTracePadU2');
  const padU3      = document.getElementById('sectionTracePadU3');
  const refPath    = document.getElementById('sectionTracePath');
  const refU1      = document.getElementById('sectionTracePathU1');
  const refU2      = document.getElementById('sectionTracePathU2');
  const pulseLayer = document.getElementById('tracePulseLayer');
  const netGroup   = document.getElementById('traceNetwork');
  if (!container || !blackPath || !whitePath || !padU1 || !padU2 || !padU3 ||
      !refPath || !refU1 || !refU2 || !pulseLayer || !netGroup || !window.TraceCurrent) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const FORK   = 12; // 45-degree leg of a Y-split
  const PAD    = 10; // square pad at each section tag
  const BUS    = 10; // companion trace offset, left of the trunk
  const SPUR   = 14; // 45-degree leg of a spur leaving the trunk

  // Side traces the main pulse feeds. Each: { route, offset, end }, where
  // `offset` is how far along the main route the branch splits off, so
  // its current starts exactly as the main pulse passes. Rebuilt with
  // the wiring.
  let branches = [];

  // Trunk X — recomputed per rebuild, centered between the page's left
  // edge and the leftmost section content box.
  let trunkX = 80;

  /** Position of `el` relative to the container, immune to CSS transforms. */
  function absPos(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== container) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return { x, y };
  }

  function centerOf(el) {
    const p = absPos(el);
    return { x: p.x + el.offsetWidth / 2, y: p.y + el.offsetHeight / 2 };
  }

  /** Per-section vertical range + real content box edges (for safe routing). */
  function measureSections() {
    const out = [];
    for (const id of ['home', 'experience', 'projects']) {
      const sec = document.getElementById(id);
      const inner = sec && sec.querySelector('.section-inner');
      if (!sec || !inner) return null;
      const sp = absPos(sec);
      const ip = absPos(inner);
      const pad = 32; // .section-inner side padding
      out.push({ id, top: sp.y, bottom: sp.y + sec.offsetHeight,
                 contentLeft: ip.x + pad, contentRight: ip.x + inner.offsetWidth - pad });
    }
    return out;
  }

  function svgEl(name, attrs) {
    const node = document.createElementNS(SVG_NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  // Measuring only (never shown): length of a route given as path data.
  const scratch = svgEl('path', { class: 'trace-route' });
  pulseLayer.parentNode.appendChild(scratch);
  const lenOf = (d) => { scratch.setAttribute('d', d); return scratch.getTotalLength(); };

  function placePad(rect, x, y) {
    rect.setAttribute('x', x - PAD / 2);
    rect.setAttribute('y', y - PAD / 2);
    rect.setAttribute('width', PAD);
    rect.setAttribute('height', PAD);
    rect.setAttribute('rx', 2);
  }

  function updateSectionTrace(secs) {
    const battery = document.getElementById('batteryPositive');
    const u1 = document.querySelector('#home .home-skills-strip-label');
    const u2 = document.querySelector('#experience .section-tag');
    const u3 = document.querySelector('#projects .section-tag');
    if (!battery || !u1 || !u2 || !u3) return null;

    // The lead leaves from the top edge of the "+" terminal, so the
    // trace meets the badge instead of being drawn across it.
    const p0 = { x: centerOf(battery).x, y: absPos(battery).y };
    const tagPoint = (el) => {
      const p = absPos(el);
      return { x: p.x - 12, y: Math.round(p.y + el.offsetHeight / 2) }; // pad sits just left of the tag
    };
    const p1 = tagPoint(u1);
    const p2 = tagPoint(u2);
    const p3 = tagPoint(u3);
    const homeSec = secs.find(s => s.id === 'home');
    const projectsTop = secs.find(s => s.id === 'projects').top;

    // Portrait lead: up from the "+" terminal, across the page at a
    // fixed Y inside Home's top padding (above all content), then a
    // 45-degree corner down into the trunk.
    const crossY = homeSec.top + 26;
    const c = 10;
    const leadIn = `M ${p0.x} ${p0.y} V ${crossY + c} L ${p0.x - c} ${crossY} H ${trunkX + c} L ${trunkX} ${crossY + c}`;

    // Trunk assembly. Every split is symmetric: the trunk dog-legs
    // right into the apex, the branch leaves east, and the trunk
    // leaves down-left back to trunkX. Nothing meets a line at 90 degrees.
    const chain = [leadIn]; // continuous pulse route (follows every left leg)
    const black = [leadIn]; // everything drawn above the dark band
    const spurs = [];       // { d, at }: `at` is the main route up to the split
    const apex  = {};       // main route up to each gap split, for the link traces
    let cursorY = crossY + c;

    // Spurs: short traces leaving the trunk at 45 degrees into the gutter,
    // ending in a via. Only where the gutter has room, and never into a
    // part on the trunk (`partY`) or past the end of the run.
    // Spurs alternate between two lane depths (where the gutter is wide
    // enough for the deeper one) so they fan out instead of repeating.
    const deepFits = trunkX + 2 * SPUR + 4 <= homeSec.contentLeft - 14;
    const spursFit = trunkX + SPUR + 4 <= homeSec.contentLeft - 14;
    let laneFlip = 0;
    const runTo = (y2, fracs = [], partY = null) => {
      const y1 = cursorY;
      let freeFrom = y1; // spurs in one run never overlap
      for (const f of spursFit ? fracs : []) {
        const ys = Math.round(y1 + (y2 - y1) * f);
        if (ys < freeFrom + 24) continue;
        const leg = deepFits && laneFlip++ % 2 ? 2 * SPUR : SPUR;
        const stop = partY !== null && partY > ys ? partY - 24 : y2;
        const len = Math.min(200, stop - 30 - ys - leg);
        if (len >= 40) {
          spurs.push({ d: `M ${trunkX} ${ys} L ${trunkX + leg} ${ys + leg} V ${ys + leg + len}`,
                       at: `${chain.join(' ')} M ${trunkX} ${y1} V ${ys}` });
          freeFrom = ys + leg + len;
        }
      }
      const d = `M ${trunkX} ${cursorY} V ${y2}`;
      chain.push(d);
      black.push(d);
      cursorY = y2;
    };
    const tapAt = (fy, branchD, key) => {
      if (key) apex[key] = `${chain.join(' ')} M ${trunkX} ${fy - FORK} L ${trunkX + FORK} ${fy}`;
      const seg = `M ${trunkX} ${fy - FORK} L ${trunkX + FORK} ${fy} L ${trunkX} ${fy + FORK}`;
      black.push(seg);
      if (branchD) black.push(branchD);
      chain.push(seg);
      cursorY = fy + FORK;
    };
    const armX0 = trunkX + FORK;
    const fkB = homeSec.bottom - 24; // Home -> Experience gap
    const fkC = projectsTop - 36;    // Experience -> Projects gap

    const partR1 = fkB - p1.y > 160 ? (p1.y + fkB) / 2 : null; // where drawBoard puts R1 / C2
    const partC2 = fkC - p2.y > 160 ? (p2.y + fkC) / 2 : null;

    runTo(p1.y - FORK);
    const routeU1 = `${chain.join(' ')} L ${armX0} ${p1.y} H ${p1.x}`;
    tapAt(p1.y, `M ${armX0} ${p1.y} H ${p1.x}`);
    runTo(fkB - FORK, [0.06, 0.3, 0.68, 0.88], partR1);
    tapAt(fkB, null, 'fkB');
    runTo(p2.y - FORK);
    const routeU2 = `${chain.join(' ')} L ${armX0} ${p2.y} H ${p2.x}`;
    tapAt(p2.y, `M ${armX0} ${p2.y} H ${p2.x}`);
    runTo(fkC - FORK, [0.04, 0.2, 0.36, 0.6, 0.76, 0.9], partC2);
    tapAt(fkC, null, 'fkC');
    runTo(projectsTop);

    // U3: the trunk ends here, so a plain 45-degree corner into the tag.
    const bend = 10;
    const trunkBelow = `M ${trunkX} ${projectsTop} V ${p3.y - bend} L ${trunkX + bend} ${p3.y} H ${p3.x}`;
    chain.push(trunkBelow);

    blackPath.setAttribute('d', black.join(' '));
    whitePath.setAttribute('d', trunkBelow);
    placePad(padU1, p1.x, p1.y);
    placePad(padU2, p2.x, p2.y);
    placePad(padU3, p3.x, p3.y);

    // Pulse routes: the full run to U3, plus two routes identical up
    // to the U1/U2 apexes where they take the branch instead — so a
    // pulse visibly splits at each junction.
    refPath.setAttribute('d', chain.join(' '));
    refU1.setAttribute('d', routeU1);
    refU2.setAttribute('d', routeU2);

    // Top trace: splits from the portrait lead (a symmetric Y at the top
    // of its rise), runs right through Home's top padding above the name,
    // then down the right margin, clear of the corner marks, into a via.
    const mark = document.querySelector('#home .board-mark--tr');
    // An <svg> has no offsetLeft; its x is unaffected by the sections' translateY.
    const markLeft = mark
      ? mark.getBoundingClientRect().left - container.getBoundingClientRect().left
      : container.clientWidth;
    const xR = Math.min(homeSec.contentRight + 22, markLeft - 16);
    if (xR - homeSec.contentRight >= 14) {
      const yEnd = homeSec.bottom - 140;
      const lead = `M ${p0.x} ${p0.y} V ${crossY + c}`;
      const top = `L ${p0.x + c} ${crossY} H ${xR - c} L ${xR} ${crossY + c}`;
      spurs.push({ d: `M ${p0.x} ${crossY + c} ${top} V ${yEnd}`, at: lead });
      if (xR + SPUR + 8 <= container.clientWidth) {
        for (const f of [0.22, 0.5, 0.78]) {
          const ys = Math.round(crossY + c + (yEnd - crossY - c) * f);
          spurs.push({ d: `M ${xR} ${ys} L ${xR + SPUR} ${ys + SPUR} V ${ys + SPUR + 110}`,
                       at: `${lead} ${top} V ${ys}` });
        }
      }
    }

    const expSec = secs.find(s => s.id === 'experience');
    return { crossY, fkB, fkC, u1y: p1.y, u2y: p2.y, spurs, apex,
             xR: xR - homeSec.contentRight >= 14 ? xR : null, expRight: expSec.contentRight };
  }

  // ---- Board furniture and links ------------------------------------

  function netLine(d, dark) {
    return svgEl('path', { d, class: `trace-net-line trace-net-line--${dark ? 'white' : 'black'}` });
  }

  /** Via: copper ring with an open center, where a trace changes layers. */
  function layerVia(x, y, r) {
    return svgEl('circle', { cx: x, cy: y, r: r || 4.2, class: 'trace-via' });
  }

  function silk(frag, text, x, y) {
    const t = svgEl('text', { x, y, class: 'pcb-silk' });
    t.textContent = text;
    frag.appendChild(t);
  }

  /** A small two-pad part sitting on the trunk, centered at `cy`. */
  function part(frag, name, cy) {
    cy = Math.round(cy);
    frag.appendChild(svgEl('rect', { x: trunkX - 6, y: cy - 14, width: 12, height: 7, rx: 1, class: 'pcb-smd' }));
    frag.appendChild(svgEl('rect', { x: trunkX - 5, y: cy - 7, width: 10, height: 14, rx: 1, class: 'pcb-part' }));
    frag.appendChild(svgEl('rect', { x: trunkX - 6, y: cy + 7, width: 12, height: 7, rx: 1, class: 'pcb-smd' }));
    silk(frag, name, trunkX + 11, cy + 3);
  }

  /**
   * The companion trace beside the trunk (one length per section,
   * each ending in vias), a part on each long trunk run, and a net
   * label on the portrait lead.
   */
  function drawBoard(frag, g) {
    const bx = trunkX - BUS;
    if (bx >= 8) {
      for (const [a, b] of [[g.crossY + 44, g.fkB - 30], [g.fkB + 30, g.fkC - 30]]) {
        if (b - a < 120) continue;
        frag.appendChild(svgEl('path', { d: `M ${bx} ${a} V ${b}`, class: 'pcb-bus' }));
        frag.appendChild(layerVia(bx, a, 3.6));
        frag.appendChild(layerVia(bx, b, 3.6));
      }
    }
    if (g.fkB - g.u1y > 160) part(frag, 'R1', (g.u1y + g.fkB) / 2);
    if (g.fkC - g.u2y > 160) part(frag, 'C2', (g.u2y + g.fkC) / 2);
    silk(frag, 'VCC', trunkX + 18, g.crossY - 6);
  }

  // Pages the off-page connectors lead to (order matches the carousel).
  const LINK_PAGES = {
    resume:  { label: 'RESUME',  url: 'resume.html' },
    argus:   { label: 'ARGUS',   url: 'projects/Project-Argus.html' },
    qxq:     { label: 'QXQ',     url: 'projects/QxQ.html' },
    homelab: { label: 'HOMELAB', url: 'projects/Home-Infrastructure.html' },
  };
  const LINK_VIA_R = 6;
  let linkRoutes = {}; // key -> { path, x, y, group }; rebuilt with the wiring

  const flagWidth = (label) => Math.round(20 + label.length * 6.1);

  /**
   * Off-page connector: a via plus a flag naming the page the trace
   * leads to. Clicking opens that page (a mouse extra; the buttons and
   * cards stay the main way in); hovering it sends a pulse. `routeD`
   * is the invisible path a hover pulse rides, from the split to the via.
   */
  function offPage(frag, key, x, y, routeD) {
    const page = LINK_PAGES[key];
    const w  = flagWidth(page.label);
    const fx = x + LINK_VIA_R + 6;
    const g  = svgEl('g', { class: 'offpage', 'data-link': key });
    g.appendChild(svgEl('circle', { cx: x, cy: y, r: LINK_VIA_R, class: 'trace-via trace-via--link' }));
    g.appendChild(svgEl('path', {
      d: `M ${fx} ${y - 7.5} H ${fx + w - 8} L ${fx + w} ${y} L ${fx + w - 8} ${y + 7.5} H ${fx} Z`,
      class: 'offpage-flag',
    }));
    const label = svgEl('text', { x: fx + 6, y: y + 3.4, class: 'offpage-label' });
    label.textContent = page.label;
    g.appendChild(label);
    g.addEventListener('click', () => { location.href = page.url; });
    g.addEventListener('mouseenter', () => sendLinkPulse(key));
    const route = svgEl('path', { d: routeD, class: 'trace-route' });
    frag.appendChild(route);
    frag.appendChild(g);
    linkRoutes[key] = { path: route, x, y, group: g };
    return route;
  }

  /** Home -> Experience gap: the RESUME link, ending right of the View Resume button. */
  function drawResumeBand(frag, y, at, g) {
    const x0 = trunkX + FORK;
    const W = container.clientWidth;
    const btn = document.querySelector('.home-cta-secondary');
    let rx = btn ? Math.round(absPos(btn).x + btn.offsetWidth + 22) : Math.round(W * 0.69);
    rx = Math.min(rx, W - 24 - LINK_VIA_R - 6 - flagWidth(LINK_PAGES.resume.label));
    frag.appendChild(netLine(`M ${x0} ${y} H ${rx - LINK_VIA_R}`, false));
    branches.push({ route: offPage(frag, 'resume', rx, y, `M ${x0} ${y} H ${rx}`), at, link: 'resume' });
    // A spur off the RESUME trace into Home's bottom padding.
    let freeX = x0;
    if (rx - x0 > 420) {
      const sx = Math.round(x0 + (rx - x0) * 0.45);
      drawSpur(frag, `M ${sx} ${y} L ${sx + SPUR} ${y + SPUR} H ${sx + SPUR + 200}`, `${at} H ${sx}`);
      freeX = sx + SPUR + 200;
    }
    // Experience right margin: leaves the RESUME trace, runs under its
    // flag into the right margin, then down beside the timeline into a
    // via, with spurs toward the page edge.
    const xR = g.xR !== null ? Math.max(g.xR, g.expRight + 22) : null;
    const yEnd = g.fkC - 90;
    const sx = Math.max(freeX + 30, rx - 260);
    if (xR !== null && sx < rx - 30 && yEnd - y > 400) {
      const L2 = 2 * SPUR;
      const head = `M ${sx} ${y} L ${sx + SPUR} ${y + SPUR} H ${xR - SPUR} L ${xR} ${y + L2}`;
      const atR = `${at} H ${sx}`;
      drawSpur(frag, `${head} V ${yEnd}`, atR);
      if (xR + SPUR + 8 <= W) {
        const span = yEnd - y - L2;
        for (const f of [0.15, 0.38, 0.62, 0.85]) {
          const ys = Math.round(y + L2 + span * f);
          drawSpur(frag, `M ${xR} ${ys} L ${xR + SPUR} ${ys + SPUR} V ${ys + SPUR + 120}`,
                   `${atR} L ${sx + SPUR} ${y + SPUR} H ${xR - SPUR} L ${xR} ${y + L2} V ${ys}`);
        }
      }
    }
  }

  /**
   * Experience -> Projects gap: one trace per project page (ARGUS,
   * QXQ, HOMELAB in carousel order). The bus feeds QXQ; the other two
   * depart it at 45 degrees into lanes above and below.
   */
  function drawProjectsBand(frag, y, at) {
    const x0 = trunkX + FORK;
    const W = container.clientWidth;
    const L = 16; // lane offset of the up/down legs
    const upX   = Math.max(x0 + 24, Math.round(W * 0.139));
    const downX = Math.max(upX + 60, Math.round(W * 0.229));
    const ax = Math.round(W * 0.333), qx = Math.round(W * 0.528), hx = Math.round(W * 0.722);
    frag.appendChild(netLine(`M ${x0} ${y} H ${qx - LINK_VIA_R}`, false));
    frag.appendChild(netLine(`M ${upX} ${y} L ${upX + L} ${y - L} H ${ax - LINK_VIA_R}`, false));
    frag.appendChild(netLine(`M ${downX} ${y} L ${downX + L} ${y + L} H ${hx - LINK_VIA_R}`, false));
    branches.push(
      { route: offPage(frag, 'argus',   ax, y - L, `M ${x0} ${y} H ${upX} L ${upX + L} ${y - L} H ${ax}`), at, link: 'argus' },
      { route: offPage(frag, 'qxq',     qx, y,     `M ${x0} ${y} H ${qx}`), at, link: 'qxq' },
      { route: offPage(frag, 'homelab', hx, y + L, `M ${x0} ${y} H ${downX} L ${downX + L} ${y + L} H ${hx}`), at, link: 'homelab' },
    );
  }

  /**
   * The portrait is drawn as a voltage source, so its "−" terminal
   * gets a return path: a short lead into a three-bar ground symbol.
   */
  function buildGround(frag) {
    const minus = document.querySelector('.battery-terminal--minus');
    if (!minus) return;
    const p   = absPos(minus);
    const cx  = Math.round(p.x + minus.offsetWidth / 2);
    const top = p.y + minus.offsetHeight + 2;
    frag.appendChild(netLine(`M ${cx} ${top} V ${top + 12}`, false));
    frag.appendChild(netLine(`M ${cx - 9} ${top + 12} H ${cx + 9}`, false));
    frag.appendChild(netLine(`M ${cx - 5.5} ${top + 16} H ${cx + 5.5}`, false));
    frag.appendChild(netLine(`M ${cx - 2} ${top + 20} H ${cx + 2}`, false));
  }

  /** A spur: drawn trace plus a via on its end (placed once measured in
   *  buildNetwork). The drawn path doubles as its current's route. */
  function drawSpur(frag, d, at) {
    const line = netLine(d, false);
    const via = layerVia(0, 0, 3.6);
    frag.appendChild(line);
    frag.appendChild(via);
    branches.push({ route: line, at, via });
  }

  function buildNetwork(g) {
    netGroup.replaceChildren();
    linkRoutes = {};
    branches = [];
    const frag = document.createDocumentFragment();
    drawBoard(frag, g);
    for (const sp of g.spurs) drawSpur(frag, sp.d, sp.at);
    drawResumeBand(frag, g.fkB, g.apex.fkB, g);
    drawProjectsBand(frag, g.fkC, g.apex.fkC);
    buildGround(frag);
    netGroup.appendChild(frag);
    // Now in the document: measure each branch, and put spur vias on their ends.
    for (const b of branches) {
      b.offset = lenOf(b.at);
      if (b.via) {
        const e = b.route.getPointAtLength(b.route.getTotalLength());
        b.via.setAttribute('cx', e.x);
        b.via.setAttribute('cy', e.y);
      }
    }
  }

  // ---- Current ----------------------------------------------------
  //
  // Each pulse leaves the portrait as three currents: one rides the
  // full route to U3, the other two ride routes identical up to the
  // U1/U2 apexes, so the pulse visibly splits at each junction. When
  // a current reaches its tag, the pad flashes and the U-header text
  // lights up. Clicking the portrait adds a pulse.

  const PULSE_SPEED  = 340; // px per second
  const PULSE_REST   = 2.2; // idle seconds between automatic pulses
  const MAX_PULSES   = 6;   // clicks are additive; uncapped spamming lagged the page
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pulseRoutes  = null;
  const livePulses = [];
  let nextAutoAt   = 0;

  function initPulseRoutes(changed) {
    if (changed) {
      // In-flight pulses carry copies of the old routes: drop them and
      // send a fresh one now rather than waiting out a full cycle.
      livePulses.splice(0).forEach(p => p.currents.concat(p.side).forEach(c => c && c.remove()));
      nextAutoAt = 0;
    }
    pulseRoutes = [
      { path: refPath, pad: padU3, span: document.querySelector('#projects .section-tag span') },
      { path: refU1,   pad: padU1, span: document.querySelector('#home .home-skills-strip-label span') },
      { path: refU2,   pad: padU2, span: document.querySelector('#experience .section-tag span') },
    ];
  }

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
    if (!pulseRoutes || livePulses.length >= MAX_PULSES || !refPath.getTotalLength()) return;
    livePulses.push({
      t0,
      currents: pulseRoutes.map(r => TraceCurrent.create(pulseLayer, r.path, 'main')),
      arrived: pulseRoutes.map(() => false),
      side: branches.map(() => null),  // branch currents, created as the pulse passes
      sideDone: branches.map(() => false),
    });
  }

  function pulseTick(now) {
    // The supply keeps its rhythm even where the traces are hidden
    // (narrow screens), so the charge ring still fills and fires.
    if (now >= nextAutoAt) {
      const len = refPath.getTotalLength();
      nextAutoAt = now + ((len ? len / PULSE_SPEED : 4) + PULSE_REST) * 1000;
      spawnPulse(now);
    }
    drawCharge(now);
    if (pulseRoutes) {
      for (let i = livePulses.length - 1; i >= 0; i--) {
        const p = livePulses[i];
        const dist = ((now - p.t0) / 1000) * PULSE_SPEED;
        let visible = false;
        p.currents.forEach((c, j) => {
          if (c.at(dist)) visible = true;
          if (!p.arrived[j] && dist >= c.len) {
            p.arrived[j] = true;
            restartAnim(pulseRoutes[j].pad, 'is-hit');
            igniteTag(pulseRoutes[j].span);
          }
        });
        // Side currents peel off as the pulse passes each split and
        // disappear into the via at the end of their trace.
        branches.forEach((b, j) => {
          if (p.sideDone[j]) return;
          visible = true;
          const bd = dist - b.offset;
          if (bd < 0) return;
          let c = p.side[j];
          if (!c) c = p.side[j] = TraceCurrent.create(pulseLayer, b.route, 'branch');
          if (!c.hit && bd >= c.len) {
            c.hit = true;
            if (b.link) dropThrough(linkRoutes[b.link]);
            else restartAnim(b.via, 'is-hit');
          }
          if (!c.at(bd)) { c.remove(); p.sideDone[j] = true; }
        });
        if (!visible) {
          p.currents.forEach(c => c.remove());
          livePulses.splice(i, 1);
        }
      }
    }

    for (let i = linkPulses.length - 1; i >= 0; i--) {
      const lp = linkPulses[i];
      const dist = ((performance.now() - lp.t0) / 1000) * LINK_SPEED;
      if (!lp.hit && dist >= lp.c.len) {
        lp.hit = true;
        if (lp.r.path.isConnected) dropThrough(lp.r);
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
  // the off-page flag itself) sends one quick pulse from the trunk's
  // split along that page's trace; it drops through the via with a
  // flash and a ripple, as if the signal continued on the next page.

  const LINK_SPEED = 620; // px per second — snappier than the trunk pulses
  const linkPulses = [];
  const lastLinkPulse = {};

  function sendLinkPulse(key) {
    if (reduceMotion) return;
    const r = linkRoutes[key];
    if (!r || !r.path.isConnected) return;
    const now = performance.now();
    if (now - (lastLinkPulse[key] || 0) < 700) return; // one per hover
    lastLinkPulse[key] = now;
    linkPulses.push({ r, t0: now, c: TraceCurrent.create(pulseLayer, r.path), hit: false });
  }

  function dropThrough(r) {
    restartAnim(r.group.querySelector('.trace-via--link'), 'is-hit');
    for (const delay of [0, 160]) {
      const ring = svgEl('circle', { cx: r.x, cy: r.y, r: LINK_VIA_R, class: 'trace-ripple' });
      ring.style.animationDelay = delay + 'ms';
      ring.addEventListener('animationend', () => ring.remove(), { once: true });
      pulseLayer.appendChild(ring);
    }
  }

  // ---- Rebuild wiring ----------------------------------------------

  function rebuildAll() {
    if (window.innerWidth < 1300) { // matches CSS hide breakpoint
      netGroup.replaceChildren();
      linkRoutes = {};
      return;
    }
    const secs = measureSections();
    if (!secs) return;
    trunkX = Math.max(20, Math.round(Math.min(...secs.map(s => s.contentLeft)) / 2));
    const before = refPath.getAttribute('d');
    const geo = updateSectionTrace(secs);
    if (geo) {
      buildNetwork(geo);
      initPulseRoutes(refPath.getAttribute('d') !== before);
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
  // more pulse down the wire, additive with whatever is already in flight.
  const portraitFrame = document.querySelector('.profile-pic-frame');
  if (portraitFrame && !reduceMotion) {
    portraitFrame.classList.add('pulse-clickable');
    portraitFrame.title = 'Send a pulse through the circuit';
    portraitFrame.addEventListener('click', () => spawnPulse(performance.now()));
  }

  // Real links to other pages send a pulse to their off-page via.
  document.querySelectorAll('a[href="resume.html"]').forEach((a) => {
    a.addEventListener('mouseenter', () => sendLinkPulse('resume'));
  });
  const CARD_LINKS = ['argus', 'qxq', 'homelab']; // carousel order
  document.querySelectorAll('.wheel-card').forEach((card) => {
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
