import { createClient } from "redis";
import { KeyValueStore } from "../KeyValueStore";
// The Redis adapter for the key-value port (Week 15). Only four Redis commands are used: GET, SET with
// PX (expiry in milliseconds), SCAN (to list keys without blocking Redis) and QUIT.
// `RedisLike` is the slice of the client we use, so tests can hand in a fake.
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: { PX: number }): Promise<unknown>;
  scanIterator(options: { MATCH: string; COUNT?: number }): AsyncIterable<string>;
  quit(): Promise<unknown>;
}

export class RedisKeyValueStore implements KeyValueStore {
  constructor(private readonly client: RedisLike, private readonly namespace = "neerova:") {}

  static async connect(url: string, onError: (err: Error) => void = () => undefined): Promise<RedisKeyValueStore> {
    const client = createClient({ url });
    client.on("error", onError);            // without a listener, a dropped connection would crash Node
    await client.connect();
    return new RedisKeyValueStore(client as unknown as RedisLike);
  }

  async get(key: string): Promise<string | undefined> { return (await this.client.get(this.namespace + key)) ?? undefined; }
  async set(key: string, value: string, ttlMs?: number): Promise<void> {
    await this.client.set(this.namespace + key, value, ttlMs === undefined ? undefined : { PX: Math.max(1, Math.round(ttlMs)) });
  }
  async keys(prefix: string): Promise<string[]> {
    const out: string[] = [];
    for await (const k of this.client.scanIterator({ MATCH: `${this.namespace}${prefix}*`, COUNT: 100 })) out.push(k.slice(this.namespace.length));
    return out;
  }
  async close(): Promise<void> { await this.client.quit(); }
}
