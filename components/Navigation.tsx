'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { 
  ListTodo, 
  LayoutList, 
  Briefcase, 
  Database, 
  Cloud, 
  RefreshCw, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Calendar, 
  ChevronDown, 
  Plus, 
  Settings,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';
import { syncService, SyncStatus } from '@/lib/services/SyncService';
import { useAuth } from '@/lib/services/AuthContext';
import { useTheme } from '@/lib/services/ThemeContext';
import { localCustomViewService } from '@/lib/services/LocalCustomViewService';
import { CustomViewEntity } from '@/lib/services/Database';

interface NavigationProps {
  view?: 'all' | 'pending';
  setView?: (view: 'all' | 'pending') => void;
}

export function Navigation({ view: propsView }: NavigationProps) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [customViews, setCustomViews] = useState<CustomViewEntity[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const themeDropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  const currentView = propsView || searchParams.get('view') || 'all';
  const currentViewId = searchParams.get('viewId');

  // Load custom views
  useEffect(() => {
    const loadViews = async () => {
      const views = await localCustomViewService.getAllViews();
      setCustomViews(views);
    };
    loadViews();
  }, [searchParams]);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (themeDropdownRef.current && !themeDropdownRef.current.contains(event.target as Node)) {
        setIsThemeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Remember last view
  useEffect(() => {
    if (currentView === 'custom' && currentViewId) {
      localStorage.setItem('lastCustomViewId', currentViewId);
    }
  }, [currentView, currentViewId]);

  const lastCustomViewId = typeof window !== 'undefined' ? localStorage.getItem('lastCustomViewId') : null;
  const activeCustomView = customViews.find(v => v.id === currentViewId) || 
                          (lastCustomViewId ? customViews.find(v => v.id === lastCustomViewId) : null) ||
                          customViews[0];

  // Subscribe to sync status
  useEffect(() => {
    return syncService.subscribe(setSyncStatus);
  }, []);

  // Keyboard shortcut for manual sync (Ctrl+S / Cmd+S)
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (user) {
        syncService.syncNow();
      }
    }
  }, [user]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Prevent tab close if changes are unsaved
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (syncStatus === 'pending' || syncStatus === 'syncing') {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [syncStatus]);

  const renderSyncStatus = () => {
    if (!user) return null;

    switch (syncStatus) {
      case 'syncing':
        return (
          <div className="flex items-center gap-1.5 text-blue-500">
            <RefreshCw size={10} className="animate-spin" />
            <span className="text-[10px] uppercase font-bold tracking-tighter">Syncing...</span>
          </div>
        );
      case 'pending':
        return (
          <button 
            onClick={() => syncService.syncNow()}
            className="flex items-center gap-1.5 text-amber-500 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors group"
            title="Unsaved changes. Click to sync or press Ctrl+S"
          >
            <Clock size={10} />
            <span className="text-[10px] uppercase font-bold tracking-tighter">Unsaved (Ctrl+S)</span>
          </button>
        );
      case 'error':
        return (
          <div className="flex items-center gap-1.5 text-red-500">
            <AlertCircle size={10} />
            <span className="text-[10px] uppercase font-bold tracking-tighter">Sync Error</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-1.5 text-green-500">
            <CheckCircle size={10} />
            <span className="text-[10px] uppercase font-bold tracking-tighter">Synced</span>
          </div>
        );
    }
  };

  return (
    <div className="sticky top-0 z-50 bg-background/80 backdrop-blur">
      {/* Main Header */}
      <header className="border-b border-neutral-200 dark:border-neutral-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/">
            <h1 className="text-lg font-bold tracking-tight font-mono lowercase">retrotasks</h1>
          </Link>
          {renderSyncStatus()}
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex bg-neutral-100 dark:bg-neutral-900 rounded-md p-1 font-mono">
            <Link 
              href="/?view=all"
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/' && currentView === 'all' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
            >
              <LayoutList size={14} />
              All Tasks
            </Link>
            <Link 
              href="/?view=pending"
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/' && currentView === 'pending' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
            >
              <ListTodo size={14} />
              Pending Only
            </Link>

            <div className="w-[1px] bg-neutral-200 dark:bg-neutral-800 mx-1 my-1" />

            {customViews.length > 0 ? (
              <div className="relative flex items-center" ref={dropdownRef}>
                <Link 
                  href={`/?view=custom&viewId=${activeCustomView?.id}`}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-l text-xs transition-all ${pathname === '/' && currentView === 'custom' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
                >
                  <Settings size={14} />
                  {activeCustomView?.name || 'Custom View'}
                </Link>
                <button 
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className={`px-1.5 py-1.5 rounded-r border-l border-neutral-200 dark:border-neutral-700 text-xs transition-all ${pathname === '/' && currentView === 'custom' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
                >
                  <ChevronDown size={14} />
                </button>

                {isDropdownOpen && (
                  <div className="absolute top-full right-0 mt-1 w-48 bg-background border border-neutral-200 dark:border-neutral-800 rounded-md shadow-lg z-50 py-1 overflow-hidden">
                    {customViews.map(v => (
                      <Link
                        key={v.id}
                        href={`/?view=custom&viewId=${v.id}`}
                        onClick={() => setIsDropdownOpen(false)}
                        className={`block px-4 py-2 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${currentViewId === v.id ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-neutral-700 dark:text-neutral-300'}`}
                      >
                        {v.name}
                      </Link>
                    ))}
                    <div className="border-t border-neutral-100 dark:border-neutral-800 my-1" />
                    <Link
                      href="/?view=custom&new=true"
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      <Plus size={12} />
                      Create New
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <Link 
                href="/?view=custom&new=true"
                className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/' && searchParams.get('new') === 'true' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
              >
                <Plus size={14} />
                Create New
              </Link>
            )}

            <div className="w-[1px] bg-neutral-200 dark:bg-neutral-800 mx-1 my-1" />
            <Link 
              href="/projects"
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all ${pathname === '/projects' ? 'bg-white dark:bg-neutral-800 shadow-sm text-neutral-900 dark:text-neutral-100' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
            >
              <Briefcase size={14} />
              Projects
            </Link>
          </div>

          {/* Theme Switcher */}
          <div className="relative" ref={themeDropdownRef}>
            <button
              onClick={() => setIsThemeDropdownOpen(!isThemeDropdownOpen)}
              className="p-2 rounded-md bg-neutral-100 dark:bg-neutral-900 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
              title="Change theme"
            >
              {theme === 'light' && <Sun size={16} />}
              {theme === 'dark' && <Moon size={16} />}
              {theme === 'system' && <Monitor size={16} />}
            </button>

            {isThemeDropdownOpen && (
              <div className="absolute top-full right-0 mt-1 w-32 bg-background border border-neutral-200 dark:border-neutral-800 rounded-md shadow-lg z-50 py-1 overflow-hidden font-mono">
                <button
                  onClick={() => { setTheme('light'); setIsThemeDropdownOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-[10px] uppercase font-bold tracking-tighter hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${theme === 'light' ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-700 dark:text-neutral-300'}`}
                >
                  <Sun size={12} />
                  Light
                </button>
                <button
                  onClick={() => { setTheme('dark'); setIsThemeDropdownOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-[10px] uppercase font-bold tracking-tighter hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${theme === 'dark' ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-700 dark:text-neutral-300'}`}
                >
                  <Moon size={12} />
                  Dark
                </button>
                <button
                  onClick={() => { setTheme('system'); setIsThemeDropdownOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-[10px] uppercase font-bold tracking-tighter hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${theme === 'system' ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-700 dark:text-neutral-300'}`}
                >
                  <Monitor size={12} />
                  Auto
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Sub-header (Always Visible) */}
      <div className="border-b border-neutral-100 dark:border-neutral-900 bg-background/50 py-2">
        <div className="px-6 flex items-center gap-8 justify-center">
          <Link 
            href="/timesheet"
            className={`text-[10px] font-mono uppercase tracking-[0.2em] flex items-center gap-2 transition-colors ${pathname === '/timesheet' ? 'text-green-600 dark:text-green-400' : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'}`}
          >
            <Calendar size={12} />
            Timesheet
          </Link>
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
    </div>
  );
}
