import { WaterReading } from "./WaterReading";
// ISP: readers (planner, dashboard) and writers (ingest) depend only on the half they use.
export interface ReadingReader {
  latest(pondId: string): WaterReading | undefined;
  history(pondId: string, limit: number): WaterReading[];
}
export interface ReadingWriter { append(reading: WaterReading): void; }
export interface ReadingRepository extends ReadingReader, ReadingWriter {}
