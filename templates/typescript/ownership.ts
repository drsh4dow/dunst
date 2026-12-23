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

const exemptions: ReadonlyArray<Exemption> = [];

export { effect, exemptions, owners, type Owner };
