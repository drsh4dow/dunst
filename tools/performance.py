import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time


def git(cwd, *args):
    subprocess.run(["git", *args], cwd=cwd, check=True, stdout=subprocess.DEVNULL)


def sample(out, scenario, runs):
    jobs = []
    start = time.monotonic()
    for i, (cwd, command) in enumerate(runs):
        log = out / f"{scenario}-{i}.log"
        with log.open("xb") as stream:
            process = subprocess.Popen(command, cwd=cwd, stdout=stream, stderr=subprocess.STDOUT)
        jobs.append((process, command, log))
    observations = []
    for process, command, log in jobs:
        _, status, usage = os.wait4(process.pid, 0)
        process.returncode = os.waitstatus_to_exitcode(status)
        text = log.read_text(errors="replace")
        summary = re.search(r"Ran (\d+) tests across (\d+) files", text)
        hits = re.findall(r"([^\s:]+): cache hit", text)
        executed = re.findall(r"([^\s:]+): cache (?:miss|bypass)", text)
        observations.append(dict(command=command, log=log.name, exit=process.returncode,
                                 cpu_s=usage.ru_utime + usage.ru_stime, max_rss_kib=usage.ru_maxrss,
                                 installs=len(re.findall(r"\d+ packages installed", text)), hits=hits,
                                 executed=executed, tests=int(summary[1]) if summary else 0,
                                 files=int(summary[2]) if summary else 0))
    row = dict(scenario=scenario, wall_s=time.monotonic() - start, jobs=observations)
    print(json.dumps(row), flush=True)
    with (out / "results.jsonl").open("a") as stream:
        print(json.dumps(row), file=stream)
    for job in observations:
        if job["exit"] or (scenario.endswith("prepare") and not job["installs"]):
            sys.exit(f"failed {scenario}: {out / job['log']}")
        if scenario.endswith("prepare"):
            continue
        warm = scenario in {"second-worktree", "unchanged", "concurrent", "dev"}
        work = ["boundaries", "native-test"] if warm else ["boundaries", "native-test", "typecheck"]
        hits = ["typecheck"] if warm else []
        tests, files = 13, 5
        if scenario == "dev":
            work = ["boundaries", "native-edit"]
            tests, files = 12, 4
        if job["tests"] < tests or job["files"] < files or sorted(job["executed"]) != work or job["hits"] != hits:
            sys.exit(f"coverage or reuse changed: {out / job['log']}")


def experiment(src, base, out):
    one, two = base / "one", base / "two"
    shutil.copytree(src, one, ignore=shutil.ignore_patterns("node_modules", ".git", ".turbo", ".dunst"))
    git(one, "init", "-q")
    git(one, "add", ".")
    git(one, "-c", "user.name=Dunst", "-c", "user.email=test@example.org", "commit", "-qm", "example")
    git(one, "worktree", "add", "--detach", "-q", str(two))
    public = ["bun", "run", "check"]
    prepare = ["sh", "tools/prepare.sh"]
    sample(out, "first-prepare", [(one, prepare)])
    sample(out, "first-check", [(one, public)])
    sample(out, "offline-prepare", [(two, [*prepare, "--offline"])])
    sample(out, "second-worktree", [(two, public)])
    sample(out, "unchanged", [(two, public)])
    for label, file, original, changed in (
        ("function", "web/Reserve.ts", "(_, { status }) => status,", "(_, { status }) => String(status),"),
        ("shared", "domain/Shop.model.ts", "stock.remaining === 0", "0 === stock.remaining"),
    ):
        path = two / "packages" / file
        code = path.read_text()
        if code.count(original) != 1:
            sys.exit(f"review the edit in {path}")
        path.write_text(code.replace(original, changed))
        sample(out, label, [(two, public)])
        if label == "function":
            sample(out, "dev", [(two, ["bun", "run", "dev"])])
        path.write_text(code)
    sample(out, "concurrent", [(one, public), (two, public)])
    sample(out, "cold", [(two, ["bun", "run", "check:cold"])])


if __name__ == "__main__":
    if sys.platform != "linux":
        sys.exit("This workflow requires Linux wait4 RSS units")
    if len(sys.argv) != 3:
        sys.exit("usage: python3 tools/performance.py examples/alchemy <new-output-directory>")
    source, destination = (Path(arg).resolve() for arg in sys.argv[1:])
    destination.mkdir(parents=True)
    os.environ.update(TURBO_TELEMETRY_DISABLED="1", DUNST_BASE="HEAD",
                      RAYON_NUM_THREADS="2", GOMAXPROCS="2", NO_COLOR="1")
    with tempfile.TemporaryDirectory() as scratch:
        experiment(source, Path(scratch), destination)
