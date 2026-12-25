// Who is calling. Every request is authenticated (Zero Trust) and carries a principal.
export type Role = "farmer" | "officer" | "edge" | "metrics";   // "metrics": a Prometheus scraper (bugfix)
export interface Principal { sub: string; role: Role; farmId?: string; }
/** Officers see every farm; farmers and edge boxes only their own. */
export function canAccessFarm(p: Principal, farmId: string): boolean { return p.role === "officer" || p.farmId === farmId; }
