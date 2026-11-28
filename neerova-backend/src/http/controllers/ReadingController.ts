import { Request, Response, NextFunction } from "express";
import { RecordReadingUseCase } from "../../app/RecordReadingUseCase";
import { WaterQualityService } from "../../monitoring/WaterQualityService";
import { Clock } from "../../shared/types";
import { NotFoundError } from "../../shared/errors";
import { parseReading, readingResponse } from "../dto/ReadingDtos";
// Thin MVC controller: parse -> delegate -> serialise. No business rules here.
export class ReadingController {
  constructor(private readonly record: RecordReadingUseCase, private readonly waterQuality: WaterQualityService, private readonly clock: Clock) {}
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const reading = parseReading(req.params.pondId, req.body ?? {}, this.clock.now());
      const status = await this.record.execute(reading);
      res.status(201).json(readingResponse(reading, status));
    } catch (err) { next(err); }
  };
  latest = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const r = this.waterQuality.latest(req.params.pondId);
      if (!r) throw new NotFoundError(`No readings for pond ${req.params.pondId}`);
      res.json(readingResponse(r, this.waterQuality.classify(r)));
    } catch (err) { next(err); }
  };
}
