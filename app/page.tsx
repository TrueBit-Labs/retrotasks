'use client';

import { useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { TaskTree } from '@/components/TaskTree';
import { Navigation } from '@/components/Navigation';
import { useAuth } from '@/lib/services/AuthContext';
import { localTaskService } from '@/lib/services/CachedTaskService';
import { localProjectService } from '@/lib/services/CachedProjectService';
import { CloudTaskService } from '@/lib/services/CloudTaskService';
import { CloudProjectService } from '@/lib/services/CloudProjectService';

function HomeContent() {
  const searchParams = useSearchParams();
  const view = (searchParams.get('view') as 'all' | 'pending') || 'all';
  const { user } = useAuth();

  const cloudServices = useMemo(() => {
    if (!user) return null;
    return {
      taskService: new CloudTaskService(user.uid),
      projectService: new CloudProjectService(user.uid)
    };
  }, [user]);

  return (
    <main className="flex-1 overflow-auto bg-white dark:bg-black">
      <Suspense fallback={null}>
        <Navigation view={view} />
      </Suspense>

      <div className="max-w-4xl mx-auto py-8 mt-4">
        {cloudServices && (
          <>
            <TaskTree 
              filterPending={view === 'pending'} 
              taskService={cloudServices.taskService}
              projectService={cloudServices.projectService}
              label="Cloud Workspace"
            />
            <hr className="my-12 border-t-2 border-dashed border-neutral-200 dark:border-neutral-800" />
          </>
        )}
        
        <TaskTree 
          filterPending={view === 'pending'} 
          taskService={localTaskService}
          projectService={localProjectService}
          label={user ? "Local Workspace (Offline)" : undefined}
        />
      </div>
      
      <footer className="p-8 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        Shift+Tab to outdent • Tab to indent • Enter for new task
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="p-8 font-mono text-sm text-neutral-400">Loading workspace...</div>}>
      <HomeContent />
    </Suspense>
  );
}
