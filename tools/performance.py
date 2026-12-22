import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time


WEB_SUITES = {
    "test/Browser.test.ts": [
        "the browser bundles the API without the server, provider or agent",
        "Tailwind finds the Kit button's theme and disabled state",
    ],
    "test/Reserve.test.ts": [
        "Reserve button through the in-process API: human first",
        "Reserve button through the in-process API: assistant first",
        "Reserve button through the in-process API: anonymous first",
    ],
}

FULL_SUITES = {
    "packages/domain/Shop.test.ts": [
        "Domain.Verify proves no overselling and one unit consumed per reservation",
        "a second reservation emits no event and leaves the first reservation intact",
    ],
    "packages/server/Shop.test.ts": [
        "the private Worker API exposes only Reserve and requires its operator credential",
        "a caller cannot claim an identity or replay a receipt without a session",
        "the human wins and retrying returns the same receipt",
        "the scripted buyer can win the same unit",
        "concurrent attempts commit exactly one reservation",
    ],
    "test/Boundaries.test.ts": [
        "reject runtime crossings, session work at init and writes on a read-only client",
    ],
    **WEB_SUITES,
}

NON_WEB_SUITES = set(FULL_SUITES) - set(WEB_SUITES)


def git(cwd, *args):
    subprocess.run(["git", *args], cwd=cwd, check=True, stdout=subprocess.DEVNULL)


def parse_suites(text, task):
    prefix = f"{task}: "
    suites = {}
    current = None
    for line in text.splitlines():
        if line == f"{task}:":
            current = None
            continue
        if not line.startswith(prefix):
            continue
        body = line[len(prefix):]
        header = re.fullmatch(r"([^\s:]+\.test\.ts):", body)
        if header:
            current = header[1]
            suites.setdefault(current, [])
            continue
        passed = re.fullmatch(r"\(pass\) (.+) \[\d+(?:\.\d+)?m?s\]", body)
        if passed and current is not None:
            suites[current].append(passed[1])
            continue
        if not body.strip():
            current = None
    return suites


def parse_test_metrics(text, task):
    prefix = re.escape(f"{task}: ")
    summary = re.search(rf"^{prefix}Ran (\d+) tests across (\d+) files\.", text, re.MULTILINE)
    passed = re.search(rf"^{prefix}\s*(\d+) pass$", text, re.MULTILINE)
    failed = re.search(rf"^{prefix}\s*(\d+) fail$", text, re.MULTILINE)
    expects = re.search(rf"^{prefix}\s*(\d+) expect\(\) calls$", text, re.MULTILINE)
    return dict(
        tests=int(summary[1]) if summary else 0,
        files=int(summary[2]) if summary else 0,
        passed=int(passed[1]) if passed else 0,
        failed=int(failed[1]) if failed else 0,
        expects=int(expects[1]) if expects else 0,
        suites=parse_suites(text, task),
    )


def verify_suites(actual, expected, forbidden):
    for suite, names in expected.items():
        if sorted(actual.get(suite, [])) != sorted(names):
            return False
    return not any(suite in actual for suite in forbidden)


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
            tests=0, files=0, passed=0, failed=0, expects=0, suites={}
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
        if scenario == "dev":
            tests, files, expects = 5, 2, 11
            expected_suites, forbidden_suites = WEB_SUITES, NON_WEB_SUITES
        else:
            tests, files, expects = 13, 5, 33
            expected_suites, forbidden_suites = FULL_SUITES, set()
        valid = (
            job["planned"] == expected_plan
            and job["tests"] >= tests
            and job["files"] >= files
            and job["passed"] == job["tests"]
            and sum(len(names) for names in job["suites"].values()) == job["passed"]
            and job["failed"] == 0
            and job["expects"] >= expects
            and sorted(job["executed"]) == work
            and job["hits"] == hits
            and verify_suites(job["suites"], expected_suites, forbidden_suites)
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
