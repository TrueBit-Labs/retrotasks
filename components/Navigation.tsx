'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ListTodo, LayoutList, Briefcase, ChevronDown, Database, Cloud } from 'lucide-react';

interface NavigationProps {
  view?: 'all' | 'pending';
  setView?: (view: 'all' | 'pending') => void;
}

export function Navigation({ view, setView }: NavigationProps) {
  const [isSubBarOpen, setIsSubBarOpen] = useState(false);
  const pathname = usePathname();

  // Keep sub-bar open if we are on the cloud-sync page
  useEffect(() => {
    if (pathname === '/cloud-sync') {
      setIsSubBarOpen(true);
    }
  }, [pathname]);

  return (
    <div className="sticky top-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur">
      {/* Main Header */}
      <header className="border-b border-neutral-200 dark:border-neutral-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/">
            <h1 className="text-lg font-bold tracking-tight font-mono lowercase">retrotasks</h1>
          </Link>
        </div>
        
        <div className="flex bg-neutral-100 dark:bg-neutral-900 rounded-md p-1 font-mono">
          <button 
            onClick={() => setView?.('all')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/' && view === 'all' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <LayoutList size={14} />
            All Tasks
          </button>
          <button 
            onClick={() => setView?.('pending')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/' && view === 'pending' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <ListTodo size={14} />
            Pending Only
          </button>
          <div className="w-[1px] bg-neutral-200 dark:bg-neutral-800 mx-1 my-1" />
          <Link 
            href="/projects"
            className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/projects' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <Briefcase size={14} />
            Projects
          </Link>
        </div>
      </header>

      {/* Sub-header (Toggled Bar) */}
      <div className={`overflow-hidden transition-all duration-300 ease-in-out border-b border-neutral-100 dark:border-neutral-900 bg-neutral-50/50 dark:bg-neutral-950/50 ${isSubBarOpen ? 'max-h-12 opacity-100' : 'max-h-0 opacity-0'}`}>
        <div className="px-6 py-2 flex items-center gap-6 justify-center">
          <Link 
            href="/cloud-sync"
            className={`text-[10px] font-mono uppercase tracking-[0.2em] flex items-center gap-2 transition-colors ${pathname === '/cloud-sync' ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <Cloud size={12} />
            Cloud Sync
          </Link>
          <Link 
            href="/db"
            className={`text-[10px] font-mono uppercase tracking-[0.2em] flex items-center gap-2 transition-colors ${pathname === '/db' ? 'text-purple-600 dark:text-purple-400' : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <Database size={12} />
            Database
          </Link>
        </div>
      </div>

      {/* Toggle Arrow - Centered Below Header */}
      <div className="flex justify-center -mb-4 relative">
        <button 
          onClick={() => setIsSubBarOpen(!isSubBarOpen)}
          className="bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 rounded-full p-0.5 shadow-sm transition-all hover:scale-110"
          aria-label="Toggle Sub Navigation"
        >
          <ChevronDown size={14} className={`transition-transform duration-300 ${isSubBarOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>
    </div>
  );
}
