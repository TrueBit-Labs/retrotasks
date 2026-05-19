'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Task, Project, ITaskService, IProjectService } from '@retrotasks/core';
import { TaskItem } from './TaskItem';

interface CurrentTaskProps {
  taskService: ITaskService;
  projectService: IProjectService;
  label?: string;
}

export const CurrentTask: React.FC<CurrentTaskProps> = ({ taskService, projectService, label }) => {
  const [runningTasks, setRunningTasks] = useState<Task[]>([]);
  const [projectColors, setProjectColors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadCurrentTasks = useCallback(async () => {
    const allTasks = await taskService.getAllTasks();
    const running = allTasks.filter(t => t.timerState === 'running');
    
    if (running.length > 0) {
        const allProjects = await projectService.getAllProjects();
        const idToSlug = await projectService.getProjectFullSlugs();
        
        const projectMap = new Map<string, Project>();
        const slugToId = new Map<string, string>();
        allProjects.forEach(p => {
          projectMap.set(p.id, p);
          const slug = idToSlug[p.id];
          if (slug) slugToId.set(slug, p.id);
        });

        const resolvedIdColors = new Map<string, string>();
        const getProjectColor = (id: string): string => {
          if (resolvedIdColors.has(id)) return resolvedIdColors.get(id)!;
          const p = projectMap.get(id);
          if (!p) return '#a855f7';
          if (p.color) {
            resolvedIdColors.set(id, p.color);
            return p.color;
          }
          if (p.parentId) {
            const parentColor = getProjectColor(p.parentId);
            resolvedIdColors.set(id, parentColor);
            return parentColor;
          }
          const defaultColor = '#a855f7';
          resolvedIdColors.set(id, defaultColor);
          return defaultColor;
        };

        const colors: Record<string, string> = {};
        const resolveSlugColor = (slug: string): string => {
          if (colors[slug]) return colors[slug];
          const id = slugToId.get(slug);
          if (id) return getProjectColor(id);
          const lastHyphen = slug.lastIndexOf('-');
          if (lastHyphen !== -1) {
            const parentSlug = slug.substring(0, lastHyphen);
            return resolveSlugColor(parentSlug);
          }
          return '#a855f7';
        };

        running.forEach(t => {
          if (t.projectId) {
            colors[t.projectId] = resolveSlugColor(t.projectId);
          }
        });

        setProjectColors(colors);
    }
    
    setRunningTasks(running);
    setLoading(false);
  }, [taskService, projectService]);

  useEffect(() => {
    loadCurrentTasks();
    const interval = setInterval(loadCurrentTasks, 2000);
    return () => clearInterval(interval);
  }, [loadCurrentTasks]);

  if (loading || runningTasks.length === 0) return null;

  return (
    <div className="flex flex-col py-4 max-w-4xl mx-auto w-full px-4 border-b border-neutral-100 dark:border-neutral-900 mb-4 bg-neutral-50/50 dark:bg-neutral-900/30 rounded-xl">
      <div className="mb-4 px-2 flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
        </span>
        <span className="text-[10px] font-mono text-green-600 dark:text-green-400 font-bold uppercase tracking-[0.2em]">Current Focus</span>
        {label && <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-[0.2em] ml-2">({label})</span>}
      </div>
      <div className="flex flex-col gap-1">
        {runningTasks.map(task => (
          <TaskItem 
            key={task.id}
            task={task} 
            onKeyDown={() => {}} // Read-only in this view for simplicity, or we can pass handlers
            onUpdate={loadCurrentTasks} 
            depth={0}
            projectColors={projectColors}
            taskService={taskService}
          />
        ))}
      </div>
    </div>
  );
};
