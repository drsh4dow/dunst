import * as AI from "@alchemy.run/ai";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ShopApi } from "../domain/Shop.api.ts";
import { CurrentActor, Session, Shop, Unauthorized } from "../domain/Shop.model.ts";

export class Buyer extends AI.Process<Buyer>()("Buyer", {}) {}

export function makeShop() {
	const human = `Bearer ${crypto.randomUUID()}`;
	const assistant = `Bearer ${crypto.randomUUID()}`;
	const sessions = Layer.succeed(Session, (effect, { headers }) => {
		switch (headers["authorization"]) {
			case human:
				return Effect.provideService(effect, CurrentActor, "human");
			case assistant:
				return Effect.provideService(effect, CurrentActor, "assistant");
			default:
				return Effect.fail(new Unauthorized());
		}
	});
	const stock = Shop.layer(Layer.empty).pipe(Layer.provide(Domain.InMemory));
	const api = ShopApi.layerClientInProcess.pipe(Layer.provideMerge(Layer.merge(stock, sessions)));
	const buyer = AI.scripted(
		Buyer,
		Effect.map(
			ShopApi.Client,
			(client) => () =>
				client.Reserve({ sku: "last" }, { headers: { authorization: assistant } }).pipe(
					Effect.as("Reserved"),
					Effect.catchTag("SoldOut", () => Effect.succeed("SoldOut")),
					Effect.orDie,
				),
		),
	);
	return {
		humanHeaders: { authorization: human },
		live: AI.layerInMemory(buyer).pipe(Layer.provideMerge(api)),
	};
}
