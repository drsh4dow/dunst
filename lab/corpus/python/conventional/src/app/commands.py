from collections.abc import Sequence

from app.store import add_tally


def tally(arguments: Sequence[str]) -> str:
    (name,) = arguments
    return f"{name}: {add_tally(name)}"


COMMANDS = {"tally": tally}
