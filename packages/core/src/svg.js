export const SHAPES = ['rectangle', 'rounded', 'ellipse', 'diamond', 'note'];

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function shapeSVG(n) {
  const { x, y, w, h } = n;
  const a = `class="shape" fill="${esc(n.fill)}" stroke="${esc(n.stroke)}" stroke-width="1"`;
  switch (n.shape) {
    case 'ellipse':
      return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${a}/>`;
    case 'diamond':
      return `<polygon points="${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}" ${a}/>`;
    case 'rounded':
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${a}/>`;
    case 'note': {
      const c = 14;
      return `<path d="M${x} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h}H${x}ZM${x + w - c} ${y}V${y + c}H${x + w}" ${a}/>`;
    }
    default:
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${a}/>`;
  }
}

export function labelSVG(n) {
  const lines = String(n.label).split('\n');
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const spans = lines
    .map((line, index) => `<tspan x="${cx}" dy="${index === 0 ? -(lines.length - 1) * 0.6 : 1.2}em">${esc(line)}</tspan>`)
    .join('');
  return `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="'trebuchet ms', verdana, arial, sans-serif" font-size="${n.fontSize}" fill="${esc(n.fontColor)}">${spans}</text>`;
}

export function anchor(n, p) {
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const hw = n.w / 2;
  const hh = n.h / 2;
  let t;
  if (n.shape === 'ellipse') t = 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2);
  else if (n.shape === 'diamond') t = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
  else t = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return { x: cx + dx * t, y: cy + dy * t };
}

export function groupBounds(d, group) {
  const members = d.nodes.filter((node) => node.groupId === group.id
    && Number.isFinite(node.x) && Number.isFinite(node.y));
  if (!members.length) return group;

  const padding = group.padding ?? 20;
  const titleHeight = group.label ? 24 : 0;
  const left = Math.min(...members.map((node) => node.x));
  const top = Math.min(...members.map((node) => node.y));
  const right = Math.max(...members.map((node) => node.x + node.w));
  const bottom = Math.max(...members.map((node) => node.y + node.h));
  const x = group.x ?? left - padding;
  const y = group.y ?? top - padding - titleHeight;

  return {
    ...group,
    x,
    y,
    w: group.w ?? right + padding - x,
    h: group.h ?? bottom + padding - y,
  };
}

export function bounds(d) {
  const ns = d.nodes.filter((n) => n.x !== undefined);
  const groups = d.groups.map((group) => groupBounds(d, group));
  const items = [...ns, ...groups.filter((group) => group.x !== undefined)];
  if (!items.length) return { x: 0, y: 0, w: 100, h: 100 };
  const points = items.flatMap((item) => [
    { x: item.x, y: item.y },
    { x: item.x + item.w, y: item.y + item.h },
  ]);
  for (const edge of d.edges) {
    const from = d.getNode(edge.from);
    const to = d.getNode(edge.to);
    if (!from || !to || from.x === undefined || to.x === undefined) continue;

    let pathPoints;
    let labelX;
    let labelY;
    if (from === to) {
      const right = from.x + from.w;
      const centerY = from.y + from.h / 2;
      pathPoints = [
        { x: right, y: centerY - 30 },
        { x: right + 45, y: centerY - 30 },
        { x: right + 45, y: centerY + 30 },
        { x: right, y: centerY + 30 },
      ];
      labelX = right + 40;
      labelY = centerY;
    } else if (edge.points?.length) {
      const first = edge.points[0];
      const last = edge.points[edge.points.length - 1];
      pathPoints = [anchor(from, first), ...edge.points, anchor(to, last)];
      labelX = (first.x + last.x) / 2;
      labelY = (first.y + last.y) / 2;
      if (pathPoints.length > 2) {
        const curvePoints = [];
        for (let index = 0; index < pathPoints.length - 1; index++) {
          const previous = pathPoints[index - 1] || pathPoints[index];
          const start = pathPoints[index];
          const end = pathPoints[index + 1];
          const next = pathPoints[index + 2] || end;
          curvePoints.push(
            { x: start.x + (end.x - previous.x) / 6, y: start.y + (end.y - previous.y) / 6 },
            { x: end.x - (next.x - start.x) / 6, y: end.y - (next.y - start.y) / 6 },
          );
        }
        pathPoints.push(...curvePoints);
      }
    } else {
      const fromCenter = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
      const toCenter = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
      const start = anchor(from, toCenter);
      const end = anchor(to, fromCenter);
      pathPoints = [start, end];
      labelX = (start.x + end.x) / 2;
      labelY = (start.y + end.y) / 2;
      if (Math.abs(start.y - end.y) < 1) labelY -= 12;
    }

    points.push(...pathPoints);
    if (edge.label) {
      const lines = String(edge.label).split('\n');
      const labelWidth = Math.max(...lines.map((line) => line.length)) * 7 + 12;
      const labelHeight = lines.length * 15 + 6;
      points.push(
        { x: labelX - labelWidth / 2, y: labelY - labelHeight / 2 },
        { x: labelX + labelWidth / 2, y: labelY + labelHeight / 2 },
      );
    }
  }
  const x1 = Math.min(...points.map((point) => point.x));
  const y1 = Math.min(...points.map((point) => point.y));
  const x2 = Math.max(...points.map((point) => point.x));
  const y2 = Math.max(...points.map((point) => point.y));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export const DEFS =
  '<defs><marker id="ud-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#333"/></marker></defs>';

function smoothPolyline(points) {
  if (points.length < 3) return `M${points[0].x} ${points[0].y}L${points.at(-1).x} ${points.at(-1).y}`;
  let path = `M${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const previous = points[i - 1] || points[i];
    const start = points[i];
    const end = points[i + 1];
    const next = points[i + 2] || end;
    const control1 = { x: start.x + (end.x - previous.x) / 6, y: start.y + (end.y - previous.y) / 6 };
    const control2 = { x: end.x - (next.x - start.x) / 6, y: end.y - (next.y - start.y) / 6 };
    path += `C${control1.x} ${control1.y} ${control2.x} ${control2.y} ${end.x} ${end.y}`;
  }
  return path;
}

function edgeLabel(text, x, y, color) {
  const lines = String(text).split('\n');
  const width = Math.max(...lines.map((line) => line.length)) * 7 + 12;
  const height = lines.length * 15 + 6;
  const tspans = lines
    .map((line, index) => `<tspan x="${x}" dy="${index ? 15 : -((lines.length - 1) * 7.5)}">${esc(line)}</tspan>`)
    .join('');
  return `<g class="edge-label"><rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" rx="2" fill="#eeece8"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="'trebuchet ms', verdana, arial, sans-serif" font-size="13" fill="${esc(color)}">${tspans}</text></g>`;
}

function edgeSVG(d, e, cls) {
  const a = d.getNode(e.from);
  const b = d.getNode(e.to);
  if (!a || !b || a.x === undefined || b.x === undefined) return '';
  let path, lx, ly;
  if (a === b) {
    const rx = a.x + a.w;
    const cy = a.y + a.h / 2;
    path = `M${rx} ${cy - 12}C${rx + 45} ${cy - 30} ${rx + 45} ${cy + 30} ${rx} ${cy + 12}`;
    lx = rx + 40; ly = cy;
  } else if (e.points?.length) {
    const first = e.points[0];
    const last = e.points[e.points.length - 1];
    const p1 = anchor(a, first);
    const p2 = anchor(b, last);
    const points = [p1, ...e.points, p2];
    path = smoothPolyline(points);
    lx = (first.x + last.x) / 2;
    ly = (first.y + last.y) / 2;
  } else {
    const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const p1 = anchor(a, cb);
    const p2 = anchor(b, ca);
    path = `M${p1.x} ${p1.y}L${p2.x} ${p2.y}`;
    lx = (p1.x + p2.x) / 2; ly = (p1.y + p2.y) / 2;
    if (Math.abs(p1.y - p2.y) < 1) ly -= 12;
  }
  const dash = e.style === 'dashed' ? ' stroke-dasharray="6 4"' : '';
  const marker = e.arrow ? ' marker-end="url(#ud-arrow)"' : '';
  const label = e.label ? edgeLabel(e.label, lx, ly, e.fontColor || '#333333') : '';
  return `<g class="edge${cls}" data-type="edge" data-id="${esc(e.id)}"><path class="hit" d="${path}" fill="none" stroke="transparent" stroke-width="12"/><path class="line" d="${path}" fill="none" stroke="${esc(e.stroke)}" stroke-width="1.5"${dash}${marker}/>${label}</g>`;
}

function groupSVG(g) {
  const label = g.label
    ? `<text x="${g.x + g.w / 2}" y="${g.y + 16}" text-anchor="middle" dominant-baseline="central" font-family="'trebuchet ms', verdana, arial, sans-serif" font-size="${g.fontSize}" fill="${esc(g.fontColor)}">${esc(g.label)}</text>`
    : '';
  return `<g class="group" data-type="group" data-id="${esc(g.id)}"><rect class="group-shape" x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" fill="${esc(g.fill)}" stroke="${esc(g.stroke)}" stroke-width="1"/>${label}</g>`;
}

// Inner SVG markup (no <svg> wrapper); `selected` is an optional {type,id}.
export function renderContent(d, { selected } = {}) {
  const isSel = (type, id) => (selected && selected.type === type && selected.id === id ? ' selected' : '');
  const groups = d.groups.map((g) => groupSVG(groupBounds(d, g))).join('');
  const edges = d.edges.map((e) => edgeSVG(d, e, isSel('edge', e.id))).join('');
  const nodes = d.nodes
    .filter((n) => n.x !== undefined)
    .map((n) => `<g class="node${isSel('node', n.id)}" data-type="node" data-id="${esc(n.id)}">${shapeSVG(n)}${labelSVG(n)}</g>`)
    .join('');
  return groups + edges + nodes;
}

export function renderSVG(d, { padding = 24, background } = {}) {
  const b = bounds(d);
  const w = b.w + padding * 2;
  const h = b.h + padding * 2;
  const bg = background ? `<rect x="${b.x - padding}" y="${b.y - padding}" width="${w}" height="${h}" fill="${esc(background)}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${b.x - padding} ${b.y - padding} ${w} ${h}" font-family="Helvetica, Arial, sans-serif">${DEFS}${bg}${renderContent(d)}</svg>`;
}
