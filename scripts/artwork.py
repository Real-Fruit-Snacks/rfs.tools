"""Render the rfs.tools horizon, README covers and share image with the RFS kit."""

import argparse
import importlib.util
import io
import json
import re
import sys
import tempfile
from math import sin
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parents[1]

# The page stacks these layers in this order. Only the sun, the glints and the birds
# move, so a browser slides finished pictures instead of redrawing the whole scene.
LAYERS = {
    "sky": '<rect x="-290" width="2320" height="501"',
    "sun": '<g class="sun">',
    "mist": '<g class="mist"',
    "birds": '<g class="birds"',
    "lake": '<rect y="500"',
    "glints": '<g class="water0">',
    "glints-late": '<g class="water1">',
    "ridges": '<path id="cliff0-0"',
}


def ridgeline(x0, x1, heights, rng):
    """A broken silhouette through fixed peaks, at the same detail as the original."""

    def segment(x, y, end, level):
        if end - x < 4:
            yield x, y
            return
        mid = (x + end) // 2
        v = (y + level) / 2 + rng.uniform(-1, 1) * min(20, 0.09 * (end - x))
        yield from segment(x, y, mid, v)
        yield from segment(mid, v, end, level)

    anchors = [
        round(x0 + i * (x1 - x0) / (len(heights) - 1)) for i in range(len(heights))
    ]
    return [
        point
        for a, b, y, level in zip(anchors, anchors[1:], heights, heights[1:])
        for point in segment(a, y, b, level)
    ] + [(x1, heights[-1])]


def detail(points, layer, color, rng):
    """Continue the lit rock, elevation lines and trees onto the outer slopes."""
    side = 1 if points[0][0] <= 0 else -1
    rock, trees = [], []
    for x, y in points[:: 4 if layer < 4 else 16]:
        dx = side * rng.randint(13, 98)
        rock.append(
            f'<path d="M{x} {y - 2:.1f}l{dx} {abs(dx) + rng.randrange(4, 50)} '
            f'{-side * rng.randrange(5, 40)} -23Z" fill="#9FD2FF" opacity="{rng.uniform(0.035, 0.2):.2f}"/>'
        )
    for step in range(1, 13 if layer < 4 else 5):
        trace = " ".join(
            f"{x},{y + step * 8 + 6 * sin(x * 0.015 + step * 0.18):.1f}"
            for x, y in points[::5]
        )
        rock.append(
            f'<path d="M{trace}" stroke="#B5DFFF" opacity=".15" fill="none" stroke-width="1.15"/>'
        )
    if layer >= 4:
        for x, y in points[:-1]:
            height = rng.randint(9, 52 if layer == 4 else 119)
            trees.append(
                f'<use href="#fir" transform="translate({x} {y + 4:.1f}) '
                f'scale({height / 100:.2f})" fill="{color}"/>'
            )
    return "".join(rock), "".join(trees)


def panorama(scene):
    """Widen the view around the reflection axis at x=870. Never stretch the sun."""
    # Keep the light sky continuous with the type area above the page artwork.
    scene = scene.replace('stop-color="#84BFE1"', 'stop-color="#BADCF2"', 1)
    # Reflect both edges of each east-facing facet. Otherwise the ice reads
    # as blocks on the slopes when the scene fills a wide display.
    scene = re.sub(r'(l-\d+ \d+ )-(\d+ -23Z" fill="#9FD2FF")', r"\g<1>\2", scene)
    rng = Random(871)
    left = [
        [234, 197, 253, 263, 200, 281],
        [187, 241, 264, 230, 243],
        [263, 216, 140, 197, 239, 220],
        [220, 193, 262, 282, 259, 202],
        [284, 340, 301, 341, 321],
        [435, 481, 506, 485, 460],
    ]
    right = [
        [252, 215, 279, 261, 188, 241, 201],
        [230, 246, 212, 249, 262, 208],
        [255, 271, 227, 162, 242, 205, 144],
        [264, 285, 249, 195, 230, 268],
        [347, 357, 314, 293, 364],
        [478, 423, 472, 459, 413, 382],
    ]
    scene = scene.replace(
        'width="1600" height="800" viewBox="0 0 1600 800"',
        'width="2320" height="800" viewBox="-290 0 2320 800"',
    )
    scene = scene.replace('width="1600"', 'x="-290" width="2320"')
    scene = scene.replace(
        "</defs>",
        '<path id="fir" d="M0-100 8-69 4-71 13-47 7-50 17-24 '
        '10-26 20 0H-20L-10-27-17-24-7-50-12-46-4-72-8-69Z"/></defs>',
    )
    stars = "".join(
        f'<circle cx="{rng.randrange(a, b)}" cy="{rng.randrange(255)}" '
        f'r="{rng.choice([0.8, 1, 1.4])}" opacity="{rng.uniform(0.34, 0.8):.2f}"/>'
        for a, b in [(-290, 0), (1600, 2030)]
        for _ in range(28)
    )
    star_group = '<g class="stars" fill="#e1f5ff">'
    scene = scene.replace(star_group, star_group + stars)

    cliffs = re.findall(
        r'<path id="(cliff(\d)-\d+)" d="([^"]+)" fill="([^"]+)"/>', scene
    )
    if len(cliffs) != 10:
        raise ValueError("Check the ridgelines in the brand source")
    for key, depth, path, color in cliffs:
        layer = int(depth)
        line, bottom = path[1:].split("L")
        level = bottom.split("H")[0].split()[-1]
        first, last = line.split()[0], line.split()[-1]
        x0, y0 = first.split(",")
        x1, y1 = last.split(",")
        ridge, forest = [], []
        extensions = []
        if x0 == "0":
            points = ridgeline(-290, 0, [*left[layer], float(y0)], rng)
            line = " ".join(f"{x},{y:.1f}" for x, y in points[:-1]) + " " + line
            x0 = -290
            extensions.append(points)
        if x1 == "1600":
            points = ridgeline(1600, 2030, [float(y1), *right[layer]], rng)
            line += " " + " ".join(f"{x},{y:.1f}" for x, y in points[1:])
            x1 = 2030
            extensions.append(points)
        for points in extensions:
            stone, trees = detail(points, layer, color, rng)
            ridge.append(stone)
            forest.append(trees)
        # The cliff, clip path and reflected silhouette share the same outline.
        scene = scene.replace(path, f"M{line}L{x1} {level}H{x0}Z")
        group = f'<g clip-path="url(#clip{key})">'
        scene = scene.replace(group, "".join(forest) + group + "".join(ridge))
    return scene


def webp(image, quality, size=None):
    from PIL import Image

    with Image.open(io.BytesIO(image)) as picture:
        if size:
            picture = picture.convert("RGBA").resize(
                (size, size), Image.Resampling.LANCZOS
            )
        output = io.BytesIO()
        picture.save(output, "WEBP", quality=quality, alpha_quality=90, method=6)
    return output.getvalue()


def layers(scene):
    """Split the landscape into still layers with one shared frame."""
    import resvg_py

    head, body = scene.removesuffix("</svg>").split("<defs>", 1)
    # The page hides these pictures from screen readers, so the label has no reader.
    head = re.sub(r' role="img" aria-label="[^"]*"', "", head)
    defs, body = body.split("</defs>", 1)
    body = body.strip()
    starts = [body.find(marker) for marker in LAYERS.values()]
    if starts[0] != 0 or starts != sorted(starts):
        raise ValueError("Check the order of the landscape in the brand source")
    parts = {
        name: body[start:end]
        for name, start, end in zip(LAYERS, starts, [*starts[1:], len(body)])
    }
    # Nothing in the lake layer covers the birds, so they can fly in front of it all.
    parts["lake"] = parts.pop("mist") + parts["lake"]
    for name, part in parts.items():
        used = "".join(
            match[0]
            for match in re.finditer(
                r'<(\w+)[^>]* id="([^"]+)"[^>]*(?:/>|>.*?</\1>)', defs
            )
            if f"#{match[2]}" in part
        )
        svg = head + (f"<defs>{used}</defs>\n" if used else "") + part + "</svg>"
        if name == "ridges":
            # Thousands of facets and trees weigh far more than a picture of them.
            still = resvg_py.svg_to_bytes(svg_string=svg, skip_system_fonts=True)
            yield name, "webp", webp(bytes(still), 85)
        else:
            yield name, "svg", (svg.rstrip() + "\n").encode()


def load_kit(brand):
    entry = brand / "tools/make-org-art.py"
    spec = importlib.util.spec_from_file_location("org_art", entry)
    kit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(kit)
    return kit


def render(brand):
    import resvg_py

    kit = load_kit(brand)
    settings = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf8"))
    config = {
        "name": settings["short_name"],
        "description": settings["description"],
        "kicker": "Built local-first",
        "panel": {"kind": "art", "file": "landscape.svg", "bleed": True},
    }
    # The header shows the portrait at 40 px. Keep the original for the next resize.
    portrait = (ROOT / "assets/rfs-avatar-dark-512.png").read_bytes()
    yield "assets/rfs-avatar-dark-128.webp", webp(portrait, 90, 128)
    with tempfile.TemporaryDirectory() as tmp:
        for theme in ("dark", "light"):
            scene = panorama(kit.afterglow.landscape(theme == "light"))
            for layer, extension, image in layers(scene.strip()):
                if layer == "birds":
                    # The flock is the same silhouette in both themes.
                    if theme == "dark":
                        yield "assets/hero/birds.svg", image
                    continue
                yield f"assets/hero/{layer}-{theme}.{extension}", image

            panel = kit.afterglow.crop(kit.afterglow.fragment(theme), 528, 448)
            Path(tmp, "landscape.svg").write_text(panel, encoding="utf8")
            svg = kit.mc.compose(config, theme, tmp)
            # Like the page, the README should remain still in reduced motion,
            # even if an image renderer ignores the parent page's preference.
            svg = svg.replace("<svg ", '<svg id="intro" ', 1)
            svg = re.sub(r"\.m(\d+)\{", r"#intro:target .m\1{", svg)
            if "#intro:target" not in svg:
                raise ValueError(
                    "Check the README animation selectors in the brand kit"
                )
            yield f"docs/assets/cover-{theme}.svg", (svg.rstrip() + "\n").encode()
            still = resvg_py.svg_to_bytes(svg_string=svg, skip_system_fonts=True)
            yield f"docs/assets/cover-{theme}.png", bytes(still)
            if theme == "dark":
                social = kit.mc.compose(config, theme, tmp, social=True)
                png = resvg_py.svg_to_bytes(svg_string=social, skip_system_fonts=True)
                yield "assets/og.png", bytes(png)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("brand", type=Path, help="trusted local rfs-brand checkout")
    parser.add_argument(
        "--check", action="store_true", help="check the artwork without writing"
    )
    args = parser.parse_args()
    try:
        outputs = list(render(args.brand.resolve()))
        stale = []
        for name, binary in outputs:
            target = ROOT / name
            if args.check:
                if not target.is_file() or target.read_bytes() != binary:
                    stale.append(name)
                    print(f"[x] Rebuild {name}", file=sys.stderr)
                    continue
            else:
                target.parent.mkdir(exist_ok=True, parents=True)
                target.write_bytes(binary)
            print(f"[ok] {name} {'matches' if args.check else 'written'}")
        return int(bool(stale))
    except (OSError, KeyError, ValueError, ImportError, SystemExit) as error:
        print(f"[x] Artwork build failed. {error}", file=sys.stderr)
        print(
            "[i] Check the revision and dependencies in docs/SITE.md.", file=sys.stderr
        )
        return 1


if __name__ == "__main__":
    sys.exit(main())
