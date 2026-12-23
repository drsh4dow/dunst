import { readFile, writeFile } from "node:fs/promises";
import { readConfig } from "#src/client/config/index.ts";
import { z } from "zod";

const linkSchema = z.object({ id: z.string(), reachable: z.boolean(), url: z.string() });

type Link = z.infer<typeof linkSchema>;

let lastTurn: Promise<unknown> = Promise.resolve();

const inTurn = async <Result>(task: () => Promise<Result>): Promise<Result> => {
	const previous = lastTurn;

	const turn = async (): Promise<Result> => {
		await Promise.allSettled([previous]);

		return task();
	};

	const result = turn();

	lastTurn = result;

	const value = await result;

	return value;
};

const load = async (): Promise<Array<Link>> => {
	const { linksFile } = readConfig();

	try {
		return z.array(linkSchema).parse(JSON.parse(await readFile(linksFile, "utf8")));
	} catch (error) {
		if (z.object({ code: z.literal("ENOENT") }).safeParse(error).success) {
			return [];
		}

		throw error;
	}
};

const readLinks = async (): Promise<Array<Link>> => {
	const links = await inTurn(load);

	return links;
};

const addLink = async (draft: Readonly<Omit<Link, "id">>): Promise<Link> => {
	const link = { id: crypto.randomUUID(), reachable: draft.reachable, url: draft.url };

	await inTurn(async () => {
		await writeFile(readConfig().linksFile, JSON.stringify([...(await load()), link]));
	});

	return link;
};

export { addLink, readLinks, type Link };
