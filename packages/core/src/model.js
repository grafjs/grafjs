import { applyLayout } from './layout.js';
import { renderSVG } from './svg.js';

export const DEFAULT_NODE = { shape: 'rectangle', label: '', fill: '#ececff', stroke: '#d9d4f2', fontColor: '#333333', fontSize: 14 };
export const DEFAULT_EDGE = { label: '', style: 'solid', arrow: true, stroke: '#333333', fontColor: '#333333' };
export const DEFAULT_GROUP = { label: '', fill: '#ffffd8', stroke: '#c9c94a', fontColor: '#333333', fontSize: 14 };

export class Graf {
  constructor({ nodes = [], edges = [], groups = [], direction = 'TB' } = {}) {
    this.nodes = [];
    this.edges = [];
    this.groups = [];
    this.direction = direction;
    groups.forEach((g) => this.addGroup(g));
    nodes.forEach((n) => this.addNode(n));
    edges.forEach((e) => this.addEdge(e.from, e.to, e));
  }

  uniqueId(prefix, list) {
    let i = list.length + 1;
    while (list.some((x) => x.id === prefix + i)) i++;
    return prefix + i;
  }

  addNode(props = {}) {
    const id = props.id || this.uniqueId('n', this.nodes);
    if (this.getNode(id)) throw new Error(`Duplicate node id: ${id}`);
    const label = String(props.label ?? '');
    const lines = label.split('\n');
    const longest = Math.max(...lines.map((l) => l.length));
    const shape = props.shape || 'rectangle';
    const node = {
      ...DEFAULT_NODE,
      ...props,
      id,
      label,
      w: props.w ?? Math.max(shape === 'diamond' ? 130 : 100, longest * 8 + 32),
      h: props.h ?? (shape === 'diamond' ? 80 : Math.max(56, lines.length * 20 + 30)),
    };
    this.nodes.push(node);
    return node;
  }

  addGroup(props = {}) {
    const id = props.id || this.uniqueId('g', this.groups);
    if (this.groups.some((group) => group.id === id)) throw new Error(`Duplicate group id: ${id}`);
    const group = { ...DEFAULT_GROUP, ...props, id, label: String(props.label ?? '') };
    this.groups.push(group);
    return group;
  }

  addEdge(from, to, props = {}) {
    if (!this.getNode(from) || !this.getNode(to)) throw new Error(`Unknown node in edge ${from} -> ${to}`);
    const edge = { ...DEFAULT_EDGE, ...props, id: props.id || this.uniqueId('e', this.edges), from, to };
    this.edges.push(edge);
    return edge;
  }

  getNode(id) { return this.nodes.find((n) => n.id === id); }
  getGroup(id) { return this.groups.find((group) => group.id === id); }
  getEdge(id) { return this.edges.find((e) => e.id === id); }

  removeNode(id) {
    this.nodes = this.nodes.filter((n) => n.id !== id);
    this.edges = this.edges.filter((e) => e.from !== id && e.to !== id);
  }

  removeGroup(id) {
    this.groups = this.groups.filter((group) => group.id !== id);
    this.nodes.forEach((node) => { if (node.groupId === id) delete node.groupId; });
  }

  removeEdge(id) { this.edges = this.edges.filter((e) => e.id !== id); }

  toJSON() {
    return { direction: this.direction, groups: this.groups, nodes: this.nodes, edges: this.edges };
  }

  static fromJSON(obj) { return new Graf(typeof obj === 'string' ? JSON.parse(obj) : obj); }
  clone() { return Graf.fromJSON(JSON.parse(JSON.stringify(this))); }
}

export function toSVG(input, { layout = 'layered', ...opts } = {}) {
  const graf = input.clone();
  applyLayout(graf, layout);
  return renderSVG(graf, opts);
}

// Browser: resolves to a PNG Blob. Node: resolves to a Buffer.
export async function toPNG(input, { scale = 2, background = '#ffffff', ...opts } = {}) {
  const svg = toSVG(input, { background, ...opts });
  if (typeof document === 'undefined') {
    const { Resvg } = await import('@resvg/resvg-js');
    return new Resvg(svg, { fitTo: { mode: 'zoom', value: scale } }).render().asPng();
  }
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    context.drawImage(image, 0, 0);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

