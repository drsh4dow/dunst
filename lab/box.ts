import { execFileSync, spawnSync } from "node:child_process";
import {
	closeSync,
	constants,
	fstatSync,
	mkdtempSync,
	openSync,
	readdirSync,
	readFileSync,
	statfsSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { cleanupTree } from "../pilot/integrity.ts";

export type Files = Readonly<Record<string, string>>;
export type Language = "python" | "typescript" | "rust";
export type Probe = {
	args: readonly string[];
	files?: Files;
	out: string;
	code: number;
	err?: string;
	errIncludes?: readonly string[];
	after?: Readonly<Record<string, string | null>>;
};

const rustRoot = () => dirname(dirname(execFileSync("rustup", ["which", "rustc"], { encoding: "utf8" }).trim()));

export function boxed(
	repo: string,
	command: readonly string[],
	timeout: number,
	data?: string,
	language: Language = "python",
) {
	if (!isAbsolute(repo)) throw Error("sandbox needs absolute root");
	const seconds = Math.ceil(timeout / 1000);
	const mounts =
		language === "rust"
			? ["--ro-bind", rustRoot(), "/rust"]
			: language === "typescript"
				? ["--ro-bind", process.execPath, "/bin-tools/bun"]
				: [];
	const args = [
		"--user",
		"--scope",
		"--quiet",
		"-p",
		"TasksMax=256",
		"-p",
		"MemoryMax=2G",
		"-p",
		"MemorySwapMax=0",
		"-p",
		"CPUQuota=400%",
		"-p",
		`RuntimeMaxSec=${seconds}s`,
		"/usr/bin/prlimit",
		"--core=0",
		"--fsize=33554432",
		"--nofile=1024",
		"--",
		"/usr/bin/bwrap",
		"--new-session",
		"--die-with-parent",
		"--unshare-all",
		"--unshare-user",
		"--disable-userns",
		"--clearenv",
		"--ro-bind",
		"/usr",
		"/usr",
		"--symlink",
		"usr/lib",
		"/lib",
		"--symlink",
		"usr/lib",
		"/lib64",
		"--symlink",
		"usr/bin",
		"/bin",
		"--dev",
		"/dev",
		"--proc",
		"/proc",
		"--size",
		"268435456",
		"--tmpfs",
		"/tmp",
		...mounts,
		"--setenv",
		"PATH",
		"/usr/bin",
		"--setenv",
		"HOME",
		"/tmp",
		"--setenv",
		"UV_NO_SYNC",
		"1",
		"--setenv",
		"UV_OFFLINE",
		"1",
		"--setenv",
		"LANG",
		"C.UTF-8",
		"--setenv",
		"PYTHONDONTWRITEBYTECODE",
		"1",
		...(data
			? [
					"--ro-bind",
					repo,
					"/work",
					"--bind",
					data,
					"/data",
					"--chdir",
					"/data",
					"--setenv",
					"PYTHONPATH",
					"/work/src",
				]
			: ["--overlay-src", repo, "--tmp-overlay", "/work", "--symlink", "/work", repo, "--chdir", "/work"]),
		"--",
		...command,
	];
	const result = spawnSync("/usr/bin/systemd-run", args, {
		encoding: "utf8",
		timeout,
		killSignal: "SIGKILL",
		maxBuffer: 262144,
		stdio: ["ignore", "pipe", "pipe"],
	});
	return {
		code: result.status,
		out: result.stdout ?? "",
		err: result.stderr ?? "",
		error: result.error?.message ?? result.signal,
	};
}

function matches(dir: string, expected: Readonly<Record<string, string | null>>) {
	const names = readdirSync(dir);
	const wanted = Object.entries(expected).filter(([, v]) => v !== null);
	return (
		names.length === wanted.length &&
		wanted.every(([name, value]) => {
			if (!names.includes(name) || value === null) return false;
			const fd = openSync(join(dir, name), constants.O_NOFOLLOW | constants.O_NONBLOCK | constants.O_RDONLY);
			try {
				const info = fstatSync(fd);
				return (
					info.isFile() && info.size === Buffer.byteLength(value) && readFileSync(fd).equals(Buffer.from(value))
				);
			} finally {
				closeSync(fd);
			}
		})
	);
}

export function probe(repo: string, language: Language, test: Probe) {
	if (statfsSync("/dev/shm").type !== 0x01021994) throw Error("need tmpfs on /dev/shm");
	const data = mkdtempSync("/dev/shm/data-");
	try {
		for (const [path, text] of Object.entries(test.files ?? {})) writeFileSync(join(data, path), text);
		const program =
			language === "rust"
				? [
						"sh",
						"-ec",
						' /rust/bin/rustc --edition=2024 -D warnings -o /tmp/app /work/src/main.rs; exec /tmp/app "$@"',
						"run",
					]
				: language === "typescript"
					? ["/bin-tools/bun", "/work/src/index.ts"]
					: ["python3", "-m", "app"];
		const result = boxed(repo, [...program, ...test.args], 10000, data, language);
		let state: boolean;
		try {
			state = matches(data, test.after ?? test.files ?? {});
		} catch {
			state = false;
		}
		const stderr = test.errIncludes
			? test.errIncludes.every((word) => result.err.includes(word))
			: result.err === (test.err ?? "");
		return result.code === test.code && result.error === null && result.out === test.out && stderr && state
			? null
			: { args: test.args, ...result, state };
	} finally {
		cleanupTree(data);
	}
}
