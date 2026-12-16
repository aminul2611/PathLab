"""Optional launcher for PyCharm. Uses only the Python standard library."""

from pathlib import Path
import argparse
import webbrowser

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "offline" / "PathLab.html"


def read(filename):
    return (ROOT / filename).read_text(encoding="utf-8-sig")


def replace_section(page, name, content):
    start = f"<!-- {name}:start -->"
    end = f"<!-- {name}:end -->"
    if page.count(start) != 1 or page.count(end) != 1:
        raise ValueError(f"Missing or repeated {name} markers in index.html")
    before, rest = page.split(start)
    _, after = rest.split(end)
    return before + content + after


def build():
    """Inline all CSS, fonts and JavaScript to make one portable HTML file."""
    html = read("index.html")
    css = read("style.css") + "\n" + read("assets/fonts.css")
    js = "\n\n".join(read(name) for name in ("settings.js", "automata.js", "graph.js", "drawing.js", "app.js", "studio.js"))
    html = replace_section(html, "styles", f'<style id="design">\n{css}\n</style>')
    html = replace_section(html, "scripts", f'<script id="engine">\n{js}\n</script>')
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(html, encoding="utf-8")
    # Ready to drag into Cloudflare without renaming or nesting files.
    site = ROOT / "publish" / "index.html"
    site.parent.mkdir(exist_ok=True)
    site.write_bytes(OUTPUT.read_bytes())
    print("Upload this folder to Cloudflare:", site.parent)
    return OUTPUT


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build and open the PathLab offline demo.")
    parser.add_argument("--build-only", action="store_true", help="Build without opening a browser.")
    args = parser.parse_args()
    output = build()
    print("Offline copy created at", output)
    if not args.build_only:
        # Open the editable project, so refreshing shows changes immediately.
        if not webbrowser.open((ROOT / "index.html").as_uri()):
            print("Open index.html in your browser.")
