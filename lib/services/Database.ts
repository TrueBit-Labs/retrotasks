import Dexie, { type EntityTable } from 'dexie';

export interface TaskEntity {
  id: string;
  userId: string;
  text: string;
  isCompleted: boolean;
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
  date: string; // YYYY-MM-DD
  lastUpdatedAt: number;
  lastSyncedAt: number;
  isDeleted: boolean;
}

export class AppDatabase extends Dexie {
  tasks!: EntityTable<TaskEntity, 'id'>;
  projects!: EntityTable<ProjectEntity, 'id'>;
  timeLogs!: EntityTable<TimeLogEntity, 'id'>;

  constructor() {
    super('TasksDatabase');
    this.version(5).stores({
      tasks: 'id, userId, parentId, projectId, isCompleted, order, timerState, lastUpdatedAt, lastSyncedAt, isDeleted',
      projects: 'id, userId, parentId, order, lastUpdatedAt, lastSyncedAt, isDeleted',
      timeLogs: 'id, userId, taskId, projectId, date, lastUpdatedAt, lastSyncedAt, isDeleted'
    });
  }
}

export const db = new AppDatabase();
