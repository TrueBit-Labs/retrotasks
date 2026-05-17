'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { Navigation } from '@/components/Navigation';
import { useAuth } from '@/lib/services/AuthContext';
import { localTimeLogService } from '@/lib/services/CachedTimeLogService';
import { CloudTimeLogService } from '@/lib/services/CloudTimeLogService';
import { localProjectService } from '@/lib/services/CachedProjectService';
import { CloudProjectService } from '@/lib/services/CloudProjectService';
import { TimeLogEntity } from '@/lib/services/Database';
import { Calendar, Clock, Briefcase } from 'lucide-react';

export default function TimesheetPage() {
  const { user, loading: authLoading } = useAuth();
  const [logs, setLogs] = useState<TimeLogEntity[]>([]);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const services = useMemo(() => {
    if (authLoading) return null;
    const isCloud = !!user;
    return {
      timeLogService: isCloud ? new CloudTimeLogService(user.uid) : localTimeLogService,
      projectService: isCloud ? new CloudProjectService(user.uid) : localProjectService
    };
  }, [user, authLoading]);

  useEffect(() => {
    if (!services) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const [allLogs, slugs] = await Promise.all([
          services.timeLogService.getAllLogs(),
          services.projectService.getProjectFullSlugs()
        ]);
        setLogs(allLogs);
        setProjectNames(slugs);
      } catch (error) {
        console.error('Failed to load timesheet data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [services]);

  // Group logs by date
  const dailyGroups = useMemo(() => {
    const groups: Record<string, Record<string, number>> = {};
    
    logs.forEach(log => {
      const date = log.date;
      const projectId = log.projectId || 'Unassigned';
      
      if (!groups[date]) groups[date] = {};
      groups[date][projectId] = (groups[date][projectId] || 0) + log.duration;
    });

    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs]);

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs}h ${mins}m`;
  };

  if (loading || authLoading) {
    return (
      <main className="flex-1 bg-background text-foreground font-mono">
        <Suspense fallback={null}>
          <Navigation />
        </Suspense>
        <div className="p-8 text-neutral-400 text-sm">Loading reports...</div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-background text-foreground font-mono overflow-auto">
      <Suspense fallback={null}>
        <Navigation />
      </Suspense>

      <div className="max-w-4xl mx-auto py-12 px-6">
        <header className="mb-12 border-b border-neutral-200 dark:border-neutral-800 pb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-widest text-neutral-800 dark:text-neutral-200 mb-2">Daily Timesheet</h1>
            <p className="text-xs text-neutral-500 uppercase tracking-widest">Time breakdown by project and date</p>
          </div>
          <div className="bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 rounded-lg flex items-center gap-4">
            <Clock className="text-blue-500" size={20} />
            <div>
               <div className="text-[10px] text-neutral-400 uppercase">Total Tracked</div>
               <div className="text-sm font-bold">{formatDuration(logs.reduce((acc, l) => acc + l.duration, 0))}</div>
            </div>
          </div>
        </header>

        {dailyGroups.length === 0 ? (
          <div className="p-20 border-2 border-dashed border-neutral-100 dark:border-neutral-900 rounded-xl text-center">
            <Calendar size={32} className="mx-auto text-neutral-300 mb-4" />
            <p className="text-neutral-500 text-sm">No time logs found yet. Start a timer to see data here.</p>
          </div>
        ) : (
          <div className="space-y-12">
            {dailyGroups.map(([date, projectDurations]) => {
              const totalForDay = Object.values(projectDurations).reduce((a, b) => a + b, 0);
              return (
                <section key={date} className="relative">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="bg-neutral-900 dark:bg-white text-white dark:text-black px-3 py-1 rounded text-xs font-bold tracking-tighter uppercase">
                      {new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </div>
                    <div className="h-[1px] flex-1 bg-neutral-100 dark:bg-neutral-900" />
                    <div className="text-[10px] text-neutral-400 uppercase font-bold tracking-widest">
                      {formatDuration(totalForDay)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(projectDurations).sort((a, b) => b[1] - a[1]).map(([pId, duration]) => (
                      <div key={pId} className="flex items-center justify-between p-4 bg-neutral-50/50 dark:bg-neutral-900/30 border border-neutral-100 dark:border-neutral-900 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <Briefcase size={14} className="text-neutral-400 shrink-0" />
                          <span className="text-xs font-bold truncate uppercase tracking-tighter">
                            {pId === 'Unassigned' ? 'Personal / Unassigned' : (projectNames[pId] || pId)}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-500 shrink-0 tabular-nums font-bold">
                          {formatDuration(duration)}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <footer className="p-12 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        retrotasks • granular productivity engine
      </footer>
    </main>
  );
}
