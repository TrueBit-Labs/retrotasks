import { db, type ProjectEntity } from './Database';
import { Project } from '../objects/Project';
import { IProjectService } from './IProjectService';

export class LocalProjectService implements IProjectService {
  async getAllProjects(): Promise<Project[]> {
    const entities = await db.projects.orderBy('order').toArray();
    return entities.map(e => Project.fromJSON(e));
  }

  async createProject(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    const project: ProjectEntity = {
      id: data.id,
      text: data.text,
      color: null,
      parentId: data.parentId,
      order: data.order
    };
    await db.projects.add(project);
  }

  async updateProject(id: string, updates: Partial<ProjectEntity>): Promise<void> {
    await db.projects.update(id, updates);
  }

  async updateProjectText(id: string, text: string): Promise<void> {
    await db.projects.update(id, {
      text
    });
  }

  async deleteProject(id: string): Promise<void> {
    const subprojects = await db.projects.where('parentId').equals(id).toArray();
    for (const sub of subprojects) {
      await this.deleteProject(sub.id);
    }
    await db.projects.delete(id);
  }

  parseText(text: string) {
    const colorMatch = text.match(/(#([a-fA-F0-9]{3,6}|[a-zA-Z]+))/);
    if (colorMatch) {
      const fullMatch = colorMatch[1];
      const colorValue = colorMatch[2];
      
      const isHex = /^[a-fA-F0-9]{3,6}$/.test(colorValue);
      const finalColor = isHex ? `#${colorValue}` : colorValue;
      
      return { color: finalColor, match: fullMatch };
    }
    return { color: null, match: null };
  }

  async getProjectFullSlugs(): Promise<Record<string, string>> {
    const projects = await db.projects.toArray();
    const map = new Map<string, ProjectEntity>();
    projects.forEach(p => map.set(p.id, p));

    const slugs: Record<string, string> = {};
    projects.forEach(p => {
      const nameMatch = p.text.trim().match(/^([^\s#]+)/);
      let slug = nameMatch ? nameMatch[1] : p.text.trim();
      let curr = p;
      while (curr.parentId) {
        curr = map.get(curr.parentId)!;
        if (!curr) break;
        const pNameMatch = curr.text.trim().match(/^([^\s#]+)/);
        const pSlug = pNameMatch ? pNameMatch[1] : curr.text.trim();
        slug = pSlug + '-' + slug;
      }
      slugs[p.id] = slug;
    });
    return slugs;
  }

  async updateOrder(id: string, newOrder: number): Promise<void> {
    await db.projects.update(id, { order: newOrder });
  }

  async moveProject(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await db.projects.update(id, { parentId: newParentId, order: newOrder });
  }

  async getProjectStats(projectId: string) {
    const project = await db.projects.get(projectId);
    if (!project) return { pendingCount: 0, totalTime: 0 };

    const slugs = await this.getProjectFullSlugs();
    const fullSlug = slugs[projectId];
    if (!fullSlug) return { pendingCount: 0, totalTime: 0 };

    const tasks = await db.tasks.where('projectId').equals(fullSlug).toArray();
    const pendingCount = tasks.filter(t => !t.isCompleted).length;
    const totalTime = tasks.reduce((acc, t) => acc + (t.timeSpent || 0), 0);
    return { pendingCount, totalTime };
  }
}

export const localProjectService = new LocalProjectService();
