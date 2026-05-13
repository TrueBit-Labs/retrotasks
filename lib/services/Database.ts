import Dexie, { type EntityTable } from 'dexie';

export interface TaskEntity {
  id: string;
  text: string;
  isCompleted: boolean;
  parentId: string | null;
  projectId: string | null;
  deadline: string | null;
  timeSpent: number;
  timerState: 'idle' | 'running';
  lastStartedAt: number | null;
  order: number;
}

export interface ProjectEntity {
  id: string;
  text: string;
  color: string | null;
  parentId: string | null;
  order: number;
}

export class AppDatabase extends Dexie {
  tasks!: EntityTable<TaskEntity, 'id'>;
  projects!: EntityTable<ProjectEntity, 'id'>;

  constructor() {
    super('TasksDatabase');
    this.version(2).stores({
      tasks: 'id, parentId, projectId, isCompleted, order, timerState',
      projects: 'id, parentId, order'
    });
  }
}

export const db = new AppDatabase();
