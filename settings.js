"use strict";

// Opening values. You can change everything directly on the page.
const SETTINGS = {
  firstTab: "builder", // builder, query, binary, timed, size
  builder: {
    nodes: "6", // Vertex count (1 to 20), or a list such as "A B C D"
    edges: "1 2 4\n1 3 2\n2 3 1\n2 4 5\n3 5 3\n4 5 1\n4 6 2\n5 6 6",
    direction: "undirected", // "undirected" or "directed"
    algorithm: "shortest",   // "plain", "shortest", "bfs", "dfs" or "mst"
    start: "1",
    end: "6"
  },
  query: {
    start: "S", end: "T",
    edges: "S follow A\nA message T\nS follow B\nB message T",
    query: "follow · message",
    path: ""  // Optional. Example: "S B T"
  },
  binary: { bits: "1010", rule: "even1" }, // even1, odd1, even0 or odd0
  timed: { detect: "2", notify: "6", limit: "5" },
  size: { n: "4", m: "4", k: "4" }
};

