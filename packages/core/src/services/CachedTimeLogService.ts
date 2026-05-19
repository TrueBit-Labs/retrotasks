import { db, TimeLogEntity } from './Database';
import { ITimeLogService } from './ITimeLogService';

export class CachedTimeLogService implements ITimeLogService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  async getAllLogs(): Promise<TimeLogEntity[]> {
    return await db.timeLogs
      .where('userId').equals(this.userId)
      .and(l => !l.isDeleted)
      .reverse()
      .sortBy('startTime');
  }

  async getLogsByDateRange(start: number, end: number): Promise<TimeLogEntity[]> {
    return await db.timeLogs
      .where('userId').equals(this.userId)
      .and(l => !l.isDeleted && l.timestamp >= start && l.timestamp <= end)
      .reverse()
      .sortBy('startTime');
  }
}

export const localTimeLogService = new CachedTimeLogService('local');
