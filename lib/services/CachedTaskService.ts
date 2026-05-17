import { db, type TaskEntity } from './Database';
import { Task } from '../objects/Task';
import { ITaskService } from './ITaskService';

export class CachedTaskService implements ITaskService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  async getAllTasks(): Promise<Task[]> {
    const entities = await db.tasks
      .where('userId').equals(this.userId)
      .and(t => !t.isDeleted)
      .sortBy('order');
    return entities.map(e => Task.fromJSON(e));
  }

  async createTask(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    const { isCompleted } = this.parseText(data.text);
    const task: TaskEntity = {
      id: data.id,
      userId: this.userId,
      text: data.text,
      isCompleted,
      completedAt: isCompleted ? Date.now() : null,
      parentId: data.parentId,
      projectId: null,
      deadline: null,
      timeSpent: 0,
      timerState: 'idle',
      lastStartedAt: null,
      order: data.order,
      lastUpdatedAt: Date.now(),
      lastSyncedAt: 0,
      isDeleted: false
    };
    await db.tasks.add(task);
    await this.recalculateProjects();
  }

  async updateTask(id: string, updates: Partial<TaskEntity>): Promise<void> {
    const oldTask = await db.tasks.get(id);
    if (oldTask && 'isCompleted' in updates && updates.isCompleted !== oldTask.isCompleted) {
      updates.completedAt = updates.isCompleted ? Date.now() : null;
    }
    await db.tasks.update(id, { ...updates, lastUpdatedAt: Date.now() });
    if ('text' in updates || 'parentId' in updates || 'order' in updates) {
      await this.recalculateProjects();
    }
  }

  async updateTaskText(id: string, text: string): Promise<void> {
    const { isCompleted } = this.parseText(text);
    const oldTask = await db.tasks.get(id);
    let completedAt = oldTask?.completedAt || null;
    if (oldTask && isCompleted !== oldTask.isCompleted) {
      completedAt = isCompleted ? Date.now() : null;
    }
    await db.tasks.update(id, {
      text,
      isCompleted,
      completedAt,
      lastUpdatedAt: Date.now()
    });
    await this.recalculateProjects();
  }

  async deleteTask(id: string): Promise<void> {
    const subtasks = await db.tasks.where('parentId').equals(id).toArray();
    for (const sub of subtasks) {
      await this.deleteTask(sub.id);
    }
    // Soft delete
    await db.tasks.update(id, { isDeleted: true, lastUpdatedAt: Date.now() });
    await this.recalculateProjects();
  }

  parseText(text: string) {
    let isCompleted = false;
    
    if (text.startsWith('x ')) {
      isCompleted = true;
    } else if (text.startsWith('- ')) {
      isCompleted = false;
    }

    return { isCompleted };
  }

  async recalculateProjects(): Promise<void> {
    const allEntities = await db.tasks.where('userId').equals(this.userId).and(t => !t.isDeleted).toArray();
    const tree: Record<string, TaskEntity[]> = {};
    
    allEntities.forEach(e => {
      const pId = e.parentId || 'root';
      if (!tree[pId]) tree[pId] = [];
      tree[pId].push(e);
    });

    Object.values(tree).forEach(siblings => siblings.sort((a, b) => a.order - b.order));

    const updates: { id: string, projectId: string | null }[] = [];

    const traverse = (parentId: string | null, inheritedProjectSlugs: string[]) => {
      const siblings = tree[parentId || 'root'] || [];

      siblings.forEach(task => {
        let assignedProjectId: string | null = null;
        let activeSlugs = [...inheritedProjectSlugs];

        if (task.text.startsWith('project::')) {
          const idMatch = task.text.match(/project::([^\s]+)/);
          const newProj = idMatch ? idMatch[1] : null;
          if (newProj) {
            activeSlugs = newProj.split('-');
          }
          assignedProjectId = activeSlugs.length > 0 ? activeSlugs.join('-') : null;
        } else if (task.text.startsWith('sub-project::')) {
          const idMatch = task.text.match(/sub-project::([^\s]+)/);
          const subProj = idMatch ? idMatch[1] : null;
          if (subProj && activeSlugs.length > 0) {
            activeSlugs.push(subProj);
          }
          assignedProjectId = activeSlugs.length > 0 ? activeSlugs.join('-') : null;
        } else {
          assignedProjectId = activeSlugs.length > 0 ? activeSlugs.join('-') : null;
        }

        if (task.projectId !== assignedProjectId) {
          updates.push({ id: task.id, projectId: assignedProjectId });
        }

        traverse(task.id, activeSlugs);
      });
    };

    traverse(null, []);

    if (updates.length > 0) {
      await db.transaction('rw', db.tasks, async () => {
        for (const update of updates) {
          await db.tasks.update(update.id, { projectId: update.projectId, lastUpdatedAt: Date.now() });
        }
      });
    }
  }

  async startTimer(id: string): Promise<void> {
    // Pause others
    const runningTasks = await db.tasks
      .where({ userId: this.userId, timerState: 'running' })
      .toArray();
      
    for (const rt of runningTasks) {
      if (rt.id !== id) {
        await this.pauseTimer(rt.id);
      }
    }

    const task = await db.tasks.get(id);
    if (task && task.timerState !== 'running') {
      await db.tasks.update(id, {
        timerState: 'running',
        lastStartedAt: Date.now(),
        lastUpdatedAt: Date.now()
      });
    }
  }

  async pauseTimer(id: string): Promise<void> {
    const task = await db.tasks.get(id);
    if (task && task.timerState === 'running' && task.lastStartedAt) {
      const now = Date.now();
      const elapsed = Math.floor((now - task.lastStartedAt) / 1000);
      
      if (elapsed > 0) {
        await db.timeLogs.add({
          id: crypto.randomUUID(),
          userId: this.userId,
          taskId: task.id,
          projectId: task.projectId,
          startTime: task.lastStartedAt,
          endTime: now,
          duration: elapsed,
          date: new Date(task.lastStartedAt).toISOString().split('T')[0],
          lastUpdatedAt: now,
          lastSyncedAt: 0,
          isDeleted: false
        });
      }

      await db.tasks.update(id, {
        timerState: 'idle',
        timeSpent: (task.timeSpent || 0) + elapsed,
        lastStartedAt: null,
        lastUpdatedAt: Date.now()
      });
    }
  }

  async finishTimer(id: string): Promise<void> {
    await this.pauseTimer(id);
    const newText = await this.ensureCompletedPrefix(id);
    await db.tasks.update(id, { 
      isCompleted: true,
      completedAt: Date.now(),
      text: newText,
      lastUpdatedAt: Date.now()
    });
    await this.recalculateProjects();
  }

  private async ensureCompletedPrefix(id: string): Promise<string> {
    const task = await db.tasks.get(id);
    if (!task) return '';
    if (task.text.startsWith('- ')) {
      return 'x ' + task.text.substring(2);
    }
    if (!task.text.startsWith('x ')) {
      return 'x ' + task.text;
    }
    return task.text;
  }
  
  async updateOrder(id: string, newOrder: number): Promise<void> {
    await db.tasks.update(id, { order: newOrder, lastUpdatedAt: Date.now() });
    await this.recalculateProjects();
  }

  async moveTask(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await db.tasks.update(id, { parentId: newParentId, order: newOrder, lastUpdatedAt: Date.now() });
    await this.recalculateProjects();
  }
}

export const localTaskService = new CachedTaskService('local');
