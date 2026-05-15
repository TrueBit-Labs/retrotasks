import { Project } from '../objects/Project';
import { ProjectEntity } from './Database';

export interface IProjectService {
  getAllProjects(): Promise<Project[]>;
  createProject(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void>;
  updateProject(id: string, updates: Partial<ProjectEntity>): Promise<void>;
  updateProjectText(id: string, text: string): Promise<void>;
  deleteProject(id: string): Promise<void>;
  parseText(text: string): { color: string | null; match: string | null };
  getProjectFullSlugs(): Promise<Record<string, string>>;
  updateOrder(id: string, newOrder: number): Promise<void>;
  moveProject(id: string, newParentId: string | null, newOrder: number): Promise<void>;
  getProjectStats(projectId: string): Promise<{ pendingCount: number; totalTime: number }>;
}
