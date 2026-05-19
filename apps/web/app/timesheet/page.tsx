'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { Navigation } from '@retrotasks/ui';
import { useAuth } from '@retrotasks/core';
import { localTimeLogService } from '@retrotasks/core';
import { CloudTimeLogService } from '@retrotasks/core';
import { localProjectService } from '@retrotasks/core';
import { CloudProjectService } from '@retrotasks/core';
import { localTaskService } from '@retrotasks/core';
import { CloudTaskService } from '@retrotasks/core';
import { TimeLogEntity } from '@retrotasks/core';
import { Task } from '@retrotasks/core';
import { Calendar, Clock, Briefcase, BarChart2, CheckCircle } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  LineChart,
  Line,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  Cell
} from 'recharts';

type ViewMode = 'daily' | 'weekly';

export default function TimesheetPage() {
  const { user, loading: authLoading } = useAuth();
  const [logs, setLogs] = useState<TimeLogEntity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  const services = useMemo(() => {
    if (authLoading) return null;
    const isCloud = !!user;
    return {
      timeLogService: isCloud ? new CloudTimeLogService(user.uid) : localTimeLogService,
      projectService: isCloud ? new CloudProjectService(user.uid) : localProjectService,
      taskService: isCloud ? new CloudTaskService(user.uid) : localTaskService,
    };
  }, [user, authLoading]);

  useEffect(() => {
    if (!services) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const [allLogs, allTasks, slugs] = await Promise.all([
          services.timeLogService.getAllLogs(),
          services.taskService.getAllTasks(),
          services.projectService.getProjectFullSlugs()
        ]);
        setLogs(allLogs);
        setTasks(allTasks);
        setProjectNames(slugs);
      } catch (error) {
        console.error('Failed to load timesheet data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [services]);

  // Chart Data: Time Spent per Project
  const timeChartData = useMemo(() => {
    const getWeekNumber = (date: Date) => {
      const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
      const dayNum = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
      return weekNo;
    };

    const getBin = (dateInput: number | string | Date) => {
      const date = new Date(dateInput);
      if (isNaN(date.getTime())) return 'Invalid Date';
      if (viewMode === 'daily') return date.toISOString().split('T')[0];
      const year = date.getFullYear();
      const week = getWeekNumber(date);
      return `${year}-W${week.toString().padStart(2, '0')}`;
    };

    const bins: Record<string, Record<string, number>> = {};
    const projectsInPlay = new Set<string>();

    logs.forEach(log => {
      const bin = getBin(log.timestamp);
      const pId = log.projectId || 'Unassigned';
      projectsInPlay.add(pId);
      
      if (!bins[bin]) bins[bin] = {};
      bins[bin][pId] = (bins[bin][pId] || 0) + (log.duration / 3600); // hours
    });

    return Object.entries(bins)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([bin, projects]) => ({
        name: bin,
        ...projects
      }))
      .slice(-14); // Last 14 bins
  }, [logs, viewMode]);

  const projectIds = useMemo(() => {
    const ids = new Set<string>();
    logs.forEach(l => ids.add(l.projectId || 'Unassigned'));
    return Array.from(ids);
  }, [logs]);

  // Chart Data: Tasks Completed
  const taskChartData = useMemo(() => {
    const getWeekNumber = (date: Date) => {
      const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
      const dayNum = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
      return weekNo;
    };

    const getBin = (dateInput: string | number | Date) => {
      const date = new Date(dateInput);
      if (viewMode === 'daily') return date.toISOString().split('T')[0];
      const year = date.getFullYear();
      const week = getWeekNumber(date);
      return `${year}-W${week.toString().padStart(2, '0')}`;
    };

    const bins: Record<string, number> = {};
    
    tasks.forEach(task => {
      if (task.isCompleted && task.completedAt) {
        const bin = getBin(task.completedAt);
        bins[bin] = (bins[bin] || 0) + 1;
      }
    });

    return Object.entries(bins)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([bin, count]) => ({
        name: bin,
        completed: count
      }))
      .slice(-14);
  }, [tasks, viewMode]);

  // Tabular breakdown (stays as is, daily)
  const dailyGroups = useMemo(() => {
    const groups: Record<string, Record<string, number>> = {};
    
    logs.forEach(log => {
      const dateStr = new Date(log.timestamp).toISOString().split('T')[0];
      const projectId = log.projectId || 'Unassigned';
      
      if (!groups[dateStr]) groups[dateStr] = {};
      groups[dateStr][projectId] = (groups[dateStr][projectId] || 0) + log.duration;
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

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <main className="flex-1 bg-background text-foreground font-mono overflow-auto">
      <Suspense fallback={null}>
        <Navigation />
      </Suspense>

      <div className="max-w-6xl mx-auto py-12 px-6">
        <header className="mb-12 border-b border-neutral-200 dark:border-neutral-800 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-widest text-neutral-800 dark:text-neutral-200 mb-2">Performance Analytics</h1>
            <p className="text-xs text-neutral-500 uppercase tracking-widest">Time and task metrics distribution</p>
          </div>
          
          <div className="flex items-center gap-4">
             <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-md border border-neutral-200 dark:border-neutral-800">
               <button 
                 onClick={() => setViewMode('daily')}
                 className={`px-3 py-1 text-[10px] uppercase font-bold tracking-tighter rounded transition-all ${viewMode === 'daily' ? 'bg-white dark:bg-neutral-800 shadow-sm text-black dark:text-white' : 'text-neutral-500 hover:text-neutral-700'}`}
               >
                 Daily
               </button>
               <button 
                 onClick={() => setViewMode('weekly')}
                 className={`px-3 py-1 text-[10px] uppercase font-bold tracking-tighter rounded transition-all ${viewMode === 'weekly' ? 'bg-white dark:bg-neutral-800 shadow-sm text-black dark:text-white' : 'text-neutral-500 hover:text-neutral-700'}`}
               >
                 Weekly
               </button>
             </div>

             <div className="flex bg-neutral-100 dark:bg-neutral-900 p-1 rounded-md border border-neutral-200 dark:border-neutral-800">
               <button 
                 onClick={() => setChartType('bar')}
                 className={`px-3 py-1 text-[10px] uppercase font-bold tracking-tighter rounded transition-all ${chartType === 'bar' ? 'bg-white dark:bg-neutral-800 shadow-sm text-black dark:text-white' : 'text-neutral-500 hover:text-neutral-700'}`}
               >
                 Bar
               </button>
               <button 
                 onClick={() => setChartType('line')}
                 className={`px-3 py-1 text-[10px] uppercase font-bold tracking-tighter rounded transition-all ${chartType === 'line' ? 'bg-white dark:bg-neutral-800 shadow-sm text-black dark:text-white' : 'text-neutral-500 hover:text-neutral-700'}`}
               >
                 Line
               </button>
             </div>

             <div className="bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-4 py-2 rounded-lg flex items-center gap-4">
                <Clock className="text-blue-500" size={16} />
                <div>
                  <div className="text-[9px] text-neutral-400 uppercase">Total Time</div>
                  <div className="text-xs font-bold leading-none">{formatDuration(logs.reduce((acc, l) => acc + l.duration, 0))}</div>
                </div>
             </div>
          </div>
        </header>

        {/* Graphs Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-16">
          <div className="bg-neutral-50/50 dark:bg-neutral-900/20 border border-neutral-100 dark:border-neutral-900 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-6 text-neutral-400">
              <BarChart2 size={14} />
              <h2 className="text-[10px] font-bold uppercase tracking-widest">Hours per Project</h2>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'bar' ? (
                  <BarChart data={timeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888822" />
                    <XAxis 
                      dataKey="name" 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      height={20}
                    />
                    <YAxis 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      width={40}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#111', border: 'none', borderRadius: '4px', fontSize: '10px', color: '#fff' }}
                      itemStyle={{ padding: '2px 0' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '9px', paddingTop: '20px' }} />
                    {projectIds.map((id, index) => (
                      <Bar 
                        key={id} 
                        dataKey={id} 
                        name={id === 'Unassigned' ? 'Personal' : (projectNames[id] || id)} 
                        stackId="a" 
                        fill={COLORS[index % COLORS.length]} 
                        radius={[0, 0, 0, 0]}
                      />
                    ))}
                  </BarChart>
                ) : (
                  <LineChart data={timeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888822" />
                    <XAxis 
                      dataKey="name" 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      height={20}
                    />
                    <YAxis 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      width={40}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#111', border: 'none', borderRadius: '4px', fontSize: '10px', color: '#fff' }}
                      itemStyle={{ padding: '2px 0' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '9px', paddingTop: '20px' }} />
                    {projectIds.map((id, index) => (
                      <Line 
                        key={id} 
                        type="monotone"
                        dataKey={id} 
                        name={id === 'Unassigned' ? 'Personal' : (projectNames[id] || id)} 
                        stroke={COLORS[index % COLORS.length]} 
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        activeDot={{ r: 4 }}
                      />
                    ))}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-neutral-50/50 dark:bg-neutral-900/20 border border-neutral-100 dark:border-neutral-900 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-6 text-neutral-400">
              <CheckCircle size={14} />
              <h2 className="text-[10px] font-bold uppercase tracking-widest">Completed Tasks</h2>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'bar' ? (
                  <BarChart data={taskChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888822" />
                    <XAxis 
                      dataKey="name" 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      height={20}
                    />
                    <YAxis 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      allowDecimals={false}
                      width={30}
                    />
                    <Tooltip 
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ backgroundColor: '#111', border: 'none', borderRadius: '4px', fontSize: '10px', color: '#fff' }}
                    />
                    <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]}>
                      {taskChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill="#10b981" fillOpacity={0.8} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <LineChart data={taskChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888822" />
                    <XAxis 
                      dataKey="name" 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      height={20}
                    />
                    <YAxis 
                      fontSize={9} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: '#888' }}
                      allowDecimals={false}
                      width={30}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#111', border: 'none', borderRadius: '4px', fontSize: '10px', color: '#fff' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="completed" 
                      stroke="#10b981" 
                      strokeWidth={2}
                      dot={{ r: 2 }}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400 mb-8 border-b border-neutral-100 dark:border-neutral-900 pb-2">Daily Breakdown</h2>
          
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

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
      </div>

      <footer className="p-12 text-center text-[10px] text-neutral-400 font-mono uppercase tracking-widest">
        retrotasks • granular productivity engine
      </footer>
    </main>
  );
}
