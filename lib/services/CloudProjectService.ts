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
import { Project } from '../objects/Project';
import { IProjectService } from './IProjectService';
import { ProjectEntity } from './Database';

export class CloudProjectService implements IProjectService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  private get collectionRef() {
    return collection(db, 'users', this.userId, 'projects');
  }

  private getDocRef(id: string) {
    return doc(db, 'users', this.userId, 'projects', id);
  }

  async getAllProjects(): Promise<Project[]> {
    const q = query(this.collectionRef, orderBy('order'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => Project.fromJSON({ id: doc.id, ...doc.data() }));
  }

  async createProject(data: { id: string; text: string; parentId: string | null; order: number }): Promise<void> {
    const project: ProjectEntity = {
      id: data.id,
      text: data.text,
      color: null,
      parentId: data.parentId,
      order: data.order
    };
    await setDoc(this.getDocRef(data.id), project);
  }

  async updateProject(id: string, updates: Partial<ProjectEntity>): Promise<void> {
    await updateDoc(this.getDocRef(id), updates);
  }

  async updateProjectText(id: string, text: string): Promise<void> {
    await updateDoc(this.getDocRef(id), { text });
  }

  async deleteProject(id: string): Promise<void> {
    // Delete subprojects recursively
    const q = query(this.collectionRef, where('parentId', '==', id));
    const subprojects = await getDocs(q);
    for (const sub of subprojects.docs) {
      await this.deleteProject(sub.id);
    }
    await deleteDoc(this.getDocRef(id));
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
    const querySnapshot = await getDocs(this.collectionRef);
    const projects = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProjectEntity));
    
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
    await updateDoc(this.getDocRef(id), { order: newOrder });
  }

  async moveProject(id: string, newParentId: string | null, newOrder: number): Promise<void> {
    await updateDoc(this.getDocRef(id), { parentId: newParentId, order: newOrder });
  }

  async getProjectStats(projectId: string) {
    const docSnap = await getDoc(this.getDocRef(projectId));
    if (!docSnap.exists()) return { pendingCount: 0, totalTime: 0 };

    const slugs = await this.getProjectFullSlugs();
    const fullSlug = slugs[projectId];
    if (!fullSlug) return { pendingCount: 0, totalTime: 0 };

    const tasksRef = collection(db, 'users', this.userId, 'tasks');
    const q = query(tasksRef, where('projectId', '==', fullSlug));
    const tasksSnapshot = await getDocs(q);
    
    const tasks = tasksSnapshot.docs.map(d => d.data());
    const pendingCount = tasks.filter(t => !t.isCompleted).length;
    const totalTime = tasks.reduce((acc, t) => acc + (t.timeSpent || 0), 0);
    return { pendingCount, totalTime };
  }
}
