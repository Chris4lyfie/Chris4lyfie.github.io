// =============================================================
// TRACE CURRENT — shared by the home page, sub-pages and boot screen
// Current moving along a trace: a crisp bright head with a short
// copper tail that fades out behind it, so the trace itself seems to
// light up as the pulse passes. SVG can't fade a stroke along its
// length, so the tail is a few dash segments over a copy of the
// route, each a little dimmer than the one ahead of it.
//
//   const c = TraceCurrent.create(layer, routePath, kind);
//     kind 'main'   — the pulse into the sections: wider soft halo
//                     around the head, brighter glow
//     kind 'branch' — side currents: thinner and fainter, no glow
//     (omitted)     — the standard current
//   c.at(dist)   // head `dist` px along the route; past the end the
//                // tail drains into it. Returns false once nothing shows.
//   c.remove()
// =============================================================
window.TraceCurrent = (function () {
  var NS   = 'http://www.w3.org/2000/svg';
  var SEG  = 34;                          // px per tail segment
  var FADE = [1, 0.62, 0.38, 0.2, 0.08];  // segment opacities, head first

  function mk(layer, tag, cls, d) {
    var n = document.createElementNS(NS, tag);
    n.setAttribute('class', cls);
    if (d) n.setAttribute('d', d);
    n.style.opacity = 0;
    layer.appendChild(n);
    return n;
  }

  // Show the stretch [start, end] of the route on `p` (one dash, then a
  // gap longer than the route), or hide it when empty.
  function span(p, start, end, len, opacity) {
    if (end <= start) { p.style.opacity = 0; return; }
    p.setAttribute('stroke-dasharray', (end - start) + ' ' + (len * 2 + 1));
    p.setAttribute('stroke-dashoffset', -start);
    p.style.opacity = opacity;
  }

  function create(layer, route, kind) {
    var d   = route.getAttribute('d');
    var len = route.getTotalLength();
    var mod = kind ? ' trace-lit--' + kind : '';
    // The halo goes in first so the tail and head draw over it.
    var halo = kind === 'main' ? mk(layer, 'path', 'trace-halo', d) : null;
    var tail = FADE.map(function (o) { return { p: mk(layer, 'path', 'trace-lit' + mod, d), o: o }; });
    var head = mk(layer, 'circle', 'trace-head' + (kind ? ' trace-head--' + kind : ''));
    head.setAttribute('r', kind === 'main' ? 4.2 : kind === 'branch' ? 2.6 : 3.4);

    return {
      len: len,
      at: function (dist) {
        for (var k = 0; k < tail.length; k++) {
          span(tail[k].p, Math.max(dist - (k + 1) * SEG, 0), Math.min(dist - k * SEG, len), len, tail[k].o);
        }
        if (halo) span(halo, Math.max(dist - 2 * SEG, 0), Math.min(dist, len), len, 1);
        if (dist >= 0 && dist <= len) {
          var pt = route.getPointAtLength(dist);
          head.setAttribute('cx', pt.x);
          head.setAttribute('cy', pt.y);
          head.style.opacity = 1;
        } else {
          head.style.opacity = 0;
        }
        return dist < len + SEG * tail.length;
      },
      remove: function () {
        if (halo) halo.remove();
        tail.forEach(function (t) { t.p.remove(); });
        head.remove();
      },
    };
  }

  return { create: create };
})();
