import { 
  collection, 
  getDocs, 
  writeBatch, 
  doc, 
} from 'firebase/firestore';
import { db as firebaseDb } from './firebase';
import { db as dexieDb, TaskEntity, ProjectEntity, TimeLogEntity } from './Database';

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'error';

class SyncService {
  private statusListeners: Set<(status: SyncStatus) => void> = new Set();
  private currentStatus: SyncStatus = 'synced';
  private focusedItemId: string | null = null;
  private syncInterval: NodeJS.Timeout | null = null;
  private currentUserId: string | null = null;
  private pullPromise: Promise<void> | null = null;
  
  // Flag to toggle auto-sync behavior
  public autoSyncEnabled: boolean = false;

  constructor() {
    this.startInterval();
  }

  setFocusedItem(id: string | null) {
    this.focusedItemId = id;
  }

  subscribe(listener: (status: SyncStatus) => void) {
    this.statusListeners.add(listener);
    listener(this.currentStatus);
    return () => { this.statusListeners.delete(listener); };
  }

  private setStatus(status: SyncStatus) {
    this.currentStatus = status;
    this.statusListeners.forEach(l => l(status));
  }

  private startInterval() {
    if (this.syncInterval) return;
    this.syncInterval = setInterval(() => {
      if (this.autoSyncEnabled && this.currentUserId && this.currentUserId !== 'local') {
        this.performSync(this.currentUserId);
      }
    }, 2000); // Check every 2 seconds
  }

  async initialPull(userId: string) {
    if (!userId || userId === 'local') return;
    
    // Reset pull promise if the user has changed
    if (this.currentUserId !== userId) {
      this.pullPromise = null;
    }
    
    // Deduplicate: If a pull is already in progress or completed, return the same promise
    if (this.pullPromise) return this.pullPromise;

    this.currentUserId = userId;

    this.pullPromise = (async () => {
      this.setStatus('syncing');
      try {
        // Optimization: Parallelize all Firestore fetches to avoid sequential round-trips
        const [projectsSnap, tasksSnap, logsSnap] = await Promise.all([
          getDocs(collection(firebaseDb, 'users', userId, 'projects')),
          getDocs(collection(firebaseDb, 'users', userId, 'tasks')),
          getDocs(collection(firebaseDb, 'users', userId, 'timeLogs'))
        ]);

        const remoteProjects = projectsSnap.docs.map(d => ({ 
          id: d.id, 
          userId, 
          ...d.data(),
          lastUpdatedAt: Date.now(),
          lastSyncedAt: Date.now(),
          isDeleted: false
        } as ProjectEntity));

        const remoteTasks = tasksSnap.docs.map(d => ({ 
          id: d.id, 
          userId, 
          ...d.data(),
          lastUpdatedAt: Date.now(),
          lastSyncedAt: Date.now(),
          isDeleted: false
        } as TaskEntity));

        const remoteLogs = logsSnap.docs.map(d => ({
          id: d.id,
          userId,
          ...d.data(),
          lastUpdatedAt: Date.now(),
          lastSyncedAt: Date.now(),
          isDeleted: false
        } as TimeLogEntity));

        // Single atomic transaction to update local cache
        await dexieDb.transaction('rw', [dexieDb.projects, dexieDb.tasks, dexieDb.timeLogs], async () => {
          await dexieDb.projects.where('userId').equals(userId).delete();
          await dexieDb.tasks.where('userId').equals(userId).delete();
          await dexieDb.timeLogs.where('userId').equals(userId).delete();
          
          await dexieDb.projects.bulkPut(remoteProjects);
          await dexieDb.tasks.bulkPut(remoteTasks);
          await dexieDb.timeLogs.bulkPut(remoteLogs);
        });
        
        this.setStatus('synced');
      } catch (error) {
        console.error('[SyncService] Pull failed:', error);
        this.setStatus('error');
        // Reset promise on error so the next caller can retry the pull
        this.pullPromise = null;
      }
    })();

    return this.pullPromise;
  }

  async syncNow() {
    if (this.currentUserId && this.currentUserId !== 'local') {
      await this.performSync(this.currentUserId, true);
    }
  }

  async performSync(userId: string, force: boolean = false) {
    if (this.currentStatus === 'syncing') return;

    const pendingTasks = await dexieDb.tasks
      .where('userId').equals(userId)
      .filter(t => t.lastUpdatedAt > t.lastSyncedAt)
      .toArray();

    const pendingProjects = await dexieDb.projects
      .where('userId').equals(userId)
      .filter(p => p.lastUpdatedAt > p.lastSyncedAt)
      .toArray();

    const pendingLogs = await dexieDb.timeLogs
      .where('userId').equals(userId)
      .filter(l => l.lastUpdatedAt > l.lastSyncedAt)
      .toArray();

    if (pendingTasks.length === 0 && pendingProjects.length === 0 && pendingLogs.length === 0) {
      if (this.currentStatus !== 'error') this.setStatus('synced');
      return;
    }

    const now = Date.now();
    // If forced, bypass idle and focus checks
    const eligibleTasks = force ? pendingTasks : pendingTasks.filter(t => 
      now - t.lastUpdatedAt >= 2000 && t.id !== this.focusedItemId
    );
    const eligibleProjects = force ? pendingProjects : pendingProjects.filter(p => 
      now - p.lastUpdatedAt >= 2000 && p.id !== this.focusedItemId
    );
    const eligibleLogs = force ? pendingLogs : pendingLogs.filter(l =>
      now - l.lastUpdatedAt >= 2000 && l.id !== this.focusedItemId
    );

    if (eligibleTasks.length === 0 && eligibleProjects.length === 0 && eligibleLogs.length === 0) {
      this.setStatus('pending');
      return;
    }

    this.setStatus('syncing');
    console.log(`[SyncService] Starting sync for user ${userId}. Pending: ${pendingTasks.length} tasks, ${pendingProjects.length} projects, ${pendingLogs.length} logs.`);

    try {
      const batch = writeBatch(firebaseDb);
      const syncedTaskIds: string[] = [];
      const syncedProjectIds: string[] = [];
      const syncedLogIds: string[] = [];
      const deletedTaskIds: string[] = [];
      const deletedProjectIds: string[] = [];
      const deletedLogIds: string[] = [];

      eligibleTasks.forEach(t => {
        const ref = doc(firebaseDb, 'users', userId, 'tasks', t.id);
        if (t.isDeleted) {
          batch.delete(ref);
          deletedTaskIds.push(t.id);
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { userId: _, lastSyncedAt: __, lastUpdatedAt: ___, isDeleted: ____, ...data } = t;
          batch.set(ref, data);
          syncedTaskIds.push(t.id);
        }
      });

      eligibleProjects.forEach(p => {
        const ref = doc(firebaseDb, 'users', userId, 'projects', p.id);
        if (p.isDeleted) {
          batch.delete(ref);
          deletedProjectIds.push(p.id);
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { userId: _, lastSyncedAt: __, lastUpdatedAt: ___, isDeleted: ____, ...data } = p;
          batch.set(ref, data);
          syncedProjectIds.push(p.id);
        }
      });

      eligibleLogs.forEach(l => {
        console.log(`[SyncService] Adding log ${l.id} to batch.`);
        const ref = doc(firebaseDb, 'users', userId, 'timeLogs', l.id);
        if (l.isDeleted) {
          batch.delete(ref);
          deletedLogIds.push(l.id);
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { userId: _, lastSyncedAt: __, lastUpdatedAt: ___, isDeleted: ____, ...data } = l;
          batch.set(ref, data);
          syncedLogIds.push(l.id);
        }
      });

      await batch.commit();
      console.log(`[SyncService] Firestore batch commit successful.`);

      // Update local timestamps
      await dexieDb.transaction('rw', [dexieDb.tasks, dexieDb.projects, dexieDb.timeLogs], async () => {
        const now = Date.now();
        if (syncedTaskIds.length > 0) {
          await dexieDb.tasks.where('id').anyOf(syncedTaskIds).modify({ lastSyncedAt: now });
        }
        if (syncedProjectIds.length > 0) {
          await dexieDb.projects.where('id').anyOf(syncedProjectIds).modify({ lastSyncedAt: now });
        }
        if (syncedLogIds.length > 0) {
          await dexieDb.timeLogs.where('id').anyOf(syncedLogIds).modify({ lastSyncedAt: now });
        }
        
        if (deletedTaskIds.length > 0) {
          await dexieDb.tasks.where('id').anyOf(deletedTaskIds).delete();
        }
        if (deletedProjectIds.length > 0) {
          await dexieDb.projects.where('id').anyOf(deletedProjectIds).delete();
        }
        if (deletedLogIds.length > 0) {
          await dexieDb.timeLogs.where('id').anyOf(deletedLogIds).delete();
        }
      });

      this.setStatus('synced');
    } catch (error) {
      console.error('[SyncService] Sync failed:', error);
      this.setStatus('error');
    }
  }

  scheduleSync(userId: string) {
    this.currentUserId = userId;
    this.setStatus('pending');
  }
}

export const syncService = new SyncService();
