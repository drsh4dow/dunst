import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contribute } from "./index.ts";
import singleRequest from "./pi.ts";

const adapter = join(import.meta.dir, "pi.ts");

function fakePi(program: string, run: (root: string) => void) {
	const root = mkdtempSync(join(tmpdir(), "fake-pi-"));
	try {
		writeFileSync(join(root, "pi"), `#!/usr/bin/python3 -IS\n${program}`, { mode: 0o700 });
		run(root);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

test("Pi gets a private one-request project without tools or compaction, preserving the selected provider", () => {
	fakePi(
		`import json, os, sys
from pathlib import Path
settings = json.loads(Path('.pi/settings.json').read_text())
Path(os.environ['HOME'], 'call').write_text(json.dumps([sys.argv[1:], settings, sys.stdin.read()]))
message = dict(role='assistant', provider='fake', model='example', stopReason='stop',
    content=[dict(type='text', text='{}')])
print(json.dumps(dict(type='message_end', message=message)))`,
		(root) => {
			const extension = join(root, "example.ts");
			const run = spawnSync(process.execPath, [adapter, "fake/example", "low"], {
				cwd: root,
				env: { PATH: root, HOME: root, TMPDIR: root, MODEL_PROVIDER_EXTENSION: extension },
				input: "prompt",
				encoding: "utf8",
			});
			expect(run.status, run.stderr).toBe(0);
			expect(JSON.parse(run.stdout)).toMatchObject({ model: "fake/example", text: "{}" });
			const [args, settings, prompt] = JSON.parse(readFileSync(join(root, "call"), "utf8"));
			expect(prompt).toBe("prompt");
			for (const flag of ["--no-tools", "--no-mcp", "--no-extensions", "--no-session", "--approve"])
				expect(args).toContain(flag);
			expect(args[args.indexOf("-e") + 1]).toBe(extension);
			expect(args[args.lastIndexOf("-e") + 1]).toBe(adapter);
			expect(args[args.indexOf("--model") + 1]).toBe("fake/example");
			expect(args[args.indexOf("--thinking") + 1]).toBe("low");
			expect(settings).toMatchObject({
				retry: { enabled: false, maxRetries: 0, provider: { maxRetries: 0 } },
				compaction: { enabled: false },
				transport: "sse",
			});
			expect(readdirSync(root).toSorted()).toEqual(["call", "pi"]);
		},
	);
});

test("an unsolicited tool call cannot trigger another provider request", () => {
	let sent = 0;
	singleRequest({
		on(event, beforeRequest) {
			expect(event).toBe("before_provider_request");
			for (let i = 0; i < 3; i++) {
				const controller = new AbortController();
				beforeRequest({}, controller);
				if (!controller.signal.aborted) sent++;
			}
		},
	});
	expect(sent).toBe(1);
});

test("the assignment deadline kills and reaps Pi and its detached descendants", () => {
	fakePi(
		`import os, signal, time
from pathlib import Path
signal.signal(signal.SIGTERM, signal.SIG_IGN)
if not os.fork():
    os.setsid()
    Path(os.environ['HOME'], 'pids').write_text(f'{os.getppid()} {os.getpid()}')
time.sleep(2)`,
		(root) => {
			const result = contribute({
				model: {
					command: [
						"/usr/bin/env",
						"-i",
						`PATH=${root}`,
						`HOME=${root}`,
						`TMPDIR=${root}`,
						process.execPath,
						adapter,
					],
					id: "fake/example",
					thinking: "off",
				},
				language: "python",
				files: {},
				prompt: "sample",
				instructions: "",
				budget: { ms: 400, turns: 2 },
				check: () => {
					throw Error("unexpected submission");
				},
			});
			expect(result.failure).toBe("timeout");
			expect(result.turns).toHaveLength(0);
			expect(result.durationMs).toBeLessThan(1500);
			const pids = readFileSync(join(root, "pids"), "utf8").split(" ");
			for (const pid of pids) expect(() => process.kill(Number(pid), 0)).toThrow(/ESRCH|no such process/i);
		},
	);
});
