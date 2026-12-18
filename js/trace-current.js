// =============================================================
// TRACE CURRENT — shared by the home page, sub-pages and boot screen
// Current moving along a trace: a crisp bright head with a short
// copper tail that fades out behind it, so the trace itself seems to
// light up as the pulse passes. SVG can't fade a stroke along its
// length, so the tail is a few dash segments over a copy of the
// route, each a little dimmer than the one ahead of it.
//
//   const c = TraceCurrent.create(layer, routePath);
//   c.at(dist)   // head `dist` px along the route; past the end the
//                // tail drains into it. Returns false once nothing shows.
//   c.remove()
// =============================================================
window.TraceCurrent = (function () {
  var NS   = 'http://www.w3.org/2000/svg';
  var SEG  = 34;                          // px per tail segment
  var FADE = [1, 0.62, 0.38, 0.2, 0.08];  // segment opacities, head first

  function create(layer, route) {
    var d   = route.getAttribute('d');
    var len = route.getTotalLength();
    var tail = FADE.map(function (o) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', 'trace-lit');
      p.style.opacity = 0;
      layer.appendChild(p);
      return { p: p, o: o };
    });
    var head = document.createElementNS(NS, 'circle');
    head.setAttribute('r', 3.4);
    head.setAttribute('class', 'trace-head');
    head.style.opacity = 0;
    layer.appendChild(head);

    return {
      len: len,
      at: function (dist) {
        for (var k = 0; k < tail.length; k++) {
          var t = tail[k];
          var end = Math.min(dist - k * SEG, len);
          var start = Math.max(dist - (k + 1) * SEG, 0);
          if (end <= start) { t.p.style.opacity = 0; continue; }
          // One dash from `start` to `end`, then a gap longer than the route.
          t.p.setAttribute('stroke-dasharray', (end - start) + ' ' + (len * 2 + 1));
          t.p.setAttribute('stroke-dashoffset', -start);
          t.p.style.opacity = t.o;
        }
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
        tail.forEach(function (t) { t.p.remove(); });
        head.remove();
      },
    };
  }

  return { create: create };
})();
