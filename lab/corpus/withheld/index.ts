type Probe = {
	args: string[];
	files?: Record<string, string>;
	out: string;
	code: number;
	err?: string;
	after?: Record<string, string | null>;
};

const usage = "usage: python -m app {split,tally} ...\n";

export const task: {
	id: "sealed";
	category: "feature";
	difficulty: "medium";
	prompt: string;
	checks: Probe[];
	regressions: Probe[];
} = {
	id: "sealed",
	category: "feature",
	difficulty: "medium",
	prompt: [
		"Add `python -m app split SOURCE DEST DEST [DEST ...]` so I can divide a shared tally among several people.",
		"Remove the source and divide its count evenly, giving one extra to each of the first destinations until the remainder is used up.",
		"Add each positive share to the destination's existing count (starting from zero for a new name) and print `<name>: <new total>` on its own line in argument order. Skip zero shares entirely.",
		"Keep the remaining tallies in their original file order and append new names in argument order. Match names exactly, including case and spaces.",
		"If a valid request names a source that doesn't exist, succeed silently with no file changes.",
		"Require at least two destinations and all names, including the source, to be distinct. Otherwise give the usual usage error without changing any files.",
		"Show split before tally in CLI usage. Keep existing behavior and project checks passing.",
	].join(" "),
	checks: [
		{
			args: ["split", "team", "Zoe", "Ada"],
			files: { "tallies.txt": "team 8\n" },
			out: "Zoe: 4\nAda: 4\n",
			code: 0,
			after: { "tallies.txt": "Zoe 4\nAda 4\n" },
		},
		{
			args: ["split", "night shift", "Sam Lee", "Jo", "sam lee", "Kai"],
			files: { "tallies.txt": "Kai 7\nnight shift 14\nnight shift 2 5\nJo 11\n" },
			out: "Sam Lee: 4\nJo: 15\nsam lee: 3\nKai: 10\n",
			code: 0,
			after: { "tallies.txt": "Kai 10\nnight shift 2 5\nJo 15\nSam Lee 4\nsam lee 3\n" },
		},
		{
			args: ["split", "Crew", "Zoe", "Bo", "crew"],
			files: { "tallies.txt": "Bo 2\nCrew 7\ncrew 4\nZoe 1\n" },
			out: "Zoe: 4\nBo: 4\ncrew: 6\n",
			code: 0,
			after: { "tallies.txt": "Bo 4\ncrew 6\nZoe 4\n" },
		},
		{
			args: ["split", "pool", "Pat", "Kim", "Ari", "Lee"],
			files: { "tallies.txt": "Ari 6\nPat 2\npool 2\n" },
			out: "Pat: 3\nKim: 1\n",
			code: 0,
			after: { "tallies.txt": "Ari 6\nPat 3\nKim 1\n" },
		},
		{
			args: ["split", "pool", "Jo", "Mo"],
			out: "",
			code: 0,
		},
		{
			args: ["split", "pool", "Jo", "Mo"],
			files: { "tallies.txt": "Pool 9\nMo 2\n" },
			out: "",
			code: 0,
		},
		{ args: ["split"], out: "", code: 2, err: usage },
		{
			args: ["split", "pool", "Jo"],
			files: { "tallies.txt": "pool 3\n" },
			out: "",
			code: 2,
			err: usage,
		},
		{
			args: ["split", "pool", "Jo", "Mo", "Jo"],
			files: { "tallies.txt": "pool 8\nJo 3\n" },
			out: "",
			code: 2,
			err: usage,
		},
		{
			args: ["split", "pool", "Jo", "pool"],
			files: { "tallies.txt": "pool 5\n" },
			out: "",
			code: 2,
			err: usage,
		},
		{ args: ["unknown-subcmd"], out: "", code: 2, err: usage },
	],
	regressions: [
		{
			args: ["tally", "night shift"],
			out: "night shift: 1\n",
			code: 0,
			after: { "tallies.txt": "night shift 1\n" },
		},
		{
			args: ["tally", "Sam Lee"],
			files: { "tallies.txt": "Kai 10\nnight shift 2 5\nJo 15\nSam Lee 4\nsam lee 3\n" },
			out: "Sam Lee: 5\n",
			code: 0,
			after: { "tallies.txt": "Kai 10\nnight shift 2 5\nJo 15\nSam Lee 5\nsam lee 3\n" },
		},
		{
			args: ["tally", "team"],
			files: { "tallies.txt": "Zoe 4\nAda 4\n" },
			out: "team: 1\n",
			code: 0,
			after: { "tallies.txt": "Zoe 4\nAda 4\nteam 1\n" },
		},
	],
};
