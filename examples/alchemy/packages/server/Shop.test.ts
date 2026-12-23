import * as Domain from "@alchemy.run/domain";
import { RuntimeContext } from "alchemy/RuntimeContext";
import assert from "node:assert/strict";
import { test } from "node:test";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ShopApi } from "#domain/Shop.api.ts";
import { Reserve, SoldOut } from "#domain/Reserve.command.ts";
import { Unauthorized } from "#domain/Session.middleware.ts";
import { Shop, Stock } from "#domain/Shop.model.ts";
import { Buyer } from "./Buyer.process.ts";
import { sessions } from "./Session.ts";
import { makeShop } from "./Shop.ts";

test("the private Worker API exposes only Reserve and requires its operator credential", () => {
	assert.deepEqual(ShopApi.serves, [Reserve]);
	const host = Shop.layer(Layer.empty).pipe(Layer.provide(Domain.InMemory));
	const operator = sessions("Bearer operator");
	return Effect.gen(function* () {
		const api = yield* ShopApi.clientInProcess;
		for (const headers of [{}, { authorization: "Bearer impostor" }]) {
			const denial = yield* Effect.flip(api.Reserve({ sku: "last" }, { headers }));
			assert(denial instanceof Unauthorized);
		}
		const receipt = yield* api.Reserve({ sku: "last" }, { headers: { authorization: "Bearer operator" } });
		assert.equal(receipt.version, 1);
	}).pipe(Effect.scoped, Effect.provide(Layer.merge(host, operator)), Effect.runPromise);
});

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
		assert(forged instanceof Unauthorized);
		const { human } = yield* requests;
		yield* human;
		const replay = yield* api.Reserve({ sku: "last" }, { commandId: "human-attempt" }).pipe(Effect.flip);
		assert(replay instanceof Unauthorized);
	}).pipe(Effect.provide(world), Effect.runPromise));

test("the human wins and retrying returns the same receipt", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		const receipt = yield* human;
		assert.equal(receipt.version, 1);
		assert.deepEqual(yield* human, receipt);
		assert.equal((yield* assistant).text, "SoldOut");
		assert.deepEqual(yield* inventory, { remaining: 0, reservedBy: "human" });
	}).pipe(Effect.provide(world), Effect.runPromise));

test("the scripted buyer can win the same unit", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		assert.equal((yield* assistant).text, "Reserved");
		assert((yield* Effect.flip(human)) instanceof SoldOut);
		assert.deepEqual(yield* inventory, { remaining: 0, reservedBy: "assistant" });
	}).pipe(Effect.provide(world), Effect.runPromise));

test("concurrent attempts commit exactly one reservation", () =>
	Effect.gen(function* () {
		const { human, assistant, inventory } = yield* requests;
		const outcome = human.pipe(
			Effect.as("Reserved"),
			Effect.catchTag("SoldOut", () => Effect.succeed("SoldOut")),
		);
		const [result, reply] = yield* Effect.all([outcome, assistant], { concurrency: 2 });
		assert.deepEqual([result, reply.text].toSorted(), ["Reserved", "SoldOut"]);
		const winner = result === "Reserved" ? "human" : "assistant";
		assert.deepEqual(yield* inventory, { remaining: 0, reservedBy: winner });
	}).pipe(Effect.provide(world), Effect.runPromise));
