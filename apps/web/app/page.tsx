'use client';

import { useMemo, Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { TaskTree, CurrentTask } from '@retrotasks/ui';
import { Navigation } from '@retrotasks/ui';
import { FilterToolbar } from '@retrotasks/ui';
import { useAuth } from '@retrotasks/core';
import { localTaskService, localProjectService } from '@retrotasks/core';
import { CloudTaskService, CloudProjectService } from '@retrotasks/core';
import { TaskFilters, CustomViewEntity } from '@retrotasks/core';
import { Project } from '@retrotasks/core';

function HomeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const view = searchParams.get('view') || 'all';
  const viewId = searchParams.get('viewId');
  const isNew = searchParams.get('new') === 'true';
  const { user } = useAuth();
  
  const [activeFilters, setActiveFilters] = useState<TaskFilters | null>(null);
  const [allProjects, setAllProjects] = useState<Project[]>([]);

  const services = useMemo(() => {
    const isCloud = !!user;
    return {
      taskService: isCloud ? new CloudTaskService(user.uid) : localTaskService,
      projectService: isCloud ? new CloudProjectService(user.uid) : localProjectService
    };
  }, [user]);

  // Load all projects for the filter toolbar
  useEffect(() => {
    services.projectService.getAllProjects().then(setAllProjects);
  }, [services]);

  const handleSaved = (newView: CustomViewEntity) => {
    // If it was a new view, redirect to its ID
    if (isNew) {
      router.push(`/?view=custom&viewId=${newView.id}`);
    }
  };

  return (
    <main className="flex-1 overflow-auto bg-background text-foreground">
      <Suspense fallback={null}>
        <Navigation view={view} />
      </Suspense>

      {view === 'custom' && (
        <FilterToolbar 
          viewId={viewId}
          isNew={isNew}
          projects={allProjects}
          onFiltersChange={setActiveFilters}
          onSaved={handleSaved}
        />
      )}

      <div className="max-w-4xl mx-auto py-8 mt-4">
        {user && (
          <CurrentTask 
            taskService={new CloudTaskService(user.uid)} 
            projectService={new CloudProjectService(user.uid)}
            label="Cloud"
          />
        )}
        
        <CurrentTask 
          taskService={localTaskService} 
          projectService={localProjectService}
          label={user ? "Local" : undefined}
        />

        {user && (
          <>
            <TaskTree 
              filterPending={view === 'pending'}
              customFilters={view === 'custom' ? activeFilters : undefined}
              taskService={new CloudTaskService(user.uid)}
              projectService={new CloudProjectService(user.uid)}
              label="Cloud Workspace"
            />
            <hr className="my-12 border-t-2 border-dashed border-neutral-200 dark:border-neutral-800" />
          </>
        )}
        
        <TaskTree 
          filterPending={view === 'pending'}
          customFilters={view === 'custom' ? activeFilters : undefined}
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
