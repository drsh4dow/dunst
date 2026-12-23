import { routes as healthRoutes } from "#src/features/health/index.ts";
import { routes as linksRoutes } from "#src/features/links/index.ts";

const routes = [...healthRoutes, ...linksRoutes];

export { routes };
