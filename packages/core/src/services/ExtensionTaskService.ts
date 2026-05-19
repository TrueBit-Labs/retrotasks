import { 
  collection, 
  getDocs, 
  query, 
  where, 
  updateDoc, 
  doc,
  addDoc,
  serverTimestamp,
  increment,
  type DocumentData
} from 'firebase/firestore';
import { firebaseDb } from './firebase';
import { Task } from '../objects/Task';

export class ExtensionTaskService {
  constructor(private userId: string) {}

  async getAllTasks(): Promise<Task[]> {
    const q = query(
      collection(firebaseDb, 'users', this.userId, 'tasks'),
      where('isCompleted', '==', false)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => Task.fromJSON({ id: d.id, ...d.data() }));
  }

  async startTimer(taskId: string) {
    const taskRef = doc(firebaseDb, 'users', this.userId, 'tasks', taskId);
    await updateDoc(taskRef, {
      timerState: 'running',
      lastStartedAt: Date.now()
    });
  }

  async pauseTimer(taskId: string, additionalSeconds: number) {
    const taskRef = doc(firebaseDb, 'users', this.userId, 'tasks', taskId);
    await updateDoc(taskRef, {
      timerState: 'idle',
      timeSpent: increment(additionalSeconds),
      lastStartedAt: null
    });
    
    // Also create a time log entry
    const logsRef = collection(firebaseDb, 'users', this.userId, 'timeLogs');
    await addDoc(logsRef, {
      taskId,
      duration: additionalSeconds,
      timestamp: Date.now(),
      type: 'session'
    });
  }
}
