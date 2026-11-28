import { AerationPlan } from "./AerationPlan";
// ISP: separate read and write sides, like the reading repository.
export interface PlanReader { findById(id: string): AerationPlan | undefined; findByPond(pondId: string): AerationPlan[]; }
export interface PlanWriter { save(plan: AerationPlan): void; }
export interface PlanRepository extends PlanReader, PlanWriter {}
