export const unescapeLabel = (value) => value.replace(/\\n/g, '\n');

function applyNode(spec, node, errors, lineNumber, duplicate, inferred) {
  const current = spec.nodes.find((item) => item.id === node.id);
  if (!current) {
    spec.nodes.push(node);
    return;
  }
  if (inferred.has(node.id)) {
    Object.assign(current, node);
    inferred.delete(node.id);
    return;
  }
  if (!duplicate && current.label === node.id) {
    Object.assign(current, node);
    return;
  }
  errors.push(`Line ${lineNumber}: duplicate id ${node.id}`);
}

function applyGroup(spec, group) {
  spec.groups.push(group);
}

function applyEdge(spec, edge, inferred) {
  if (!spec.nodes.some((node) => node.id === edge.from)) {
    spec.nodes.push(edge.fromNode || { id: edge.from, label: edge.from });
    inferred.add(edge.from);
  }
  if (!spec.nodes.some((node) => node.id === edge.to)) {
    spec.nodes.push(edge.toNode || { id: edge.to, label: edge.to });
    inferred.add(edge.to);
  }
  spec.edges.push({
    label: edge.label,
    style: edge.style,
    arrow: edge.arrow,
    points: edge.points,
    fontColor: edge.fontColor,
    from: edge.from,
    to: edge.to,
  });
}

// Assembles a graf spec from actions returned by a format-specific line parser.
export function parseCore(text, parseLine, {
  consumeAction = () => false,
  finalize = () => {},
  isIgnoredLine = (line) => !line,
} = {}) {
  const spec = { direction: 'TB', groups: [], nodes: [], edges: [] };
  const errors = [];
  const inferred = new Set();
  const groupStack = [];
  const lines = String(text).split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (isIgnoredLine(line)) return;

    const lineNumber = index + 1;
    const action = parseLine(line, unescapeLabel);
    if (!action) {
      errors.push(`Line ${lineNumber}: cannot parse "${line}"`);
      return;
    }
    if (consumeAction(action, { spec, errors, lineNumber, groupStack })) return;
    if (action.type === 'group-start') {
      applyGroup(spec, action.group);
      groupStack.push(action.group.id);
    } else if (action.type === 'group-end') {
      if (groupStack.length) groupStack.pop();
      else errors.push(`Line ${lineNumber}: unexpected group end`);
    } else if (action.type === 'direction') spec.direction = action.direction;
    else if (action.type === 'group') applyGroup(spec, action.group);
    else if (action.type === 'node') {
      if (groupStack.length && !action.node.groupId) action.node.groupId = groupStack.at(-1);
      applyNode(spec, action.node, errors, lineNumber, action.duplicate, inferred);
    } else {
      if (groupStack.length) {
        if (action.fromNode && !action.fromNode.groupId) action.fromNode.groupId = groupStack.at(-1);
        if (action.toNode && !action.toNode.groupId) action.toNode.groupId = groupStack.at(-1);
      }
      applyEdge(spec, action, inferred);
    }
  });

  if (groupStack.length) errors.push(`Unclosed group ${groupStack.at(-1)}`);
  finalize(spec);
  return { spec, errors };
}