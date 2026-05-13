'use client';

import { useState } from 'react';
import { TaskTree } from '@/components/TaskTree';
import { ListTodo, LayoutList, Briefcase } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const [view, setView] = useState<'all' | 'pending'>('all');

  return (
    <main className="flex-1 overflow-auto bg-white dark:bg-black">
      <header className="sticky top-0 z-10 bg-white/80 dark:bg-black/80 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold tracking-tight font-mono">retrotasks</h1>
        
        <div className="flex bg-neutral-100 dark:bg-neutral-900 rounded-md p-1 font-mono">
          <button 
            onClick={() => setView('all')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${view === 'all' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <LayoutList size={14} />
            All Tasks
          </button>
          <button 
            onClick={() => setView('pending')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${view === 'pending' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <ListTodo size={14} />
            Pending Only
          </button>
          <div className="w-[1px] bg-neutral-200 dark:bg-neutral-800 mx-1 my-1" />
          <Link 
            href="/projects"
            className="flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
          >
            <Briefcase size={14} />
            Projects
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto py-8">
        <TaskTree filterPending={view === 'pending'} />
      </div>
      
      <footer className="p-8 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        Shift+Tab to outdent • Tab to indent • Enter for new task
      </footer>
    </main>
  );
}
