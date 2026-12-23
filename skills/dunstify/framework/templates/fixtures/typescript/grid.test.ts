import { Effect } from "effect";
import { Grid, origin } from "./src/features/grid/grid.ts";
import { MissingPoint } from "./src/features/grid/missing-point.ts";
import { deepStrictEqual, ok } from "node:assert";
import { test } from "node:test";

await test("Grid returns the origin and reports a missing negative row", () => {
	const missing = Effect.gen(function* () {
		const grid = yield* Grid;

		return yield* grid.lookup(-1);
	}).pipe(Effect.provide(Grid.layer), Effect.flip);

	deepStrictEqual(Effect.runSync(origin), { column: 0, row: 0 });
	ok(Effect.runSync(missing) instanceof MissingPoint);
});
