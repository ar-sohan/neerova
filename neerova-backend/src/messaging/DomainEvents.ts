// Topic names for the in-process event broker (Week 6). Real deployment: Kafka / RabbitMQ / EventBridge.
export const Topics = {
  PlanApproved: "plan.approved",
  PlanRejected: "plan.rejected",
  PlanActivated: "plan.activated",
} as const;
export type Topic = (typeof Topics)[keyof typeof Topics];
