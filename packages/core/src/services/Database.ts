import Dexie, { type EntityTable } from 'dexie';

export interface TaskEntity {
  id: string;
  userId: string;
  text: string;
  isCompleted: boolean;
  completedAt: number | null;
  parentId: string | null;
  projectId: string | null;
  deadline: string | null;
  timeSpent: number;
  timerState: 'idle' | 'running';
  lastStartedAt: number | null;
  order: number;
  lastUpdatedAt: number;
  lastSyncedAt: number;
  isDeleted: boolean;
}

export interface ProjectEntity {
  id: string;
  userId: string;
  text: string;
  color: string | null;
  parentId: string | null;
  order: number;
  lastUpdatedAt: number;
  lastSyncedAt: number;
  isDeleted: boolean;
}

export interface TimeLogEntity {
  id: string;
  userId: string;
  taskId: string;
  projectId: string | null;
  startTime: number;
  endTime: number;
  duration: number; // in seconds
  timestamp: number; // renamed from date to avoid confusion, using number
  lastUpdatedAt: number;
  lastSyncedAt: number;
  isDeleted: boolean;
}

export interface TaskFilters {
  status: 'all' | 'pending' | 'completed';
  projectIds: string[];
  dateType: 'any' | 'relative' | 'exact';
  relativeDates: ('overdue' | 'today' | 'tomorrow' | 'next7days')[];
  exactDateStart?: string;
  exactDateEnd?: string;
}

export interface CustomViewEntity {
  id: string;
  name: string;
  filters: TaskFilters;
  updatedAt: number;
}

export class AppDatabase extends Dexie {
  tasks!: EntityTable<TaskEntity, 'id'>;
  projects!: EntityTable<ProjectEntity, 'id'>;
  timeLogs!: EntityTable<TimeLogEntity, 'id'>;
  customViews!: EntityTable<CustomViewEntity, 'id'>;

  constructor() {
    super('TasksDatabase');
    this.version(7).stores({
      tasks: 'id, userId, parentId, projectId, isCompleted, completedAt, order, timerState, lastUpdatedAt, lastSyncedAt, isDeleted',
      projects: 'id, userId, parentId, order, lastUpdatedAt, lastSyncedAt, isDeleted',
      timeLogs: 'id, userId, taskId, projectId, timestamp, lastUpdatedAt, lastSyncedAt, isDeleted',
      customViews: 'id, name, updatedAt'
    });
  }
}

export const db = new AppDatabase();
