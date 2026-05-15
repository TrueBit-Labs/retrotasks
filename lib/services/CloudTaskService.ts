import { 
  collection, 
  doc, 
  getDocs, 
  query, 
  where, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  orderBy,
  getDoc,
  writeBatch
} from 'firebase/firestore';
import { db } from './firebase';
import { Task } from '../objects/Task';
import { ITaskService } from './ITaskService';
import { TaskEntity } from './Database';

export class CloudTaskService implements ITaskService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  private get collectionRef() {
    return collection(db, 'users', this.userId, 'tasks');
  }

  private getDocRef(id: string) {
    return doc(db, 'users', this.userId, 'tasks', id);
  }

  async getAllTasks(): Promise<Task[]> {
    const q = query(this.collectionRef, orderBy('order'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => Task.fromJSON({ id: doc.id, ...doc.data() }));
  }

  async createTask(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    const { isCompleted } = this.parseText(data.text);
    const task: TaskEntity = {
      id: data.id,
      text: data.text,
      isCompleted,
      parentId: data.parentId,
      projectId: null,
      deadline: null,
      timeSpent: 0,
      timerState: 'idle',
      lastStartedAt: null,
      order: data.order
    };
    await setDoc(this.getDocRef(data.id), task);
    await this.recalculateProjects();
  }

  async updateTask(id: string, updates: Partial<TaskEntity>): Promise<void> {
    await updateDoc(this.getDocRef(id), updates);
    if ('text' in updates || 'parentId' in updates || 'order' in updates) {
      await this.recalculateProjects();
    }
  }

  async updateTaskText(id: string, text: string): Promise<void> {
    const { isCompleted } = this.parseText(text);
    await updateDoc(this.getDocRef(id), {
      text,
      isCompleted
    });
    await this.recalculateProjects();
  }

  async deleteTask(id: string): Promise<void> {
    const q = query(this.collectionRef, where('parentId', '==', id));
    const subtasks = await getDocs(q);
    for (const sub of subtasks.docs) {
      await this.deleteTask(sub.id);
    }
    await deleteDoc(this.getDocRef(id));
    await this.recalculateProjects();
  }

  parseText(text: string) {
    let isCompleted = false;
    if (text.startsWith('x ')) isCompleted = true;
    else if (text.startsWith('- ')) isCompleted = false;
    return { isCompleted };
  }

  async recalculateProjects(): Promise<void> {
    const querySnapshot = await getDocs(this.collectionRef);
    const allEntities = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TaskEntity));
    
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
      let activeSlugs = [...inheritedProjectSlugs];

      siblings.forEach(task => {
        let assignedProjectId: string | null = null;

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
        } else if (task.text.startsWith('project-end::')) {
          if (activeSlugs.length > 0) {
            activeSlugs.pop();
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
      const batch = writeBatch(db);
      for (const update of updates) {
        batch.update(this.getDocRef(update.id), { projectId: update.projectId });
      }
      await batch.commit();
    }
  }

  async startTimer(id: string): Promise<void> {
    const q = query(this.collectionRef, where('timerState', '==', 'running'));
    const runningTasks = await getDocs(q);
    for (const rt of runningTasks.docs) {
      if (rt.id !== id) {
        await this.pauseTimer(rt.id);
      }
    }

    const docSnap = await getDoc(this.getDocRef(id));
    if (docSnap.exists() && docSnap.data().timerState !== 'running') {
      await updateDoc(this.getDocRef(id), {
        timerState: 'running',
        lastStartedAt: Date.now()
      });
    }
  }

  async pauseTimer(id: string): Promise<void> {
    const docSnap = await getDoc(this.getDocRef(id));
    if (docSnap.exists()) {
      const task = docSnap.data() as TaskEntity;
      if (task.timerState === 'running' && task.lastStartedAt) {
        const now = Date.now();
        const elapsed = Math.floor((now - task.lastStartedAt) / 1000);
        await updateDoc(this.getDocRef(id), {
          timerState: 'idle',
          timeSpent: (task.timeSpent || 0) + elapsed,
          lastStartedAt: null
        });
      }
    }
  }

  async finishTimer(id: string): Promise<void> {
    await this.pauseTimer(id);
    const newText = await this.ensureCompletedPrefix(id);
    await updateDoc(this.getDocRef(id), { 
      isCompleted: true,
      text: newText
    });
    await this.recalculateProjects();
  }

  private async ensureCompletedPrefix(id: string): Promise<string> {
    const docSnap = await getDoc(this.getDocRef(id));
    if (!docSnap.exists()) return '';
    const task = docSnap.data() as TaskEntity;
    if (task.text.startsWith('- ')) {
      return 'x ' + task.text.substring(2);
    }
    if (!task.text.startsWith('x ')) {
      return 'x ' + task.text;
    }
    return task.text;
  }

  async updateOrder(id: string, newOrder: number): Promise<void> {
    await updateDoc(this.getDocRef(id), { order: newOrder });
    await this.recalculateProjects();
  }

  async moveTask(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await updateDoc(this.getDocRef(id), { parentId: newParentId, order: newOrder });
    await this.recalculateProjects();
  }
}
