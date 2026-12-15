import { RuntimeContext } from "alchemy/RuntimeContext";
import { expect, test } from "bun:test";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ShopApi } from "../domain/Shop.api.ts";
import { SoldOut, Stock, Unauthorized } from "../domain/Shop.model.ts";
import { Buyer, makeShop } from "./Shop.ts";

const shop = makeShop();
const world = Layer.merge(shop.live, RuntimeContext.phantom);
const requests = Effect.gen(function* () {
	const api = yield* ShopApi.Client;
	const buyer = yield* Buyer;
	const stock = yield* Stock;
	return {
		human: api.Reserve({ sku: "last" }, { headers: shop.humanHeaders, commandId: "human-attempt" }),
		assistant: buyer.get("last").prompt("Reserve the last unit"),
		inventory: stock.get("last"),
	};
});

test("a caller cannot claim an identity or replay a receipt without a session", () =>
	Effect.gen(function* () {
		const api = yield* ShopApi.Client;
		const forged = yield* api
			.Reserve({ sku: "last" }, { headers: { authorization: "Bearer assistant" } })
			.pipe(Effect.flip);
		expect(forged).toBeInstanceOf(Unauthorized);
		const { human } = yield* requests;
		yield* human;
		const replay = yield* api.Reserve({ sku: "last" }, { commandId: "human-attempt" }).pipe(Effect.flip);
		expect(replay).toBeInstanceOf(Unauthorized);
	}).pipe(Effect.provide(world), Effect.runPromise));

test("the human wins and retrying returns the same receipt", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		const receipt = yield* human;
		expect(receipt.version).toBe(1);
		expect(yield* human).toEqual(receipt);
		expect((yield* assistant).text).toBe("SoldOut");
		expect(yield* inventory).toEqual({ remaining: 0, reservedBy: "human" });
	}).pipe(Effect.provide(world), Effect.runPromise));

test("the scripted buyer can win the same unit", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		expect((yield* assistant).text).toBe("Reserved");
		expect(yield* Effect.flip(human)).toBeInstanceOf(SoldOut);
		expect(yield* inventory).toEqual({ remaining: 0, reservedBy: "assistant" });
	}).pipe(Effect.provide(world), Effect.runPromise));

test("concurrent attempts commit exactly one reservation", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		const outcome = human.pipe(
			Effect.as("Reserved"),
			Effect.catchTag("SoldOut", () => Effect.succeed("SoldOut")),
		);
		const [result, reply] = yield* Effect.all([outcome, assistant], { concurrency: 2 });
		expect([result, reply.text].toSorted()).toEqual(["Reserved", "SoldOut"]);
		const winner = result === "Reserved" ? "human" : "assistant";
		expect(yield* inventory).toEqual({ remaining: 0, reservedBy: winner });
	}).pipe(Effect.provide(world), Effect.runPromise));
