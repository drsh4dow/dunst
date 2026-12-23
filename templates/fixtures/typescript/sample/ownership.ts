type Owner = "config" | "fetch" | "server" | "store";

interface Exemption {
	readonly approvedBy: string;
	readonly file: string;
	readonly owners: ReadonlyArray<Owner>;
	readonly offs: ReadonlyArray<string>;
	readonly reason: string;
}

const effect = false;

const owners: Readonly<Record<Owner, { readonly client: string; readonly use: string }>> = {
	config: { client: "config", use: "<fill-config-function>" },
	fetch: { client: "<fill-fetch-owner>", use: "<fill-fetch-function>" },
	server: { client: "<fill-server-owner>", use: "<fill-server-function>" },
	store: { client: "<fill-store-owner>", use: "<fill-store-functions>" },
};

const exemptions: ReadonlyArray<Exemption> = [
	{
		approvedBy: "links-api sample maintainer",
		file: "src/links-api.test.ts",
		offs: [],
		owners: ["fetch", "config", "store"],
		reason: "The test sets LINKS_FILE and drives real HTTP until <fill-until>",
	},
	{
		approvedBy: "links-api sample maintainer",
		file: "src/client/links-store/index.ts",
		offs: ["eslint/sort-keys"],
		owners: ["store"],
		reason: "links.json retains its on-disk key order until <fill-until>",
	},
];

export { effect, exemptions, owners, type Owner };
