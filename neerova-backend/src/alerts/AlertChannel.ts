// OCP + DIP: the dispatcher depends on this abstraction; FCM push and Twilio SMS are details.
export type ChannelKind = "push" | "sms" | "voice";
export interface AlertChannel { readonly kind: ChannelKind; send(to: string, message: string): Promise<void>; }
