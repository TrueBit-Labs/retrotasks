import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { Project } from '../objects/Project';

export class ExtensionProjectService {
  constructor(private userId: string) {}

  async getAllProjects(): Promise<Project[]> {
    const snapshot = await getDocs(collection(db, 'users', this.userId, 'projects'));
    return snapshot.docs.map(d => Project.fromJSON({ id: d.id, ...d.data() }));
  }
}
