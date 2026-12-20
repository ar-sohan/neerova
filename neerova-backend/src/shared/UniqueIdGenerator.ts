import { randomBytes } from "crypto";
import { IdGenerator } from "./types";
// Week 15. SequentialIdGenerator restarts at plan_0001 every time the process starts. That was fine in
// memory, but with PostgreSQL a restarted API would hand out plan_0001 AGAIN and overwrite last week's
// plan. Durable storage needs ids that are unique across restarts and across API instances:
// "<prefix>_<milliseconds in base 36>_<6 random hex chars>". They also sort roughly by creation time.
export class UniqueIdGenerator implements IdGenerator {
  constructor(private readonly now: () => number = Date.now, private readonly random: () => string = () => randomBytes(3).toString("hex")) {}
  next(prefix: string): string { return `${prefix}_${this.now().toString(36)}_${this.random()}`; }
}
