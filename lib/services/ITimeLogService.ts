import { TimeLogEntity } from './Database';

export interface ITimeLogService {
  getAllLogs(): Promise<TimeLogEntity[]>;
  getLogsByDateRange(start: string, end: string): Promise<TimeLogEntity[]>;
}
