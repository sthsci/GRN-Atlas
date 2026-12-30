"""Export time traces, 2D/3D phase replays, and a synchronized oscillator view.

Run from the repository root with the plot extra installed:
    python python/examples/08_animations.py
    python python/examples/08_animations.py --style dark --duration 6 --fps 24
    python python/examples/08_animations.py --font STIXGeneral --font-size 11

Outputs go to outputs/animations (excluded from version control).
"""

import argparse
from pathlib import Path

import grnatlas as ga


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("outputs/animations"))
    parser.add_argument("--style", choices=("paper", "dark"), default="paper")
    parser.add_argument("--duration", type=float, default=8)
    parser.add_argument("--fps", type=int, default=25)
    parser.add_argument("--font", help="Font family, e.g. STIXGeneral or 'Times New Roman'")
    parser.add_argument("--font-size", type=float, help="Base font size in points")
    parser.add_argument(
        "--math-fontset", choices=("cm", "stix", "stixsans", "dejavuserif", "dejavusans")
    )
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)

    experiment = ga.preset("repressilator").with_settings(duration=60, dt=0.025)
    result = experiment.run()
    experiment.save(args.output / "repressilator.json")
    result.to_csv(args.output / "repressilator.csv")
    options = dict(
        time_range=(20, 60),
        trail=2,
        duration=args.duration,
        fps=args.fps,
        style=args.style,
        font=args.font,
        font_size=args.font_size,
        math_fontset=args.math_fontset,
        title="Repressilator · three-gene oscillator",
    )
    views = (
        ("timeseries", ()),
        ("phase", ("X", "Y")),
        ("phase3d", ("X", "Y", "Z")),
        ("dashboard", ("X", "Y", "Z")),
    )
    for name, states in views:
        movie = getattr(result.animate, name)(*states, **options)
        try:
            stem = args.output / (name + "-" + args.style)
            print(movie.save(stem.with_suffix(".gif")), flush=True)
            if name == "dashboard":
                print(movie.save(stem.with_suffix(".html")), flush=True)
                figure = movie.snapshot(46)
                figure.savefig(stem.with_suffix(".pdf"))
                figure.savefig(stem.with_suffix(".png"), dpi=300)
        finally:
            movie.close()


if __name__ == "__main__":
    main()
