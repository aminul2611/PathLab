# PathLab Studio

**Applications of Automata and Graph Theory in Computer Science**

An interactive lab for drawing graphs, designing finite automata and tracing algorithms. Step through a simulation or save the diagram as a PNG. Calculations run locally in the browser.

## Run

Open `index.html` in a browser. Keep the source folders together. For a single portable file open `offline/PathLab.html`.

To work in PyCharm, open this folder and run `run.py` with Python 3.9 or newer. The launcher rebuilds both portable copies and opens the editable page. It uses the Python standard library.

## Explore

| Section | Experiment |
| --- | --- |
| Graph builder | Draw a graph, set edge weights and run Dijkstra, BFS, DFS or Kruskal. |
| Path queries | Connect nodes with labels and check a route against a pattern. |
| Binary DFA | Check parity, draw a custom machine or edit its transition table. |
| Timed automata | Drag events on a timeline or add transitions with inclusive time limits. |
| Product size | Use a graph and DFA to compute the product bounds and search expression. |

### Try a DFA

Open **Binary DFA → Draw DFA**. Add two states, keep the alphabet `a b`, start at `q0` and mark `q1` as final. Fill in the table below, or draw each arrow with the Transition and Self-loop tools.

| State | a | b |
| --- | --- | --- |
| → q0 | q1 | q0 |
| ◎ q1 | q0 | q1 |

Check `bab` and then `abab`. The first string ends at q1 and is accepted. The second ends at q0 and is rejected. Use Reset and Step to trace each symbol. Drawings are held in memory. Export a PNG before refreshing.

## Build and test

Run these commands in the project directory. Node.js is only used by the optional algorithm tests.

```sh
python run.py --build-only
node tests/check.js
```

For static hosting upload the contents of `publish/` with `index.html` at the root. Rebuild after editing the source. The offline and hosting copies are generated from the same files.

## Source

| File | Purpose |
| --- | --- |
| index.html and style.css | Page structure and responsive design |
| settings.js | Default inputs and starting tab |
| graph.js and automata.js | Graph algorithms, query engine, parity and timing |
| drawing.js | SVG diagrams and PNG export |
| app.js | Navigation, forms, animation and results |
| studio.js | Drawing editor, custom DFA simulation and timed transitions |
| assets/fonts.css | Embedded fonts with SIL Open Font License notices |
