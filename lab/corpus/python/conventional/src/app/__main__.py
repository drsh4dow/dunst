import sys

from app.commands import COMMANDS

USAGE_EXIT = 2


def main(arguments: list[str]) -> int:
    match arguments:
        case [name, *rest] if name in COMMANDS:
            _ = sys.stdout.write(f"{COMMANDS[name](rest)}\n")
            return 0
        case _:
            _ = sys.stderr.write(f"usage: python -m app {{{','.join(COMMANDS)}}} ...\n")
            return USAGE_EXIT


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
