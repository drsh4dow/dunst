import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";

const Actor = Schema.Literals(["human", "assistant"]);
const Sku = Schema.Literal("last");

export class CurrentActor extends Domain.RequestContext<CurrentActor>()("Shop/CurrentActor", Actor) {}
export class Unauthorized extends Schema.TaggedError<Unauthorized>()("Unauthorized", {}) {}
export class Session extends RpcMiddleware.Service<Session, { provides: CurrentActor }>()("Shop/Session", {
	error: Unauthorized,
}) {}

export class Reserved extends Domain.Event("Reserved", { by: Actor }) {}
export class SoldOut extends Domain.Rejection("SoldOut") {}
export class Reserve extends Domain.Command("Reserve", {
	input: { sku: Sku },
	middleware: [Session],
	events: [Reserved],
	rejects: [SoldOut],
}) {}

export class Stock extends Domain.Aggregate("Stock", {
	id: Sku,
	state: Schema.Struct({ remaining: Schema.Int, reservedBy: Schema.NullOr(Actor) }),
	initial: { remaining: 1, reservedBy: null },
	commands: [Reserve],
	keyOf: (command) => command.sku,
	decide: {
		Reserve: Effect.fn(function* (stock) {
			if (stock.remaining === 0) return yield* new SoldOut();
			return [new Reserved({ by: yield* CurrentActor })];
		}),
	},
	evolve: {
		Reserved: (stock, event) => ({ remaining: stock.remaining - 1, reservedBy: event.by }),
	},
	invariants: {
		NeverOversold: (stock) => stock.remaining >= 0,
	},
	transitions: {
		OneUnitPerReservation: ({ before, after, events }) => after.remaining === before.remaining - events.length,
	},
}) {}

export class Shop extends Domain.Model("Shop", { aggregates: [Stock] }) {}
