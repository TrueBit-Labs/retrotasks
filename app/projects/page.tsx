'use client';

import { useMemo, Suspense } from 'react';
import { ProjectTree } from '@/components/ProjectTree';
import { Navigation } from '@/components/Navigation';
import { useAuth } from '@/lib/services/AuthContext';
import { localProjectService } from '@/lib/services/CachedProjectService';
import { CloudProjectService } from '@/lib/services/CloudProjectService';

export default function ProjectsPage() {
  const { user } = useAuth();

  const cloudProjectService = useMemo(() => {
    if (!user) return null;
    return new CloudProjectService(user.uid);
  }, [user]);

  return (
    <main className="flex-1 overflow-auto bg-background text-foreground">
      <Suspense fallback={null}>
        <Navigation />
      </Suspense>

      <div className="max-w-4xl mx-auto py-8 mt-4">
        <div className="px-4 mb-6">
          <p className="text-xs text-neutral-500 font-mono uppercase tracking-widest leading-relaxed text-center">
            Manage your project hierarchy here. Use <span className="text-neutral-800 dark:text-neutral-200">#color</span> (e.g. #red, #34d399) to tag colors.
          </p>
        </div>

        {cloudProjectService && (
          <>
            <ProjectTree projectService={cloudProjectService} label="Cloud Projects" />
            <hr className="my-12 border-t-2 border-dashed border-neutral-200 dark:border-neutral-800" />
          </>
        )}
        
        <ProjectTree 
          projectService={localProjectService} 
          label={user ? "Local Projects (Offline)" : undefined} 
        />
      </div>
      
      <footer className="p-8 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        Shift+Tab to outdent • Tab to indent • Enter for new project
      </footer>
    </main>
  );
}
