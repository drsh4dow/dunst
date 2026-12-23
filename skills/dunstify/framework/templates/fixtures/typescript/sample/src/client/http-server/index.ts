import { createAdaptorServer } from "@hono/node-server";
import { once } from "node:events";
import { z } from "zod";

type Method = "GET" | "POST";

type RouteRequest = Readonly<Pick<Request, "json" | "method" | "text" | "url">>;

interface Route {
	readonly handle: (request: RouteRequest) => Promise<Response> | Response;
	readonly method: Method;
	readonly path: string;
}

interface ServerOptions {
	readonly port: number;
	readonly routes: ReadonlyArray<Route>;
}

const notFound = 404;

interface RunningServer {
	readonly port: number;
	readonly stop: () => Promise<void>;
}

const startServer = async ({ port, routes }: ServerOptions): Promise<RunningServer> => {
	const handlers = new Map(routes.map((route) => [`${route.method} ${route.path}`, route.handle]));

	if (handlers.size !== routes.length) {
		throw new Error("Two routes share one method and path.");
	}

	const server = createAdaptorServer({
		fetch: async (request: RouteRequest) => {
			const handle = handlers.get(`${request.method} ${new URL(request.url).pathname}`);

			if (!handle) {
				return new Response("not found", { status: notFound });
			}

			const response = await handle(request);

			return response;
		},
	});

	server.listen(port);
	await once(server, "listening");

	const address = z.object({ port: z.number() }).parse(server.address());

	return {
		port: address.port,
		stop: async (): Promise<void> => {
			server.close();
			await once(server, "close");
		},
	};
};

export { startServer, type Route, type RouteRequest };
