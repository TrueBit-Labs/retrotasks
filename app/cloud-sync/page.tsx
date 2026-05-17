'use client';

import React, { Suspense } from 'react';
import { Navigation } from '@/components/Navigation';
import { User, Shield, Key, Database, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/services/AuthContext';

export default function CloudSyncPage() {
  const { user, login, logout, loading } = useAuth();

  return (
    <main className="flex-1 min-h-screen bg-background text-foreground font-mono">
      <Suspense fallback={null}>
        <Navigation />
      </Suspense>

      <div className="max-w-3xl mx-auto py-12 px-6">
        <div className="space-y-12">
          {/* Profile Section */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <User className="text-neutral-400" size={20} />
              <h2 className="text-xs font-bold uppercase tracking-widest text-neutral-500">User Profile</h2>
            </div>
            <div className="bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 border-dashed">
              <div className="space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase text-neutral-400">Current Status</span>
                  {loading ? (
                    <span className="text-sm text-neutral-800 dark:text-neutral-200 animate-pulse">Checking...</span>
                  ) : user ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-green-600 dark:text-green-400 font-bold uppercase tracking-tighter">Authenticated</span>
                      <span className="text-[10px] text-neutral-400">({user.email})</span>
                    </div>
                  ) : (
                    <span className="text-sm text-neutral-800 dark:text-neutral-200 italic">Offline / Local-only</span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 leading-relaxed max-w-md">
                  {user 
                    ? "Your data is now syncing to Firebase. You can access your tasks and projects from any device."
                    : "Your data is currently stored locally in this browser's IndexedDB. Authentication is required to sync across devices."
                  }
                </p>
                {user && (
                   <button 
                    onClick={logout}
                    className="flex items-center gap-2 text-[10px] font-bold uppercase text-red-500 hover:text-red-600 transition-colors mt-2"
                   >
                     <LogOut size={12} />
                     Sign Out
                   </button>
                )}
              </div>
            </div>
          </section>

          {/* Firebase Section */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Shield className="text-blue-500" size={20} />
              <h2 className="text-xs font-bold uppercase tracking-widest text-neutral-500">Cloud Sync (Firebase)</h2>
            </div>
            {!user ? (
              <div className="bg-blue-50/30 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-lg p-8 text-center flex flex-col items-center gap-6">
                <div className="p-4 bg-blue-100 dark:bg-blue-900/30 rounded-full text-blue-600 dark:text-blue-400">
                  <Database size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-tighter">Ready for Integration</h3>
                  <p className="text-xs text-neutral-500 leading-relaxed max-w-xs mx-auto">
                    Click below to begin the setup for Firebase authentication and real-time database synchronization.
                  </p>
                </div>
                <button 
                  onClick={login}
                  disabled={loading}
                  className="bg-neutral-900 dark:bg-white text-white dark:text-black px-6 py-2.5 rounded text-xs font-bold uppercase tracking-widest hover:opacity-80 transition-opacity disabled:opacity-50"
                >
                  {loading ? "Please wait..." : "Authenticate with Google"}
                </button>
              </div>
            ) : (
              <div className="bg-green-50/30 dark:bg-green-900/10 border border-green-100 dark:border-green-900/30 rounded-lg p-8 text-center flex flex-col items-center gap-6">
                <div className="p-4 bg-green-100 dark:bg-green-900/30 rounded-full text-green-600 dark:text-green-400">
                  <Database size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-tighter">Sync Active</h3>
                  <p className="text-xs text-neutral-500 leading-relaxed max-w-xs mx-auto">
                    Real-time synchronization is active. Your cloud data is displayed alongside your local data in the main workspace.
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Details */}
          <section className="pt-8 border-t border-neutral-100 dark:border-neutral-900">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-neutral-400 tracking-widest">
                  <Key size={12} />
                  Privacy
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Authentication uses Firebase Auth. Your email is only used for account identity and is never shared.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-neutral-400 tracking-widest">
                  <Database size={12} />
                  Data Ownership
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  You can export your local IndexedDB data at any time from the Database Viewer (/db).
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
      
      <footer className="p-12 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        retrotasks v1.0 • secure cloud transit
      </footer>
    </main>
  );
}
