"use strict";

// Build a weighted graph from the values in the form.
// Costs are stored as integer thousandths to avoid floating-point rounding issues.
const costText = units => String(units / 1000);
const splitValues = s => s.trim().split(/[\s,]+/u).filter(Boolean);

function readWeighted(form) {
  const raw = digits(form.nodes);
  const lines = digits(form.edges).split(/\n|;/).map(s => s.trim()).filter(Boolean);
  if (lines.length > 40) invalid("edges", "Draw up to 40 edges at once.");
  const edges = lines.map((line, id) => {
    const parts = splitValues(line.replace(/->|→/g, " "));
    if (parts.length < 2 || parts.length > 3 || !parts.slice(0, 2).every(s => wordToken.test(s) && s.length <= 16)) {
      invalid("edges", `Line ${id+1} needs two nodes and an optional weight, e.g. 1 2 4.`);
    }
    const [from, to, weight = "1"] = parts;
    if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(weight) || Number(weight) > 1000000) {
      invalid("edges", `Check the weight on line ${id+1}. Use 0 to 1,000,000 with up to 3 decimal places.`);
    }
    const units = Math.round(Number(weight) * 1000);
    return { id, from, to, units, label: costText(units) };
  });

  let vertices;
  if (/^\d+$/.test(raw)) {
    if (Number(raw) < 1 || Number(raw) > 20) invalid("nodes", "Choose 1 to 20 nodes.");
    vertices = Array.from({length: Number(raw)}, (_, i) => String(i+1));
  } else if (raw) {
    vertices = splitValues(raw);
  } else {
    vertices = [...new Set(edges.flatMap(e => [e.from, e.to]))];
  }
  if (!vertices.length || vertices.length > 20 || new Set(vertices).size !== vertices.length ||
      vertices.some(s => !wordToken.test(s) || s.length > 16)) {
    invalid("nodes", "Enter a count from 1 to 20 or distinct names like A B C D. Use up to 16 characters per name.");
  }
  const directed = form.direction === "directed";
  const adj = new Map(vertices.map(v => [v, []]));
  for (const edge of edges) {
    if (!adj.has(edge.from) || !adj.has(edge.to)) {
      invalid("edges", `Line ${edge.id+1} uses an unknown node. Update the node list or leave it empty to infer names.`);
    }
    adj.get(edge.from).push(edge);
    if (!directed && edge.from !== edge.to) {
      adj.get(edge.to).push({ ...edge, from: edge.to, to: edge.from });
    }
  }
  const algorithm = form.algorithm;
  const start = digits(form.start || "") || vertices[0];
  const end = digits(form.end || "") || vertices[vertices.length-1];
  if (!["plain", "mst"].includes(algorithm) && !adj.has(start)) invalid("start", "Choose a source from your graph.");
  if (algorithm === "shortest" && !adj.has(end)) invalid("end", "Choose a target from your graph.");
  if (algorithm === "mst" && directed) invalid("algorithm", "Choose Undirected to run Kruskal’s algorithm.");
  return { vertices, edges, adj, start, end, algorithm, directed };
}

// Dijkstra's algorithm. Every edge must be non-negative.
function dijkstra(g) {
  const distance = new Map(g.vertices.map(v => [v, Infinity]));
  const parent = new Map(), visited = new Set(), steps = [];
  distance.set(g.start, 0);
  while (true) {
    let u = null, best = Infinity;
    for (const v of g.vertices) {
      if (!visited.has(v) && distance.get(v) < best) {
        best = distance.get(v);
        u = v;
      }
    }
    if (u === null) break;
    visited.add(u);
    const updates = [];
    if (u !== g.end) {
      for (const edge of g.adj.get(u)) {
        const alternative = best + edge.units;
        if (alternative < distance.get(edge.to)) {
          distance.set(edge.to, alternative);
          parent.set(edge.to, edge);
          updates.push(`d(${edge.to}) = ${costText(best)} + ${edge.label} = ${costText(alternative)}`);
        }
      }
    }
    steps.push({ node: u, edge: parent.get(u)?.id, distance: costText(best), updates });
    if (u === g.end) break;
  }
  const success = Number.isFinite(distance.get(g.end));
  const path = [], route = [];
  if (success) {
    let v = g.end;
    path.push(v);
    while (v !== g.start) {
      const edge = parent.get(v);
      route.push(edge); v = edge.from; path.push(v);
    }
    path.reverse(); route.reverse();
  }
  return { steps, path, selected: route.map(e => e.id), success,
    sum: success ? costText(distance.get(g.end)) : "∞", terms: route.map(e => e.label) };
}

// Search order follows the order of edges in the input. BFS uses a queue.
// DFS visits each child recursively before moving on to the next child.
function traverse(g) {
  const seen = new Set([g.start]), steps = [];
  if (g.algorithm === "bfs") {
    const queue = [{ node: g.start, depth: 0 }];
    while (queue.length) {
      const item = queue.shift();
      for (const e of g.adj.get(item.node)) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push({ node: e.to, edge: e.id, depth: item.depth + 1 });
        }
      }
      steps.push({ ...item, active: queue.map(x => x.node) });
    }
  } else {
    function visit(node, edge, stack) {
      seen.add(node);
      const active = stack.concat(node);
      steps.push({ node, edge, depth: stack.length, active });
      for (const e of g.adj.get(node)) {
        if (!seen.has(e.to)) visit(e.to, e.id, active);
      }
    }
    visit(g.start, undefined, []);
  }
  return { steps, selected: steps.map(s => s.edge).filter(id => id !== undefined),
    path: steps.map(s => s.node), unseen: g.vertices.filter(v => !seen.has(v)), success: true };
}

// Kruskal's algorithm. A disconnected input produces a minimum spanning forest.
function kruskal(g) {
  const parent = new Map(g.vertices.map(v => [v, v]));
  function root(v) {
    while (v !== parent.get(v)) v = parent.get(v);
    return v;
  }
  const steps = [], selected = [], terms = [];
  let cost = 0;
  for (const e of [...g.edges].sort((a,b) => a.units - b.units || a.id - b.id)) {
    const a = root(e.from), b = root(e.to), keep = a !== b;
    if (keep) {
      parent.set(a, b); cost += e.units;
      terms.push(e.label); selected.push(e.id);
    }
    steps.push({ node: e.to, edge: e.id, keep, cost: costText(cost) });
    if (selected.length === g.vertices.length-1) break;
  }
  return { steps, selected, terms, path: g.vertices, sum: costText(cost),
    success: selected.length === g.vertices.length-1, components: g.vertices.length-selected.length };
}

function builderRun(form) {
  const graph = readWeighted(form);
  if (graph.algorithm === "plain") {
    return { graph, steps: [], path: [], selected: [], success: true };
  }
  const output = graph.algorithm === "shortest" ? dijkstra(graph)
    : graph.algorithm === "mst" ? kruskal(graph) : traverse(graph);
  return { graph, ...output };
}

function adjacencyMatrix(g) {
  const index = new Map(g.vertices.map((v,i) => [v,i]));
  const matrix = g.vertices.map(() => g.vertices.map(() => []));
  for (const [v, edges] of g.adj) {
    for (const e of edges) matrix[index.get(v)][index.get(e.to)].push(e.label);
  }
  return matrix.map(row => row.map(values => values.join(", ") || "—"));
}

