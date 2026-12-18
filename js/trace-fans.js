// =============================================================
// TRACE FANS — shared by the home page (js/main.js) and the
// sub-pages (js/subpage-circuit.js)
// Geometry for the board's branching copper: small bundles of
// parallel traces (lanes) that turn into fans where they reach open
// space. A fan is grown on a 45-degree lattice: traces spread apart,
// split off one another, and stop at staggered lengths. Nothing a fan
// grows may cross content, another fan, or a connector flag; that is
// what the Board keeps track of.
//
//   const b = new TraceFans.Board(width, height);
//   b.box(x0, y0, x1, y1)        // keep out (content, marks, flags)
//   b.circle(cx, cy, r)          // keep out (the portrait's ring)
//   b.addSegs(points, owner)     // a drawn trace other fans avoid
//   const lines = b.grow(spec)   // see grow() below
//   TraceFans.routeOf(line)      // full path from the source to its end
// =============================================================
window.TraceFans = (function () {
  var G       = 9;              // lane pitch and lattice step
  var C0      = 6;              // chamfer of the innermost lane at a corner
  var K       = 2 - Math.SQRT2; // extra chamfer per lane outward: nested corners stay parallel
  var J       = Math.SQRT2 - 1; // jog start shift per lane outward, same reason
  var CLEAR   = 7;              // closest a fan may come to another fan's trace
  var DENSITY = 0.35;           // how often traces split off, and how many a fan holds at once

  /** Chamfer for the lane `rank` places in from the inside of a turn. */
  function ch(rank) { return C0 + K * rank * G; }

  function unit(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; }

  /** corners: [x, y, chamfer]; a chamfer cuts the corner with a 45-degree segment. */
  function chamfer(cs) {
    var out = [[cs[0][0], cs[0][1]]];
    for (var i = 1; i < cs.length - 1; i++) {
      var p = cs[i], c = p[2] || 0;
      if (!c) { out.push([p[0], p[1]]); continue; }
      var u = unit(cs[i - 1], p), v = unit(p, cs[i + 1]);
      out.push([p[0] - u[0] * c, p[1] - u[1] * c], [p[0] + v[0] * c, p[1] + v[1] * c]);
    }
    var z = cs[cs.length - 1];
    out.push([z[0], z[1]]);
    return out;
  }

  /** Drop repeated points and points in the middle of a straight run. */
  function simplify(pts) {
    var out = [];
    pts.forEach(function (p) {
      var n = out.length;
      if (n && Math.abs(out[n - 1][0] - p[0]) < 0.01 && Math.abs(out[n - 1][1] - p[1]) < 0.01) return;
      if (n > 1) {
        var a = out[n - 2], b = out[n - 1];
        if (Math.abs((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0])) < 0.01) { out[n - 1] = p; return; }
      }
      out.push(p);
    });
    return out;
  }

  function lane(corners) { return simplify(chamfer(corners)); }

  function dOf(pts) {
    return 'M ' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L ');
  }

  /** Seeded random numbers, so a layout is the same on every visit. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function distSeg(x, y, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }

  function Board(W, H) {
    this.W = W; this.H = H;
    this.boxes = []; this.circles = []; this.segs = [];
  }
  Board.prototype.box = function (x0, y0, x1, y1) { this.boxes.push({ x0: x0, y0: y0, x1: x1, y1: y1 }); };
  Board.prototype.circle = function (cx, cy, r) { this.circles.push([cx, cy, r]); };
  Board.prototype.addSegs = function (pts, own) {
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      this.segs.push({ a: a, b: b, own: own,
                       x0: Math.min(a[0], b[0]) - CLEAR, x1: Math.max(a[0], b[0]) + CLEAR,
                       y0: Math.min(a[1], b[1]) - CLEAR, y1: Math.max(a[1], b[1]) + CLEAR });
    }
  };
  /** Is (x, y) off-limits? Traces owned by a key in `skip` don't count. */
  Board.prototype.hit = function (x, y, skip) {
    if (x < 18 || x > this.W - 18 || y < 6 || y > this.H - 6) return true;
    var i;
    for (i = 0; i < this.circles.length; i++) {
      var c = this.circles[i];
      if (Math.hypot(x - c[0], y - c[1]) < c[2]) return true;
    }
    for (i = 0; i < this.boxes.length; i++) {
      var b = this.boxes[i];
      if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true;
    }
    for (i = 0; i < this.segs.length; i++) {
      var s = this.segs[i];
      if (skip[s.own] || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue;
      if (distSeg(x, y, s.a, s.b) < CLEAR) return true;
    }
    return false;
  };

  /**
   * Grow a fan. The lattice has u steps along the flow and v rows
   * across it; each step a trace runs straight or moves one row (a
   * 45-degree diagonal). Traces on side +1 only ever move to higher v,
   * side -1 to lower v, side 0 never moves, so no two can cross; a trace
   * checks the room to its outward neighbour before it jogs or splits.
   *
   * spec: { id, ignore: [owners], seed,
   *   O: [x, y] origin, fl: [dx, dy] flow, cr: [dx, dy] across (unit vectors),
   *   U: steps, vmin, vmax: rows allowed, freeEnd: last step for unpinned traces,
   *   jog, split: chance per step, kMax: longest jog, life: [min, max] steps of a branch,
   *   cap: most traces at once,
   *   lanes: [{ v, side, pin, endAt, jogs: [{ at, k }], pre: points leading in,
   *             tail: corners after the end, lead, link, feeds, key, end }],
   *   splits: [{ key, at, side, k, endAt, link }]   // forced splits (connectors) }
   * Pinned traces never jog or stop early and ignore obstacles (leads,
   * connector traces); `jogs` steer a lane to a place it must reach.
   * Returns the traces: { page: points, parent, end: 'dot'|'ring', ... }.
   */
  Board.prototype.grow = function (f) {
    var board = this, rand = rng(f.seed), lines = [], act = [], ghosts = [], next = [], born = [];
    var skip = {}; skip[f.id] = 1; (f.ignore || []).forEach(function (k) { skip[k] = 1; });
    var freeEnd = f.freeEnd != null ? f.freeEnd : f.U;
    var splitP = f.split * DENSITY, cap = Math.max(f.lanes.length + 1, Math.round(f.cap * DENSITY));
    function P(u, v) { return [f.O[0] + G * (u * f.fl[0] + v * f.cr[0]), f.O[1] + G * (u * f.fl[1] + v * f.cr[1])]; }
    function ok(u, v) {
      if (v < f.vmin || v > f.vmax || u > f.U) return false;
      var p = P(u, v);
      return !board.hit(p[0], p[1], skip);
    }
    function clearPath(u, v, s, k) {
      for (var t = 1; t <= k; t++) if (!ok(u + t, v + s * t)) return false;
      for (t = 1; t <= 5; t++) if (!ok(u + k + t, v + s * k)) return false;
      return true;
    }
    function room(v, s) {
      var r = Infinity;
      for (var i = 0; i < next.length; i++) { var d = s * (next[i] - v); if (d > 0 && d < r) r = d; }
      return r;
    }
    function life(lo, hi) { return lo + Math.floor(rand() * (hi - lo)); }
    // Traces cut off by the fan's limit still stop at staggered points.
    function endBy(u) { return Math.min(freeEnd - Math.floor(rand() * 12), u); }
    function add(o, u) {
      var ln = { v: o.v, side: o.side || 0, m: 0, jog: 0, pts: [[u, o.v]], endAt: o.endAt, pin: !!o.pin, cool: 3,
                 look: 2 + Math.floor(rand() * 4), parent: o.parent || null, key: o.key, link: o.link,
                 tail: o.tail, lead: o.lead, feeds: o.feeds, pre: o.pre, end: o.end, jogs: o.jogs || [] };
      ln.jogs.forEach(function (j) { ln.cool = Math.max(ln.cool, j.at + j.k + 2); });
      if (!ln.end && !ln.link && !ln.lead && !ln.feeds) ln.end = rand() < 0.5 ? 'dot' : 'ring';
      lines.push(ln);
      return ln;
    }
    function spawn(p, s, k, u, endAt, fs) {
      var c = add({ v: p.v, side: s, parent: p, endAt: endAt, pin: !!fs, link: fs && fs.link }, u);
      c.m = s; c.jog = k - 1; c.cool = k + 3; c.v += s;
      next.push(c.v); born.push(c); p.cool = 4;
    }
    function rank(ln) { return ln.side > 0 ? ln.v : ln.side < 0 ? -ln.v : -1e9; }

    f.lanes.forEach(function (L) {
      var endAt = L.endAt != null ? L.endAt : L.pin ? f.U : endBy(life(Math.round(f.U * 0.55), f.U + 1));
      act.push(add({ v: L.v, side: L.side, endAt: endAt, pin: L.pin, key: L.key, tail: L.tail, lead: L.lead,
                     feeds: L.feeds, pre: L.pre, end: L.end, link: L.link, jogs: L.jogs }, 0));
    });

    var u = 0;
    for (; u < f.U && act.length; u++) {
      ghosts = ghosts.filter(function (gh) { return gh.until > u; });
      act = act.filter(function (ln) {
        var stop = false;
        if (!ln.jog) {
          if (u >= ln.endAt) stop = true;
          else if (!ln.pin) for (var t = 1; t <= ln.look; t++) if (!ok(u + t, ln.v)) { stop = true; break; }
        }
        if (stop) { ln.pts.push([u, ln.v]); ghosts.push({ v: ln.v, until: u + 3 }); }
        return !stop;
      });
      next = ghosts.map(function (gh) { return gh.v; });
      born = [];
      act.slice().sort(function (a, b) { return rank(b) - rank(a); }).forEach(function (ln) {
        var mv = 0, fs = null, fj = null, s, k, e;
        (f.splits || []).forEach(function (sp) { if (sp.key === ln.key && sp.at === u) fs = sp; });
        ln.jogs.forEach(function (j) { if (j.at === u) fj = j; });
        if (ln.jog) { mv = ln.side; ln.jog--; }
        else if (fj) { mv = ln.side; ln.jog = fj.k - 1; ln.cool--; }
        else if (fs) spawn(ln, fs.side, fs.k, u, fs.endAt, fs);
        else if (ln.cool) ln.cool--;
        else if (act.length + born.length < cap && rand() < splitP) {
          s = ln.side || (rand() < 0.5 ? -1 : 1);
          k = Math.min(1 + Math.floor(rand() * 3), room(ln.v, s) - 2);
          e = endBy(u + life(f.life[0], f.life[1]));
          if (k >= 1 && e >= u + k + 6 && clearPath(u, ln.v, s, k)) spawn(ln, s, k, u, e, null);
        } else if (!ln.pin && ln.side && rand() < f.jog) {
          k = Math.min(2 + Math.floor(rand() * (f.kMax - 1)), room(ln.v, ln.side) - 1);
          if (k >= 2 && ln.endAt - u > k + 4 && clearPath(u, ln.v, ln.side, k)) { mv = ln.side; ln.jog = k - 1; ln.cool = 4; }
        }
        if (mv !== ln.m) {
          var last = ln.pts[ln.pts.length - 1];
          if (last[0] !== u || last[1] !== ln.v) ln.pts.push([u, ln.v]);
          ln.m = mv;
        }
        ln.v += mv;
        next.push(ln.v);
      });
      act = act.concat(born);
    }
    act.forEach(function (ln) { ln.pts.push([u, ln.v]); });

    lines.forEach(function (ln) {
      var pg = simplify(ln.pts.map(function (p) { return P(p[0], p[1]); }));
      if (ln.tail && pg.length) pg = simplify(pg.slice(0, -1).concat(chamfer([pg[pg.length - 1]].concat(ln.tail))));
      ln.page = pg;
    });
    lines = lines.filter(function (ln) { return ln.page.length > 1; });
    lines.forEach(function (ln) { board.addSegs(ln.page, f.id); });
    return lines;
  };

  function cut(r, p) {
    for (var i = 1; i < r.length; i++) if (distSeg(p[0], p[1], r[i - 1], r[i]) < 0.6) return r.slice(0, i).concat([p]);
    return r.concat([p]);
  }
  /** Full path from the fan's source to the end of this trace (its parents' paths up to each split). */
  function routeOf(ln) {
    if (ln.route) return ln.route;
    var base = ln.parent ? cut(routeOf(ln.parent), ln.page[0]) : (ln.pre || [ln.page[0]]);
    return (ln.route = base.concat(ln.page.slice(1)));
  }

  return { G: G, C0: C0, J: J, ch: ch, chamfer: chamfer, simplify: simplify, lane: lane, dOf: dOf,
           rng: rng, Board: Board, routeOf: routeOf };
})();
