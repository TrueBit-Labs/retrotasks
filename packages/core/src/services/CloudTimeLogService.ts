import { TimeLogEntity } from './Database';
import { ITimeLogService } from './ITimeLogService';
import { CachedTimeLogService } from './CachedTimeLogService';
import { syncService } from './SyncService';

export class CloudTimeLogService implements ITimeLogService {
  private userId: string;
  private cache: CachedTimeLogService;
  private pullPromise: Promise<void> | null = null;

  constructor(userId: string) {
    this.userId = userId;
    this.cache = new CachedTimeLogService(userId);
  }

  private async ensurePulled() {
    if (!this.pullPromise) {
      this.pullPromise = syncService.initialPull(this.userId);
    }
    return this.pullPromise;
  }

  async getAllLogs(): Promise<TimeLogEntity[]> {
    await this.ensurePulled();
    return this.cache.getAllLogs();
  }

  async getLogsByDateRange(start: number, end: number): Promise<TimeLogEntity[]> {
    await this.ensurePulled();
    return this.cache.getLogsByDateRange(start, end);
  }
}
