import { Aerator } from "../aeration/Aerator";
// Farm management (owner: Anurag Sarkar). A pond and the equipment installed in it.
export class Pond {
  constructor(
    public readonly id: string,
    public readonly farmId: string,
    public readonly name: string,
    public readonly areaM2: number,
    public readonly depthM: number,
    public readonly species: string,
    public biomassKg: number,
    public readonly aerators: Aerator[],
    public readonly ownerContact: string,
  ) {}
  volumeLitres(): number { return this.areaM2 * this.depthM * 1000; }
}
