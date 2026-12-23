import * as Cloudflare from "@alchemy.run/cloudflare";
import type { Session } from "@alchemy.run/ai/Process";
import * as Domain from "@alchemy.run/domain";
import * as UI from "@alchemy.run/domain/EffectUI";
import * as Effect from "effect/Effect";
import { Shop } from "#domain/Shop.model.ts";
declare const session: Session;
const init = Effect.as(Effect.orDie(session.status), {});
export class Bad extends Cloudflare.Worker<Bad>()("Bad", { main: import.meta.url }, init) {}
class ReadOnly extends Domain.Api("ReadOnly", { model: Shop, commands: [], views: [], queries: [], streams: [] }) {}
export const leaked = UI.make(ReadOnly).Reserve;
