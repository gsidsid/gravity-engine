"""Create a working engine module, or remove one that is still as generated."""

import argparse
import json
import sys

from tools import scaffold


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog="python3 -m tools.scaffold",
        description=__doc__,
        epilog="Without --write, both commands only show what they would do.",
    )
    actions = parser.add_subparsers(dest="action", required=True)
    new = actions.add_parser("new", help="create crates/NAME and register it")
    new.add_argument("name", help="lower-case words joined by hyphens, like fuel-depot")
    new.add_argument(
        "--summary",
        default="A working starting point for a new engine module.",
        help="one plain sentence for the package, profile, guide and module map",
    )
    new.add_argument(
        "--work-package",
        default="G04",
        metavar="G04",
        help="work package that the module's checks count toward",
    )
    old = actions.add_parser("remove", help="remove an unmodified generated module")
    old.add_argument("name")
    for action in (new, old):
        action.add_argument("--write", action="store_true", help="make the changes")
        action.add_argument(
            "--json", action="store_true", help="print the plan as JSON"
        )
    args = parser.parse_args(argv)
    root, name = scaffold.ROOT, args.name
    waiting = None if args.write else scaffold.pending(root)
    try:
        if args.action == "new":
            act = scaffold.create if args.write else scaffold.plan_new
            plan = act(root, name, args.summary, args.work_package)
        else:
            act = scaffold.remove if args.write else scaffold.plan_remove
            plan = act(root, name)
        if not args.write:
            plan["patch"] = scaffold.preview(root, plan)
    except scaffold.Interrupted as signal:
        print(f"Interrupted by {signal}. Nothing was left behind.", file=sys.stderr)
        return 130
    except (scaffold.Refused, OSError) as error:
        print(f"Refused: {error}", file=sys.stderr)
        if waiting:
            print(
                f"A run for {waiting} is unfinished. If it is no longer running, "
                "the next --write undoes it first.",
                file=sys.stderr,
            )
        return 2
    if args.json:
        plan.update(written=args.write, unfinished=waiting)
        print(json.dumps(plan, indent=2))
        return 0
    verb = {"create": "Create", "remove": "Remove"}[plan["action"]]
    if args.write:
        verb += "d"
    if plan.get("recovered"):
        print(f"First undid an unfinished run for {plan['recovered']}.\n")
    print(f"{verb} {len(plan['files'])} files:")
    for path in plan["files"]:
        print(f"  {path}")
    print(
        f"\n{'Edited' if args.write else 'Edit'} {len(plan['entries'])} shared files:"
    )
    for path in plan["entries"]:
        print(f"  {path}")
    if not args.write:
        print(f"\n{plan['patch']}")
        if waiting:
            print(
                f"A run for {waiting} is unfinished. The next --write undoes it first."
            )
        print("Nothing was written. Add --write to make these changes.")
    elif args.action == "new":
        print(
            "\nNext:\n"
            f"  python3 tools/repository.py\n"
            f"  python3 -m tools.profile_audit\n"
            f"  ./gravity check -p {name}\n"
            f"  ./gravity run-scenario --profile {name}\n"
            f"Then follow docs/{name}.md to make it yours."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
