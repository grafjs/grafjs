// A layout is a function (graf) => void that assigns x/y to every node.
const GAP = 60;

function layered(d) {
  const ns = d.nodes;
  const rank = new Map(ns.map((n) => [n.id, 0]));
  for (let i = 0; i < ns.length; i++) {
    let changed = false;
    for (const e of d.edges) {
      if (e.from === e.to) continue;
      const r = rank.get(e.from) + 1;
      if (rank.get(e.to) < r && r < ns.length) { rank.set(e.to, r); changed = true; }
    }
    if (!changed) break;
  }
  const lr = d.direction === 'LR';
  const layers = [];
  ns.forEach((n) => (layers[rank.get(n.id)] ||= []).push(n));
  const main = (n) => (lr ? n.w : n.h);
  const cross = (n) => (lr ? n.h : n.w);
  const widths = Array.from(layers, (l) => (l || []).reduce((s, n) => s + cross(n) + GAP, -GAP));
  const maxW = Math.max(0, ...widths);
  let m = 0;
  layers.forEach((layer, i) => {
    if (!layer) return;
    let c = (maxW - widths[i]) / 2;
    for (const n of layer) {
      if (lr) { n.x = m; n.y = c; } else { n.x = c; n.y = m; }
      c += cross(n) + GAP;
    }
    m += Math.max(...layer.map(main)) + GAP + 20;
  });
}

function grid(d) {
  const cols = Math.ceil(Math.sqrt(d.nodes.length));
  const cw = Math.max(0, ...d.nodes.map((n) => n.w)) + GAP;
  const rh = Math.max(0, ...d.nodes.map((n) => n.h)) + GAP;
  d.nodes.forEach((n, i) => { n.x = (i % cols) * cw; n.y = Math.floor(i / cols) * rh; });
}

function circle(d) {
  const cw = Math.max(0, ...d.nodes.map((n) => n.w)) + GAP;
  const r = Math.max(cw, (d.nodes.length * cw) / (2 * Math.PI));
  d.nodes.forEach((n, i) => {
    const a = (i / d.nodes.length) * 2 * Math.PI - Math.PI / 2;
    n.x = r + r * Math.cos(a) - n.w / 2;
    n.y = r + r * Math.sin(a) - n.h / 2;
  });
}

export const LAYOUTS = { layered, grid, circle };

const edgeKey = (e, seen) => {
  const base = `${e.from}->${e.to}`;
  const n = seen.get(base) || 0;
  seen.set(base, n + 1);
  return n ? `${base}#${n}` : base;
};

// Separate layout spec: { nodes: { id: {x,y,w,h} }, edges: { "a->b": [{x,y}] } }.
export function extractLayout(d) {
  const nodes = {};
  for (const n of d.nodes) {
    if (n.x !== undefined) nodes[n.id] = { x: n.x, y: n.y, w: n.w, h: n.h };
  }
  const edges = {};
  const seen = new Map();
  for (const e of d.edges) {
    const k = edgeKey(e, seen);
    if (e.points?.length) edges[k] = e.points.map((p) => ({ x: p.x, y: p.y }));
  }
  return { nodes, edges };
}

// Overlays a layout spec onto a (position-free) graf; unlisted nodes stay unplaced for applyLayout.
export function applyLayoutSpec(d, spec, { replace = false } = {}) {
  const s = typeof spec === 'string' ? JSON.parse(spec) : spec;
  if (replace) {
    for (const n of d.nodes) {
      delete n.x;
      delete n.y;
      delete n.pinned;
    }
    for (const e of d.edges) delete e.points;
  }
  for (const n of d.nodes) {
    const p = s.nodes?.[n.id];
    if (p) Object.assign(n, p);
  }
  const seen = new Map();
  for (const e of d.edges) {
    const pts = s.edges?.[edgeKey(e, seen)];
    if (pts) e.points = pts.map((p) => ({ ...p }));
  }
  return d;
}

// all=false keeps nodes that already have a position (pinned or previously placed).
export function applyLayout(d, layout = 'layered', { all = false } = {}) {
  const fn = typeof layout === 'function' ? layout : LAYOUTS[layout];
  if (!fn) throw new Error(`Unknown layout: ${layout}`);
  const pending = all ? d.nodes : d.nodes.filter((n) => n.x === undefined);
  if (!pending.length) return d;
  if (all) d.nodes.forEach((n) => { delete n.pinned; });
  const saved = new Map(d.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
  fn(d);
  if (!all) {
    for (const n of d.nodes) {
      const s = saved.get(n.id);
      if (s.x !== undefined) { n.x = s.x; n.y = s.y; }
    }
  }
  return d;
}
