/**
 * Hybrid: a hybrid solar system. Three panels on posts, an inverter, a
 * battery and the house it feeds, linked by a dashed cable on the ground.
 * At rest it is night: the panels lie near flat and the battery, half
 * charged, carries the house, so its edge is the bright one. The pointer is
 * the sun: the panels turn to face it on springs, the bright moves to them,
 * and the battery's four charge dots fill from the bottom, one after another.
 * The slider is how far the panels can tilt, in degrees.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rings, prism, rrect, run, seg,
  solid, put, spring, stepS, tween, tset, tval, tdone, disposer, mk, place, pointer, register,
} = HL;

const PW = 34, PH = 22, PY = [0, 27, 54], PC = PW / 2, PZ = 16, TK = 1.4, REST = [-5, -8, -11];
const INV = [54, 26, 68, 40, 0, 32], BAT = [82, 22, 102, 46, 0, 30];
const HX0 = 122, HY0 = 10, HX1 = 166, HY1 = 58, WALL = 24, RIDGE = 42, EAVE = 2.5;
const CABLE = [[PW / 2, 80], [40, 82], [61, 82], [61, 40], [92, 52], [92, 46], [140, 66], [140, 58]];
const DOTZ = [7, 13, 19, 25], LIT_AT_REST = 2, STEP = 55;

/** A rounded box standing on the ground: its silhouette and one crease. */
function box(parent, P, front, [x0, y0, x1, y1, z0, z1], r, b) {
  const [ring, inner] = rings(x0, y0, x1, y1, r, b);
  const s = solid(parent);
  put(s, prism(P, front, ring, inner, z0, z1));
  return s;
}

/** A rounded rectangle set on the face y = Y of a solid, spanning x u0..u1 and height v0..v1. */
const onY = (P, Y, u0, v0, u1, v1, r) => poly(rrect(u0, v0, u1, v1, r, 4).map((q) => P(q.u, Y, q.v)));

/** Panel i tilted a degrees about its long axis: post, back edge, face, and the cell lines on the face. */
function panel(P, i, a) {
  const y0 = PY[i], c = Math.cos(rad(a)), s = Math.sin(rad(a));
  const w = (u, v) => P(PC + u * c, y0 + v, PZ + u * s);
  const wb = (u, v) => P(PC + u * c + TK * s, y0 + v, PZ + u * s - TK * c);
  const shape = fillet([[-PW / 2, 0], [PW / 2, 0], [PW / 2, PH], [-PW / 2, PH]], [1.6, 1.6, 1.6, 1.6]);
  return {
    post: seg(P(PC, y0 + PH / 2, 0), P(PC, y0 + PH / 2, PZ - TK)),
    back: poly(shape.map(([u, v]) => wb(u, v))),
    face: poly(shape.map(([u, v]) => w(u, v))),
    cells: [-PW / 6, PW / 6].map((u) => seg(w(u, 1.2), w(u, PH - 1.2))).join("") + seg(w(-PW / 2 + 1.2, PH / 2), w(PW / 2 - 1.2, PH / 2)),
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let reach = value;

  const C = Cam(45, 0.5, 1.66);
  const lift = Math.sin(rad(48)) * PW / 2;
  fit(C, [[0, 0, PZ + lift], [PW, PY[2] + PH, 0], [HX1 + EAVE, HY1 + EAVE, 0], [HX1, HY0, RIDGE], [HX0, HY1, 0], [PC, 0, PZ + lift]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);

  // the cable: a dashed guide on the ground, painted before every plate it runs under
  mk("path", { d: open(CABLE.map(([x, y]) => P(x, y, 0))), class: "nf dash" }, g);

  // the panels, back to front
  const panels = PY.map((_, i) => {
    const grp = mk("g", {}, g);
    const el = {
      post: mk("path", { class: "nf" }, grp), back: mk("path", { class: "lo" }, grp),
      face: mk("path", { class: "sil" }, grp), cells: mk("path", { class: "nf lo" }, grp),
    };
    return { el, sp: spring(REST[i]), drawn: null };
  });

  // the inverter: a box with its screen and one status dot on the near face
  box(g, P, front, INV, 3, 1.2);
  mk("path", { d: onY(P, INV[3], 57, 15, 65, 25, 1.4), class: "nf lo" }, g);
  place(mk("circle", { r: 1.2, class: "dot m" }, g), P(61, INV[3], 9));

  // the battery: a box with a column of four charge dots on its near face
  const bat = box(g, P, front, BAT, 3, 1.2);
  mk("path", { d: onY(P, BAT[3], 89, 3.5, 95, 28.5, 2.2), class: "nf lo" }, g);
  const dots = DOTZ.map((z, k) => {
    const el = mk("circle", { r: 1.5, class: "dot " + (k < LIT_AT_REST ? "m" : "off") }, g);
    place(el, P(92, BAT[3], z));
    return { el, tw: tween(k < LIT_AT_REST ? 1 : 0), lit: k < LIT_AT_REST };
  });

  // the house: walls, a roof that tapers to its ridge, a window and a door on the near face
  box(g, P, front, [HX0, HY0, HX1, HY1, 0, WALL], 3, 1.2);
  const foot = rrect(HX0 - EAVE, HY0 - EAVE, HX1 + EAVE, HY1 + EAVE, 2, 4);
  const top = rrect(142, HY0 - EAVE, 146, HY1 + EAVE, 1, 4), inner = rrect(142.6, HY0 - EAVE + 0.6, 145.4, HY1 + EAVE - 0.6, 0.5, 4);
  put(solid(g), { sil: poly(hull(ringAt(P, foot, WALL).concat(ringAt(P, top, RIDGE)))), crease: open(ringAt(P, run(inner, front), RIDGE)) });
  mk("path", { d: onY(P, HY1, 128, 9, 140, 18, 1.5), class: "nf" }, g);
  mk("path", { d: onY(P, HY1, 148, 0, 156, 15, 1.2), class: "nf lo" }, g);

  const B = register(stage, (dt, now) => {
    let moving = false;
    panels.forEach((p, i) => {
      if (stepS(p.sp, dt)) moving = true;
      const a = Math.round(p.sp.x * 100) / 100;
      if (a === p.drawn) return;
      p.drawn = a;
      const q = panel(P, i, a);
      for (const k of ["post", "back", "face", "cells"]) p.el[k].setAttribute("d", q[k]);
    });
    dots.forEach((d) => {
      const lit = tval(d.tw, now) >= 0.5;
      if (lit !== d.lit) { d.lit = lit; d.el.setAttribute("class", "dot " + (lit ? "m" : "off")); }
      if (!tdone(d.tw, now)) moving = true;
    });
    return moving;
  });
  bag.add(B.unregister);

  // the sun's side, read against the panels' fixed rest centre, never their pose on screen
  const cx = P(PC, PY[1] + PH / 2, PZ)[0];
  let sun = false;
  function charge(on) {
    if (on === sun) return;
    sun = on;
    const now = performance.now();
    dots.forEach((d, k) => {
      const to = on ? 1 : k < LIT_AT_REST ? 1 : 0;
      tset(d.tw, to, now, (on ? k : DOTZ.length - 1 - k) * STEP);
    });
    bat.sil.classList.toggle("hi", !on);
    panels.forEach((p) => p.el.face.classList.toggle("hi", on));
  }
  bat.sil.classList.add("hi");

  function aim([sx]) {
    const t = clamp((sx - cx) / 150, -1, 1);
    const deg = -t * reach;
    panels.forEach((p) => { p.sp.t = deg; });
    charge(true);
    read.textContent = "sun " + Math.round(Math.abs(deg)) + "°";
    B.wake();
  }
  function rest() {
    panels.forEach((p, i) => { p.sp.t = REST[i]; });
    charge(false);
    read.textContent = "rest";
    B.wake();
  }

  bag.add(pointer(stage, { move: aim, leave: rest }));
  bag.add(() => svg.replaceChildren());
  B.wake();

  return {
    set: (v) => { reach = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "hybrid",
  means: "A hybrid solar system: the panels turn to the sun, the battery charges, and at night the battery carries the house.",
  rules: [1, 2, 4, 5, 8],
  range: [16, 32, 48],
  tour: [[110, 150], [230, 120], [320, 160], null],
  mount,
});
