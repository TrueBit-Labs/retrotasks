import { Task } from '../objects/Task';
import { ITaskService } from './ITaskService';
import { TaskEntity } from './Database';
import { CachedTaskService } from './CachedTaskService';
import { syncService } from './SyncService';

export class CloudTaskService implements ITaskService {
  private userId: string;
  private cache: CachedTaskService;
  private pullPromise: Promise<void> | null = null;

  constructor(userId: string) {
    this.userId = userId;
    this.cache = new CachedTaskService(userId);
  }

  private async ensurePulled() {
    if (!this.pullPromise) {
      this.pullPromise = syncService.initialPull(this.userId);
    }
    return this.pullPromise;
  }

  async getAllTasks(): Promise<Task[]> {
    await this.ensurePulled();
    return this.cache.getAllTasks();
  }

  async createTask(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    await this.cache.createTask(data);
    syncService.scheduleSync(this.userId);
  }

  async updateTask(id: string, updates: Partial<TaskEntity>): Promise<void> {
    await this.cache.updateTask(id, updates);
    syncService.scheduleSync(this.userId);
  }

  async updateTaskText(id: string, text: string): Promise<void> {
    await this.cache.updateTaskText(id, text);
    syncService.scheduleSync(this.userId);
  }

  async deleteTask(id: string): Promise<void> {
    await this.cache.deleteTask(id);
    syncService.scheduleSync(this.userId);
  }

  async startTimer(id: string): Promise<void> {
    await this.cache.startTimer(id);
    syncService.scheduleSync(this.userId);
  }

  async pauseTimer(id: string): Promise<void> {
    await this.cache.pauseTimer(id);
    syncService.scheduleSync(this.userId);
  }

  async finishTimer(id: string): Promise<void> {
    await this.cache.finishTimer(id);
    syncService.scheduleSync(this.userId);
  }

  async updateOrder(id: string, newOrder: number): Promise<void> {
    await this.cache.updateOrder(id, newOrder);
    syncService.scheduleSync(this.userId);
  }

  async moveTask(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await this.cache.moveTask(id, newParentId, newOrder);
    syncService.scheduleSync(this.userId);
  }
}
