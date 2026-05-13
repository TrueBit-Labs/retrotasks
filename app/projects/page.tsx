'use client';

import { ProjectTree } from '@/components/ProjectTree';
import Link from 'next/link';
import { LayoutList, Briefcase } from 'lucide-react';

export default function ProjectsPage() {
  return (
    <main className="flex-1 overflow-auto bg-white dark:bg-black">
      <header className="sticky top-0 z-10 bg-white/80 dark:bg-black/80 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight font-mono">retrotasks</h1>
        
        <div className="flex bg-neutral-100 dark:bg-neutral-900 rounded-md p-1 font-mono">
          <Link 
            href="/"
            className="flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
          >
            <LayoutList size={14} />
            Tasks
          </Link>
          <div 
            className="flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100"
          >
            <Briefcase size={14} />
            Projects
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto py-8">
        <div className="px-4 mb-6">
          <p className="text-xs text-neutral-500 font-mono uppercase tracking-widest leading-relaxed">
            Manage your project hierarchy here. Use <span className="text-neutral-800 dark:text-neutral-200">#color</span> (e.g. #red, #34d399) to tag colors.
          </p>
        </div>
        <ProjectTree />
      </div>
      
      <footer className="p-8 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        Shift+Tab to outdent • Tab to indent • Enter for new project
      </footer>
    </main>
  );
}
