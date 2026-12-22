import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time


WEB_SUITES = {"test/Browser.test.ts": 2, "test/Reserve.test.ts": 3}
FULL_SUITES = {
    **WEB_SUITES,
    "packages/domain/Shop.test.ts": 2,
    "packages/server/Shop.test.ts": 5,
    "test/Boundaries.test.ts": 1,
}


def git(cwd, *args):
    subprocess.run(["git", *args], cwd=cwd, check=True, stdout=subprocess.DEVNULL)


def parse_test_metrics(text, task):
    prefix = f"{task}: "
    suites = {}
    current = None
    counts = {}
    tests = files = 0
    for line in text.splitlines():
        if not line.startswith(prefix):
            continue
        body = line[len(prefix):].strip()
        if header := re.fullmatch(r"(\S+\.test\.ts):", body.removeprefix("::group::")):
            current = header[1]
            suites[current] = 0
        elif current and body.startswith("(pass) "):
            suites[current] += 1
        elif count := re.fullmatch(r"(\d+) (pass|fail|skip|expect\(\) calls)", body):
            counts[count[2]] = int(count[1])
        elif summary := re.match(r"Ran (\d+) tests across (\d+) files", body):
            tests, files = int(summary[1]), int(summary[2])
        elif not body:
            current = None
    return dict(
        tests=tests,
        files=files,
        passed=counts.get("pass", 0),
        failed=counts.get("fail"),
        skipped=counts.get("skip", 0),
        expects=counts.get("expect() calls", 0),
        suites=suites,
    )


def sample(out, scenario, runs):
    jobs = []
    start = time.monotonic()
    for i, (cwd, command) in enumerate(runs):
        log = out / f"{scenario}-{i}.log"
        with log.open("xb") as stream:
            process = subprocess.Popen(command, cwd=cwd, stdout=stream, stderr=subprocess.STDOUT)
        jobs.append((process, command, log))
    suite_task = "native-edit" if scenario == "dev" else "native-test"
    observations = []
    for process, command, log in jobs:
        _, status, usage = os.wait4(process.pid, 0)
        process.returncode = os.waitstatus_to_exitcode(status)
        text = log.read_text(errors="replace")
        planned = re.search(r"^(?:check|check:cold|dev|gates): (.+)$", text, re.MULTILINE)
        hits = re.findall(r"([^\s:]+): cache hit", text)
        executed = re.findall(r"([^\s:]+): cache (?:miss|bypass)", text)
        metrics = parse_test_metrics(text, suite_task) if not scenario.endswith("prepare") else dict(
            tests=0, files=0, passed=0, failed=0, skipped=0, expects=0, suites={}
        )
        observations.append(dict(
            command=command,
            log=log.name,
            exit=process.returncode,
            cpu_s=usage.ru_utime + usage.ru_stime,
            max_rss_kib=usage.ru_maxrss,
            installs=len(re.findall(r"\d+ packages installed", text)),
            planned=planned[1].split() if planned else [],
            hits=hits,
            executed=executed,
            **metrics,
        ))
    row = dict(scenario=scenario, wall_s=time.monotonic() - start, jobs=observations)
    print(json.dumps(row), flush=True)
    with (out / "results.jsonl").open("a") as stream:
        print(json.dumps(row), file=stream)
    for job in observations:
        if job["exit"] or (scenario.endswith("prepare") and not job["installs"]):
            sys.exit(f"failed {scenario}: {out / job['log']}")
        if scenario.endswith("prepare"):
            continue
        warm = scenario in {"second-worktree", "unchanged", "concurrent", "dev", "dev-shared"}
        expected_plan = ["//#typecheck", "//#boundaries", f"//#{suite_task}"]
        work = ["boundaries", suite_task] if warm else ["boundaries", suite_task, "typecheck"]
        hits = ["typecheck"] if warm else []
        required = WEB_SUITES if scenario == "dev" else FULL_SUITES
        suites = job["suites"]
        extra = suites.keys() - required.keys()
        valid = (
            job["planned"] == expected_plan
            and sorted(job["executed"]) == work
            and job["hits"] == hits
            and job["failed"] == job["skipped"] == 0
            and job["tests"] == job["passed"] == sum(suites.values())
            and job["files"] == len(suites)
            and all(suites.get(path, 0) >= minimum for path, minimum in required.items())
            and (scenario != "dev" or all(path.startswith("packages/web/") for path in extra))
        )
        if not valid:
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
        dev_name = "dev" if label == "function" else "dev-shared"
        sample(out, dev_name, [(two, ["bun", "run", "dev"])])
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
