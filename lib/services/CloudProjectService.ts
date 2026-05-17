import { Project } from '../objects/Project';
import { IProjectService } from './IProjectService';
import { ProjectEntity } from './Database';
import { CachedProjectService } from './CachedProjectService';
import { syncService } from './SyncService';

export class CloudProjectService implements IProjectService {
  private userId: string;
  private cache: CachedProjectService;
  private pullPromise: Promise<void> | null = null;

  constructor(userId: string) {
    this.userId = userId;
    this.cache = new CachedProjectService(userId);
  }

  private async ensurePulled() {
    if (!this.pullPromise) {
      this.pullPromise = syncService.initialPull(this.userId);
    }
    return this.pullPromise;
  }

  async getAllProjects(): Promise<Project[]> {
    await this.ensurePulled();
    return this.cache.getAllProjects();
  }

  async createProject(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    await this.cache.createProject(data);
    syncService.scheduleSync(this.userId);
  }

  async updateProject(id: string, updates: Partial<ProjectEntity>): Promise<void> {
    await this.cache.updateProject(id, updates);
    syncService.scheduleSync(this.userId);
  }

  async updateProjectText(id: string, text: string): Promise<void> {
    await this.cache.updateProjectText(id, text);
    syncService.scheduleSync(this.userId);
  }

  async deleteProject(id: string): Promise<void> {
    await this.cache.deleteProject(id);
    syncService.scheduleSync(this.userId);
  }

  parseText(text: string) {
    return this.cache.parseText(text);
  }

  async getProjectFullSlugs(): Promise<Record<string, string>> {
    await this.ensurePulled();
    return this.cache.getProjectFullSlugs();
  }

  async updateOrder(id: string, newOrder: number): Promise<void> {
    await this.cache.updateOrder(id, newOrder);
    syncService.scheduleSync(this.userId);
  }

  async moveProject(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await this.cache.moveProject(id, newParentId, newOrder);
    syncService.scheduleSync(this.userId);
  }

  async getProjectStats(projectId: string) {
    await this.ensurePulled();
    return this.cache.getProjectStats(projectId);
  }
}
