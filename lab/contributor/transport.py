import ctypes
import os
import signal
import sys
from pathlib import Path

PR_SET_CHILD_SUBREAPER = 36
children = Path(f"/proc/self/task/{os.getpid()}/children")


def deadline(*_):
    raise SystemExit(124)


def reap_tree():
    while pids := children.read_text().split():
        for pid in pids:
            os.kill(int(pid), signal.SIGKILL)
        for pid in pids:
            os.waitpid(int(pid), 0)


if ctypes.CDLL(None, use_errno=True).prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0):
    raise OSError(ctypes.get_errno(), "cannot supervise adapter children")
if not children.is_file():
    raise RuntimeError("adapter supervision requires Linux procfs children")
signal.signal(signal.SIGTERM, deadline)
try:
    adapter = os.posix_spawnp(sys.argv[1], sys.argv[1:], os.environ)
    _, status = os.waitpid(adapter, 0)
    sys.exit(os.waitstatus_to_exitcode(status))
finally:
    signal.signal(signal.SIGTERM, signal.SIG_IGN)
    reap_tree()
