"use strict";

// PathLab core algorithms. All calculations are local.
// The UI passes text fields here. Invalid input is different from a rejected run.
class InputError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}
function invalid(field, message) {
  throw new InputError(field, message);
}

function digits(value) {
  return String(value).trim().replace(/[\u09e6-\u09ef]/g, d => String(d.charCodeAt(0) - 0x09e6));
}

// Binary DFA.
// The DFA uses only qE and qO. The running count is for the explanation.
function parityRun(input, rule = "even1") {
  let value = digits(input);
  if (value === "ε") value = "";
  if (!/^[01]{0,64}$/.test(value)) {
    invalid("bits", "Enter up to 64 bits using only 0 and 1. Leave the field empty for ε.");
  }
  if (!["even1", "odd1", "even0", "odd0"].includes(rule)) {
    invalid("rule", "Choose a parity rule.");
  }
  const targetBit = rule.endsWith("1") ? "1" : "0";
  const accepting = rule.startsWith("even") ? "qE" : "qO";
  const states = ["qE"], counts = [0], symbols = Array.from(value);
  let current = "qE";
  let count = 0;
  for (const bit of symbols) {
    if (bit === targetBit) {
      current = current === "qE" ? "qO" : "qE";
      count++;
    }
    states.push(current);
    counts.push(count);
  }
  return { symbols, states, counts, targetBit, accepting, accept: current === accepting };
}

// Timed automaton.
// Use integer milliseconds internally so 0.3 − 0.1 equals 0.2 exactly.
function milliseconds(field, raw) {
  const value = digits(raw);
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(value) || Number(value) > 1000000) {
    invalid(field, "Enter seconds from 0 to 1,000,000 with up to 3 decimal places.");
  }
  return Math.round(Number(value) * 1000);
}
function clockRun(detect, notify, limit) {
  const start = milliseconds("detect", detect);
  const end = milliseconds("notify", notify);
  const maximum = milliseconds("limit", limit);
  const elapsed = end - start;
  const reversed = elapsed < 0;
  const accept = elapsed >= 0 && elapsed <= maximum;
  // Equal timestamps use detect before notify. The upper limit is inclusive.
  const symbols = reversed ? ["notify", "detect"] : ["detect", "notify"];
  const times = (reversed ? [end, start] : [start, end]).map(ms => ms / 1000);
  const states = ["q₀", reversed ? "q⊥" : "q₁", accept ? "q₂" : "q⊥"];
  return { symbols, states, times, reversed, accept, delay: elapsed / 1000,
    start: start / 1000, end: end / 1000, limit: maximum / 1000,
    deadline: (start + maximum) / 1000 };
}

// Graph × automaton bounds. k(n+m) is not a timing measurement.
function sizeRun(nValue, mValue, kValue) {
  const [n, m, k] = [nValue, mValue, kValue].map((value, index) => {
    const s = digits(value), key = ["n", "m", "k"][index], min = index === 1 ? 0 : 1;
    if (!/^\d+$/.test(s) || Number(s) < min || Number(s) > 10000000) {
      invalid(key, `Enter an integer from ${min} to 10,000,000 for ${key}.`);
    }
    return Number(s);
  });
  // All products stay below Number.MAX_SAFE_INTEGER.
  return { n, m, k, vertices: n * k, edges: k * m, work: k * (n + m) };
}

// A small regular-path query engine.
// Each edge has its own ID, even if two edges share both endpoints and a label.
const wordToken = /^[\p{L}\p{M}\p{N}_-]+$/u;
const trap = "q⊥";
function stateName(index) {
  return index === -1 ? trap : "q" + String(index).replace(/\d/g, c => "₀₁₂₃₄₅₆₇₈₉"[c]);
}
function readGraph(form) {
  const lines = form.edges.trim().split(/[\n;]+/).map(s => s.trim()).filter(Boolean);
  if (!lines.length || lines.length > 40) {
    invalid("edges", "Add 1 to 40 directed edges, one per line.");
  }
  const adj = new Map();
  const edges = lines.map((line, id) => {
    const parts = line.split(/[\s,]+/u);
    if (parts.length !== 3 || parts.some(x => !wordToken.test(x) || x.length > 16 || x === "ε")) {
      invalid("edges", `Check edge ${id+1}. Use three words like S follow A, up to 16 characters each.`);
    }
    const [from, label, to] = parts;
    const edge = { id, from, label, to };
    for (const node of [from, to]) if (!adj.has(node)) adj.set(node, []);
    adj.get(from).push(edge);
    return edge;
  });
  const start = form.start.trim(), end = form.end.trim();
  for (const [field, name] of [["start", start], ["end", end]]) {
    if (!adj.has(name)) invalid(field, "Use a node name from your edge list. Uppercase and lowercase differ.");
  }
  return { start, end, adj, edges, vertices: [...adj.keys()] };
}

// Parse tokens with recursive descent. Concatenation binds more tightly than |.
// Thompson construction creates an epsilon-NFA. The input is never run as JS or a user regex.
function compileQuery(raw) {
  const input = raw.trim().replace(/->|→|[.,·]/g, " · ");
  const tokens = input.match(/[\p{L}\p{M}\p{N}_-]+|[^\s]/gu) || [];
  const syntaxError = () => invalid("query",
    "Check the pattern. Try follow · message, follow+ message or follow (message | visit).");
  if (!tokens.length) syntaxError();
  if (tokens.length > 48) invalid("query", "Use at most 48 pattern tokens.");
  let position = 0;
  const peek = () => tokens[position];
  const take = () => tokens[position++];
  const nfa = [];
  function state() {
    nfa.push([]);
    return nfa.length - 1;
  }
  const link = (from, to, token = null) => nfa[from].push({ to, token });

  function atom() {
    const token = take();
    let fragment;
    if (token === "(") {
      fragment = union();
      if (take() !== ")") syntaxError();
    } else {
      if (!token || !wordToken.test(token) || token.length > 16) syntaxError();
      const a = state(), b = state();
      link(a, b, token === "ε" ? null : token);
      fragment = [a, b];
    }
    if (peek() === "+" || peek() === "*") {
      const op = take(), a = state(), b = state();
      link(a, fragment[0]);
      if (op === "*") link(a, b);
      link(fragment[1], fragment[0]);
      link(fragment[1], b);
      fragment = [a, b];
    }
    return fragment;
  }
  function sequence() {
    let [start, end] = atom();
    while (peek() && peek() !== "|" && peek() !== ")") {
      if (peek() === "·") take();
      const next = atom();
      link(end, next[0]);
      end = next[1];
    }
    return [start, end];
  }
  function union() {
    let pair = sequence();
    while (peek() === "|") {
      take();
      const other = sequence(), a = state(), b = state();
      link(a, pair[0]); link(a, other[0]);
      link(pair[1], b); link(other[1], b);
      pair = [a, b];
    }
    return pair;
  }
  const [start, final] = union();
  if (position !== tokens.length) syntaxError();

  // Each set of active NFA states becomes one deterministic state.
  const subsets = [], ids = new Map(), cache = new Map();
  function closure(seed) {
    const reached = new Set(seed);
    for (const id of reached) {
      for (const arc of nfa[id]) if (arc.token === null) reached.add(arc.to);
    }
    const active = [...reached].filter(id => id === final || nfa[id].some(e => e.token !== null));
    if (!active.length) return -1;
    const key = active.sort((a, b) => a - b).join(",");
    if (!ids.has(key)) {
      if (subsets.length >= 256) invalid("query", "Simplify this pattern to stay within 256 DFA states.");
      ids.set(key, subsets.length);
      subsets.push(active);
    }
    return ids.get(key);
  }
  function next(q, label) {
    if (q === -1) return -1;
    const key = q + ":" + label;
    if (!cache.has(key)) {
      const seed = [];
      for (const id of subsets[q]) {
        for (const arc of nfa[id]) if (arc.token === label) seed.push(arc.to);
      }
      cache.set(key, closure(seed));
    }
    return cache.get(key);
  }
  const initial = closure([start]);
  const accepts = q => q !== -1 && subsets[q].includes(final);
  return { initial, next, accepts };
}


// Breadth-first search over (vertex, DFA state). One visit per pair prevents cycles.
// Keep parents at equal depth, so two matching paths to T are still distinguishable.
function searchProduct(graph, machine) {
  const queue = [], visited = new Map();
  function add(vertex, q, depth, parent, edge) {
    const key = vertex + ":" + q;
    if (!visited.has(key)) {
      const item = { vertex, q, depth, parents: [], ways: depth === 0 ? 1n : 0n };
      visited.set(key, item);
      queue.push(item);
    }
    const item = visited.get(key);
    if (depth === item.depth && parent) {
      item.parents.push({ parent, edge });
      item.ways += parent.ways;
    }
  }
  add(graph.start, machine.initial, 0);
  for (const item of queue) {
    for (const edge of graph.adj.get(item.vertex)) {
      const next = machine.next(item.q, edge.label);
      if (next !== -1) add(edge.to, next, item.depth + 1, item, edge);
    }
  }
  const goals = queue.filter(x => x.vertex === graph.end && machine.accepts(x.q));
  const best = goals.filter(x => x.depth === goals[0].depth);
  const count = best.reduce((sum, x) => sum + x.ways, 0n);
  const witnesses = [];
  // Backtrack with a stack. Show up to 8 shortest examples even when there are many.
  const stack = best.map(item => ({ item, suffix: null }));
  while (stack.length && witnesses.length < 8) {
    const { item, suffix } = stack.pop();
    if (item.depth === 0) {
      const edges = [];
      for (let p = suffix; p; p = p.next) edges.push(p.edge);
      witnesses.push(edges);
    } else {
      for (let i = item.parents.length - 1; i >= 0; i--) {
        const { parent, edge } = item.parents[i];
        stack.push({ item: parent, suffix: { edge, next: suffix } });
      }
    }
  }
  const rows = queue.map(x => ({ depth: x.depth, node: x.vertex, state: stateName(x.q),
    final: machine.accepts(x.q), ways: String(x.ways) }));
  return { rows, witnesses, shortestCount: String(count), found: goals.length > 0 };
}

function customPath(raw, graph) {
  const text = raw.trim();
  if (!text) return null;
  const pieces = text.replace(/->|→/g, " ").split(/[\s,]+/);
  const useIds = text.startsWith("#");
  let current = graph.start;
  if (!useIds && pieces.shift() !== current) {
    invalid("path", "Your path must begin at the source.");
  }
  if (pieces.length > 80) invalid("path", "Trace at most 80 edges at once.");
  const path = [];
  for (const piece of pieces) {
    const choices = graph.adj.get(current).filter(e => useIds ? "#" + (e.id + 1) === piece : e.to === piece);
    if (!choices.length) invalid("path", `No directed edge from ${current} to that next step.`);
    if (choices.length > 1) invalid("path", "Parallel edges found. Use edge row numbers for the whole path, e.g. #1 #2.");
    path.push(choices[0]);
    current = choices[0].to;
  }
  if (current !== graph.end) invalid("path", "Your path must finish at the target.");
  return path;
}

function graphRun(form) {
  const graph = readGraph(form);
  const machine = compileQuery(form.query);
  const search = searchProduct(graph, machine);
  const explicit = customPath(form.path || "", graph);
  const routes = new Map();
  function remember(edges) {
    const key = edges.map(e => e.id).join(",");
    if (routes.has(key)) return;
    let q = machine.initial;
    const nodes = [graph.start], states = [stateName(q)], finals = [machine.accepts(q)];
    for (const e of edges) {
      q = machine.next(q, e.label);
      nodes.push(e.to);
      states.push(stateName(q));
      finals.push(machine.accepts(q));
    }
    routes.set(key, { edges, nodes, states, finals, symbols: edges.map(e => e.label),
      accept: machine.accepts(q), custom: explicit === edges });
  }
  if (explicit) remember(explicit);
  search.witnesses.forEach(remember);

  // A plain graph search distinguishes a disconnected target from a label mismatch.
  const plain = new Map([[graph.start, []]]);
  for (const [v, path] of plain) {
    for (const edge of graph.adj.get(v)) {
      if (!plain.has(edge.to)) plain.set(edge.to, path.concat(edge));
    }
  }
  if (plain.has(graph.end)) remember(plain.get(graph.end));

  // Extra comparison samples only. These limits do not affect the endpoint test above.
  let budget = 900;
  function visit(v, path, seen) {
    if (--budget < 0 || routes.size >= 12) return;
    if (path.length && v === graph.end) { remember(path); return; }
    for (const edge of graph.adj.get(v)) {
      if (edge.to === graph.end || !seen.has(edge.to)) {
        visit(edge.to, path.concat(edge), new Set([...seen, edge.to]));
      }
    }
  }
  visit(graph.start, [], new Set([graph.start]));
  return { graph, search, paths: Array.from(routes.values()), connected: plain.has(graph.end) };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { parityRun, clockRun, sizeRun, graphRun, compileQuery, InputError };
}

