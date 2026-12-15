from hashlib import sha1
import io
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]


def git(*args, data=b""):
    return subprocess.check_output(
        ["git", "--git-dir", ROOT / ".git", "--no-replace-objects", *args],
        input=data,
        cwd=ROOT,
        env={"PATH": os.environ["PATH"], "GIT_ALLOW_PROTOCOL": "", "GIT_NO_LAZY_FETCH": "1"},
    )


def release(sha):
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        sys.exit("expected a full lowercase Git commit SHA")
    commit = git("cat-file", "--batch-check=%(objectname) %(objecttype)", data=f"{sha}\n".encode())
    if commit != f"{sha} commit\n".encode():
        sys.exit(f"not a local commit in {ROOT}: {sha}")
    files = {}
    for entry in git("ls-tree", "-rz", sha).split(b"\0")[:-1]:
        meta, name = entry.split(b"\t", 1)
        mode, _, oid = meta.split()
        path = Path(os.fsdecode(name))
        if mode not in (b"100644", b"100755") or path.is_absolute() or ".." in path.parts:
            sys.exit(f"unsupported release entry: {entry!r}")
        files[path] = (int(mode, 8), oid)
    if Path("scripts/kit.ts") not in files:
        sys.exit(f"no Dunst kit in {sha}")
    return files


def materialize(root, files):
    requests = b"".join(oid + b"\n" for _, oid in files.values())
    blobs = io.BytesIO(git("cat-file", "--batch", data=requests))
    for path, (mode, oid) in files.items():
        header = blobs.readline().split()
        if header[:2] != [oid, b"blob"]:
            sys.exit(f"missing release blob for {path}")
        target = root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("xb") as output:
            output.write(blobs.read(int(header[2])))
        target.chmod(stat.S_IMODE(mode))
        if blobs.read(1) != b"\n":
            sys.exit(f"incomplete release blob for {path}")


def verify(root, files):
    expected = set(files) | {parent for path in files for parent in path.parents}
    pending = [Path(".")]
    while pending:
        path = pending.pop()
        target = root / path
        info = target.lstat()
        if path not in expected:
            sys.exit(f"unexpected snapshot entry: {target}")
        expected.remove(path)
        if path not in files:
            if info.st_mode != stat.S_IFDIR | 0o755:
                sys.exit(f"invalid snapshot directory: {target}")
            pending.extend(path / name for name in os.listdir(target))
            continue
        mode, oid = files[path]
        if info.st_mode != mode or info.st_nlink != 1:
            sys.exit(f"invalid snapshot file: {target}")
        digest = sha1(f"blob {info.st_size}\0".encode() + target.read_bytes())
        if digest.hexdigest().encode() != oid:
            sys.exit(f"modified snapshot file: {target}")
    if expected:
        sys.exit(f"missing snapshot entry: {root / min(expected)}")


def install(sha, cache):
    files = release(sha)
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    if cache.is_symlink():
        sys.exit(f"cache cannot be a symbolic link: {cache}")
    dest = cache.resolve(strict=True) / sha
    if "\n" in str(dest):
        sys.exit("cache path cannot contain a newline")
    if not os.path.lexists(dest):
        with TemporaryDirectory(dir=dest.parent) as stage:
            tree = Path(stage) / "tree"
            materialize(tree, files)
            verify(tree, files)
            try:
                tree.rename(dest)
            except OSError:
                if not os.path.lexists(dest):
                    raise
    verify(dest, files)
    print(dest)


if len(sys.argv) != 3 or not sys.argv[2]:
    sys.exit("usage: sh scripts/install.sh <full-commit-sha> <cache-dir>")
os.umask(0o022)
try:
    install(sys.argv[1], Path(sys.argv[2]))
except (OSError, subprocess.CalledProcessError) as error:
    sys.exit(f"Dunst install failed: {error}")
