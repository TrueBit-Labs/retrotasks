import { Task } from '../objects/Task';
import { TaskEntity } from './Database';

export interface ITaskService {
  getAllTasks(): Promise<Task[]>;
  createTask(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void>;
  updateTask(id: string, updates: Partial<TaskEntity>): Promise<void>;
  updateTaskText(id: string, text: string): Promise<void>;
  deleteTask(id: string): Promise<void>;
  startTimer(id: string): Promise<void>;
  pauseTimer(id: string): Promise<void>;
  finishTimer(id: string): Promise<void>;
  updateOrder(id: string, newOrder: number): Promise<void>;
  moveTask(id: string, newParentId: string | null, newOrder: number): Promise<void>;
}
