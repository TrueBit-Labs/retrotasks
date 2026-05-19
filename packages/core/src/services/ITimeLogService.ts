import { TimeLogEntity } from './Database';

export interface ITimeLogService {
  getAllLogs(): Promise<TimeLogEntity[]>;
  getLogsByDateRange(start: number, end: number): Promise<TimeLogEntity[]>;
}
