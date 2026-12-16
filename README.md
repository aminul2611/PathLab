# PathLab Studio

**Version 0.2**

Draw a graph, run an algorithm, and step through each decision. PathLab also lets you build deterministic finite automata (DFAs), test event deadlines, and find graph paths whose labels match a pattern.

**Runs offline in your browser.** No account, server, package installation, or internet connection is required after download.

## Getting started

| Goal | Steps |
| --- | --- |
| Run the app | Download [PathLab.html](https://github.com/aminul2611/PathLab/raw/refs/heads/main/offline/PathLab.html) and open the saved file in a modern browser. |
| Edit the source | Choose **Code → Download ZIP**, extract the archive, and open the root `index.html`. Keep the JavaScript, CSS, and assets together. |
| Host a copy | Serve the contents of [publish/](publish/) with `index.html` at the site root. |

### First experiment

1. Open **Graph builder** and choose **Example**.
2. Select **Shortest path · Dijkstra** and click **Draw graph**. The cheapest route is **1 → 3 → 5 → 4 → 6**. Its cost is **2 + 3 + 1 + 2 = 8**.
3. Click **Reset**, then **Step** to see which node is selected and which distances change. Use **Play** for automatic playback.
4. Change the last edge from `5 6 6` to `5 6 1` and run again. The route changes to **1 → 3 → 5 → 6** and the cost falls to **6**.

Drawings stay in memory. Use **PNG** to save an image before refreshing or closing the page. To recreate an editable example later, keep a copy of its edge list or transition table.

## Graph builder

Enter a node count such as `4` for nodes 1 through 4, or use names such as `A B C D`. Leave the node field empty to infer names from the edges. Each edge takes a source, a destination, and an optional weight that defaults to 1.

```text
A B 2
A C 5
B C 1
C D 3
A D 10
```

Set **Start** to `A` and **Target** to `D`. The direct edge costs 10. Dijkstra finds **A → B → C → D** with a total cost of **6**.

| Algorithm | What to look for |
| --- | --- |
| Dijkstra | The minimum total weight between two nodes. |
| Breadth-first search (BFS) | A queue visits nodes in increasing order of distance measured in edges. |
| Depth-first search (DFS) | The active branch grows until the search needs to backtrack. |
| Kruskal | Edges are considered from lightest to heaviest. Edges that would form a cycle are skipped. |

BFS and DFS follow the order of edges in the input. Kruskal requires **Undirected** mode and returns a minimum spanning forest when the graph is disconnected.

The builder supports **20 nodes** and **40 edges**. Weights range from 0 to 1,000,000 with up to three decimal places.

## Path queries

A path query checks the sequence of labels along directed edges. Try this graph in **Path queries**.

```mermaid
flowchart LR
    S -->|follow| A
    S -->|follow| B
    A -->|message| T
    B -->|visit| T
```

Paste these rows into **Edges**, set the endpoints to `S` and `T`, and leave **Specific path** empty.

```text
S follow A
S follow B
A message T
B visit T
```

| Required pattern | Matching routes |
| --- | --- |
| `follow · message` | S → A → T |
| `follow visit` | S → B → T |
| `follow (message \| visit)` | Both routes |
| `follow+ message` | S → A → T |
| `message follow` | None |

A space or `·` means sequence. Use `|` for alternatives, `+` for one or more repetitions, and `*` for zero or more. Parentheses group expressions. Labels are case-sensitive.

The search tracks pairs of graph nodes and automaton states, so a walk can revisit a node after reading a different sequence. It counts shortest matches and shows up to eight shortest examples. To inspect one route, enter `S B T` in **Specific path**. For parallel edges, use row numbers such as `#2 #4` to identify the exact edges.

## Binary and custom DFAs

In **Binary DFA → Basic DFA**, select **Even number of 1s**. The machine starts in `qE`. Each 1 switches between even and odd, while 0 leaves the state unchanged. Try `1010` (accepted), `1101` (rejected), and an empty input (accepted because zero is even).

### Build a machine that accepts an odd number of a symbols

1. Open **Binary DFA → Draw DFA**. Enter `a b` for **Alphabet** and `q0 q1` for **States**.
2. Click **Generate DFA**. Set `q0` as the start and select only `q1` under **Final states**.
3. Fill every cell in the transition table as shown. You can also draw the transitions and self-loops on the board.

| State | Read a | Read b |
| --- | --- | --- |
| → q0 | q1 | q0 |
| ◎ q1 | q0 | q1 |

4. Enter a string and click **Check string**. Compare the traces below.

| Input | Trace | Result |
| --- | --- | --- |
| `bab` | q0 → q0 → q1 → q1 | Accepted |
| `abab` | q0 → q1 → q1 → q0 → q0 | Rejected |
| Empty | q0 | Rejected |

A custom DFA supports up to 16 states, 8 distinct alphabet symbols, and 64 input symbols. Each state needs exactly one destination for each symbol.

## Timed automata

The timeline accepts a notification when **0 ≤ notify time − detect time ≤ time limit**. With detection at 2 seconds and a 5-second limit, the valid window runs from 2 through 7 seconds.

| Notification time | Elapsed time | Result |
| --- | --- | --- |
| 1 s | −1 s | Rejected, notification came first |
| 2 s | 0 s | Accepted |
| 7 s | 5 s | Accepted at the upper bound |
| 8 s | 6 s | Rejected, deadline missed |

In **Draw timed automaton**, each arrow takes an event name, minimum delay, and maximum delay. The example uses `detect 0 *` followed by `notify 0 5`. An asterisk removes the upper bound.

Enter **absolute timestamps** such as `detect@2 notify@7`. The clock resets after each successful transition, so the second arrow checks a delay of 5 seconds. Events must be in nondecreasing time order. A run accepts when every event has a matching transition and the last state is final.

## Product size

A product state pairs one graph vertex with one DFA state. For a graph with **n** vertices and **m** directed edges, and a DFA with **k** states, the calculator gives the following bounds.

| Quantity | Formula | Example with n = 10, m = 15, k = 3 |
| --- | --- | --- |
| Maximum product states | n × k | 30 |
| Maximum product transitions | m × k | 45 |
| Search work expression | k × (n + m) | 75 |

Only reachable pairs need to be explored. The work expression describes how the search scales. It does not predict elapsed seconds. Use **Use my graph** to take the graph counts from the builder, then enter the DFA state count, including a rejecting sink if needed.

## Development

```sh
git clone https://github.com/aminul2611/PathLab.git
cd PathLab
```

Edit the source files in the project root. Refresh the root `index.html` to see changes. To change the starting tab or sample inputs, edit [settings.js](settings.js).

| File | Responsibility |
| --- | --- |
| [index.html](index.html) and [style.css](style.css) | Page structure, script loading, and responsive layout |
| [graph.js](graph.js) | Weighted graphs, traversal, shortest paths, spanning forests, and adjacency matrices |
| [automata.js](automata.js) | Pattern parsing, automata, product search, parity, and timing |
| [drawing.js](drawing.js) | SVG diagrams and PNG export |
| [app.js](app.js) | Forms, tabs, playback, and result tables |
| [studio.js](studio.js) | Drawing tools, transition tables, and custom simulations |
| [assets/fonts.css](assets/fonts.css) | Embedded fonts and their license notices |
| [run.py](run.py) | Standalone HTML builder and optional browser launcher |
| [tests/check.js](tests/check.js) | Automated algorithm checks |

### Test and rebuild

Use Node.js for the algorithm checks and Python 3.9 or newer for the build. Both scripts use standard libraries.

```sh
node tests/check.js
python run.py --build-only
```

A successful test run prints `All PathLab checks passed.` The build embeds the CSS, fonts, and JavaScript into two identical files, `offline/PathLab.html` and `publish/index.html`. Rebuild after source changes because the next build overwrites both copies.

Run `python run.py` without the flag to rebuild and open the editable page. Before publishing, open the standalone file and repeat the first experiment to check that the packaged app works offline.
