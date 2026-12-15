import ast
import json
import keyword
import re
import sys
from graphlib import CycleError, TopologicalSorter

LAYOUT = re.compile(
    r"src/app/(?:__init__|__main__|registry|(?:features|client)/__init__|"
    r"primitives/\w+|(?:features|client|primitives)/\w+(?:/_\w+)+)\.py"
)


def module(path):
    return path[4:-3].removesuffix("/__init__").replace("/", ".")


def imports(node):
    if isinstance(node, ast.Import):
        for alias in node.names:
            yield alias.name
    if isinstance(node, ast.ImportFrom):
        for alias in node.names:
            yield "." * node.level + (node.module or "") + "." + alias.name


def dependencies(path, tree, errors):
    source = module(path)
    client = source.startswith("app.client.")
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Constant)
            and node.value == "tallies.txt"
            and not path.startswith("src/app/client/tallies/")
        ):
            errors.append(f"{path}: tallies.txt belongs to the tallies client")
        if not client and isinstance(node, ast.Call):
            name = getattr(node.func, "id", None) or getattr(node.func, "attr", None)
            if name in {"open", "read_text", "write_text", "read_bytes", "write_bytes"}:
                errors.append(f"{path}: file access belongs in a client")
        for target in imports(node):
            if target.startswith("."):
                errors.append(f"{path}: use absolute imports")
            if not client and target.split(".")[0] == "pathlib":
                errors.append(f"{path}: file access belongs in a client")
            if not target.startswith("app."):
                continue
            layer = target.split(".")[1]
            if (
                layer == "__main__"
                or (layer == "registry" and source != "app.__main__")
                or (
                    layer == "features"
                    and source != "app.registry"
                    and not source.startswith("app.features.")
                )
                or (layer == "client" and source.startswith("app.primitives"))
            ):
                errors.append(f"{path}: invalid dependency on {target}")
            owner, private, _ = target.partition("._")
            if private and source != owner and not source.startswith(owner + "."):
                errors.append(f"{path}: import through the edge of {owner}")
            yield target


def assignment(tree, name):
    for node in tree.body:
        if isinstance(node, ast.Assign):
            targets = node.targets
        elif isinstance(node, ast.AnnAssign):
            targets = [node.target]
        else:
            continue
        if any(
            isinstance(target, ast.Name) and target.id == name for target in targets
        ):
            return node.value
    return None


def exports_command(tree, feature):
    exports = assignment(tree, "__all__")
    return (
        isinstance(exports, (ast.Tuple, ast.List))
        and any(
            isinstance(item, ast.Constant) and item.value == "command"
            for item in exports.elts
        )
        and any(
            target == f"app.features.{feature}._command.command"
            for node in tree.body
            for target in imports(node)
        )
    )


def check(files):
    errors = []
    trees = {}
    features = set()
    for root in (
        "__main__.py",
        "features/__init__.py",
        "client/__init__.py",
        "primitives/__init__.py",
    ):
        if f"src/app/{root}" not in files:
            errors.append(f"src/app/{root}: missing module")
    for path, text in files.items():
        if not LAYOUT.fullmatch(path) or any(
            not part.isidentifier() or keyword.iskeyword(part)
            for part in path[:-3].split("/")
        ):
            errors.append(f"{path}: outside source layout or non-private inner module")
            continue
        edge = path.rsplit("/", 1)[0] + "/__init__.py"
        if edge not in files:
            errors.append(f"{path}: missing {edge}")
        if path.startswith("src/app/features/") and path.count("/") >= 4:
            features.add(path.split("/")[3])
        try:
            trees[module(path)] = ast.parse(text)
        except (SyntaxError, ValueError, RecursionError) as error:
            errors.append(f"{path}: {error}")

    names = sorted(features)
    entries = "".join(f"{name}.command," for name in names)
    expected = f"from app.features import {', '.join(names)}\nCOMMANDS = ({entries})"
    if (
        not names
        or "app.registry" not in trees
        or not ast.compare(trees["app.registry"], ast.parse(expected))
    ):
        errors.append(
            "src/app/registry.py: keep the registry in sync with the sorted features"
        )
    for name in names:
        edge = trees.get(f"app.features.{name}")
        body = trees.get(f"app.features.{name}._command")
        if not body or not assignment(body, "command"):
            errors.append(f"src/app/features/{name}/_command.py: define command")
        if not edge or not exports_command(edge, name):
            errors.append(
                f"src/app/features/{name}: re-export command from _command.py"
            )

    graph = TopologicalSorter()
    for path in files:
        source = module(path)
        if source not in trees:
            continue
        for target in dependencies(path, trees[source], errors):
            graph.add(source, target if target in trees else target.rpartition(".")[0])
    try:
        graph.prepare()
    except CycleError as error:
        errors.append(f"import cycle: {error.args[1]}")
    return errors


print(json.dumps(check(json.load(sys.stdin))))
