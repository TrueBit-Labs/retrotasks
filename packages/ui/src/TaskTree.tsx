'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Task } from '@retrotasks/core';
import { Project } from '@retrotasks/core';
import { ITaskService } from '@retrotasks/core';
import { IProjectService } from '@retrotasks/core';
import { TaskFilters } from '@retrotasks/core';
import { TaskItem } from './TaskItem';

interface TaskTreeProps {
  filterPending?: boolean;
  customFilters?: TaskFilters | null;
  taskService: ITaskService;
  projectService: IProjectService;
  label?: string;
}

export const TaskTree: React.FC<TaskTreeProps> = ({ 
  filterPending = false,
  customFilters,
  taskService,
  projectService,
  label
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectColors, setProjectColors] = useState<Record<string, string>>({});
  const [projectSlugs, setProjectSlugs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    const allTasks = await taskService.getAllTasks();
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

    allProjects.forEach(p => getProjectColor(p.id));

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

    allTasks.forEach(t => {
      if (t.projectId) {
        colors[t.projectId] = resolveSlugColor(t.projectId);
      }
    });

    slugToId.forEach((id, slug) => {
      colors[slug] = getProjectColor(id);
    });

    setProjectColors(colors);
    setProjectSlugs(idToSlug);
    setTasks(allTasks);
    setLoading(false);
  }, [taskService, projectService]);

  useEffect(() => {
    loadTasks();
    const interval = setInterval(loadTasks, 2000);
    return () => clearInterval(interval);
  }, [loadTasks]);

  // Filtering Logic
  const filteredTasks = useMemo(() => {
    if (!customFilters && !filterPending) return tasks;

    const matches = (t: Task): boolean => {
      // 1. Status Filter
      if (filterPending && t.isCompleted) return false;
      if (customFilters) {
        if (customFilters.status === 'pending' && t.isCompleted) return false;
        if (customFilters.status === 'completed' && !t.isCompleted) return false;

        // 2. Project Filter
        if (customFilters.projectIds.length > 0) {
          if (!t.projectId) return false;
          
          // Resolve selected Project IDs (UUIDs) to their full Slugs
          const selectedSlugs = customFilters.projectIds
            .map(id => projectSlugs[id])
            .filter(Boolean);

          const hasProjectMatch = selectedSlugs.some(slug => 
            t.projectId === slug || t.projectId?.startsWith(`${slug}-`)
          );
          if (!hasProjectMatch) return false;
        }

        // 3. Date Filter
        if (customFilters.dateType !== 'any') {
          if (!t.deadline) return false;
          
          // Normalize both dates to midnight for comparison
          const deadline = new Date(t.deadline);
          deadline.setHours(0, 0, 0, 0);
          
          const now = new Date();
          now.setHours(0, 0, 0, 0);

          if (customFilters.dateType === 'relative') {
            if (customFilters.relativeDates.length === 0) return true;

            const tomorrow = new Date(now);
            tomorrow.setDate(now.getDate() + 1);
            const next7 = new Date(now);
            next7.setDate(now.getDate() + 7);

            return customFilters.relativeDates.some(rd => {
              switch (rd) {
                case 'today':
                  return deadline.getTime() === now.getTime();
                case 'tomorrow':
                  return deadline.getTime() === tomorrow.getTime();
                case 'overdue':
                  return deadline.getTime() < now.getTime() && !t.isCompleted;
                case 'next7days':
                  return deadline.getTime() >= now.getTime() && deadline.getTime() <= next7.getTime();
                default:
                  return false;
              }
            });
          } else if (customFilters.dateType === 'exact') {
            if (customFilters.exactDateStart) {
               const start = new Date(customFilters.exactDateStart);
               start.setHours(0, 0, 0, 0);
               if (deadline < start) return false;
            }
            if (customFilters.exactDateEnd) {
               const end = new Date(customFilters.exactDateEnd);
               end.setHours(0, 0, 0, 0);
               if (deadline > end) return false;
            }
          }
        }
      }
      return true;
    };

    const visibleIds = new Set<string>();
    const taskMap = new Map<string, Task>(tasks.map(t => [t.id, t]));

    tasks.forEach(t => {
      if (matches(t)) {
        visibleIds.add(t.id);
        // Add all ancestors to ensure tree path is visible
        let curr = t;
        while (curr.parentId) {
          const parent = taskMap.get(curr.parentId);
          if (parent) {
            visibleIds.add(parent.id);
            curr = parent;
          } else break;
        }
      }
    });

    return tasks.filter(t => visibleIds.has(t.id));
  }, [tasks, customFilters, filterPending]);

  const handleKeyDown = async (e: React.KeyboardEvent, id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const target = e.target as HTMLTextAreaElement;

    if (e.key === 'Enter') {
      e.preventDefault();

      if (target.value === '' && task.parentId) {
        const parent = tasks.find(t => t.id === task.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;

        setTasks(prev => {
          const shifted = prev.map(t => 
            t.parentId === newParentId && t.order >= newOrder
              ? new Task({ ...t, order: t.order + 1 })
              : t
          );
          return shifted.map(t => 
            t.id === task.id 
              ? new Task({ ...t, parentId: newParentId, order: newOrder }) 
              : t
          );
        });

        setTimeout(() => {
          const el = document.getElementById(`task-input-${task.id}`);
          if (el) el.focus();
        }, 0);

        (async () => {
          const newSiblings = tasks.filter(t => t.parentId === newParentId && t.order >= newOrder);
          for (const s of newSiblings) {
            await taskService.updateOrder(s.id, s.order + 1);
          }
          await taskService.moveTask(task.id, newParentId, newOrder);
          await loadTasks();
        })();
        return;
      }

      const newId = crypto.randomUUID();
      const newTask = new Task({
        id: newId,
        text: '',
        isCompleted: false,
        completedAt: null,
        parentId: task.parentId,
        projectId: task.projectId,
        deadline: null,
        timeSpent: 0,
        timerState: 'idle',
        lastStartedAt: null,
        order: task.order + 1
      });

      setTasks(prev => {
        const updated = prev.map(t => 
          t.parentId === task.parentId && t.order > task.order 
            ? new Task({ ...t, order: t.order + 1 }) 
            : t
        );
        return [...updated, newTask];
      });

      setTimeout(() => {
        const el = document.getElementById(`task-input-${newId}`);
        if (el) el.focus();
      }, 0);

      (async () => {
        const siblings = tasks.filter(t => t.parentId === task.parentId && t.order > task.order);
        for (const sibling of siblings) {
          await taskService.updateOrder(sibling.id, sibling.order + 1);
        }
        await taskService.createTask({
          id: newId,
          text: '',
          parentId: task.parentId,
          order: task.order + 1
        });
        await loadTasks();
      })();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        if (task.parentId) {
          const parent = tasks.find(t => t.id === task.parentId);
          const newParentId = parent?.parentId || null;
          const newOrder = (parent?.order || 0) + 1;
          
          setTasks(prev => {
            const shifted = prev.map(t => 
              t.parentId === newParentId && t.order >= newOrder
                ? new Task({ ...t, order: t.order + 1 })
                : t
            );
            return shifted.map(t => 
              t.id === task.id 
                ? new Task({ ...t, parentId: newParentId, order: newOrder }) 
                : t
            );
          });

          setTimeout(() => {
            const el = document.getElementById(`task-input-${task.id}`);
            if (el) el.focus();
          }, 0);

          (async () => {
            const newSiblings = tasks.filter(t => t.parentId === newParentId && t.order >= newOrder);
            for (const s of newSiblings) {
              await taskService.updateOrder(s.id, s.order + 1);
            }
            await taskService.moveTask(task.id, newParentId, newOrder);
            await loadTasks();
          })();
        }
      } else {
        const siblings = tasks.filter(t => t.parentId === task.parentId && t.order < task.order);
        if (siblings.length > 0) {
          const prevSibling = siblings.sort((a, b) => b.order - a.order)[0];
          const children = tasks.filter(t => t.parentId === prevSibling.id);
          const newOrder = children.length > 0 ? Math.max(...children.map(c => c.order)) + 1 : 0;
          
          setTasks(prev => prev.map(t => 
            t.id === task.id 
              ? new Task({ ...t, parentId: prevSibling.id, order: newOrder }) 
              : t
          ));

          setTimeout(() => {
            const el = document.getElementById(`task-input-${task.id}`);
            if (el) el.focus();
          }, 0);

          (async () => {
            await taskService.moveTask(task.id, prevSibling.id, newOrder);
            await loadTasks();
          })();
        }
      }
    } else if (e.key === 'Backspace') {
      if (((target.selectionStart === 0 && target.selectionEnd === 0) || target.value === '') && task.parentId) {
        e.preventDefault();
        const parent = tasks.find(t => t.id === task.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;
        
        setTasks(prev => {
          const shifted = prev.map(t => 
            t.parentId === newParentId && t.order >= newOrder
              ? new Task({ ...t, order: t.order + 1 })
              : t
          );
          return shifted.map(t => 
            t.id === task.id 
              ? new Task({ ...t, parentId: newParentId, order: newOrder }) 
              : t
          );
        });

        setTimeout(() => {
          const el = document.getElementById(`task-input-${task.id}`);
          if (el) el.focus();
        }, 0);

        (async () => {
          const newSiblings = tasks.filter(t => t.parentId === newParentId && t.order >= newOrder);
          for (const s of newSiblings) {
            await taskService.updateOrder(s.id, s.order + 1);
          }
          await taskService.moveTask(task.id, newParentId, newOrder);
          await loadTasks();
        })();
        return;
      }

      if (target.value === '' && !task.parentId) {
        e.preventDefault();
        const currentIndex = tasks.findIndex(t => t.id === id);
        const prevTask = currentIndex > 0 ? tasks[currentIndex - 1] : null;

        setTasks(prev => prev.filter(t => t.id !== id));

        (async () => {
          await taskService.deleteTask(id);
          await loadTasks();
        })();

        if (prevTask) {
          setTimeout(() => {
            const el = document.getElementById(`task-input-${prevTask.id}`) as HTMLTextAreaElement;
            if (el) {
              el.focus();
              el.setSelectionRange(el.value.length, el.value.length);
            }
          }, 0);
        }
      }
    }
  };

  const renderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const isProjectMarker = (text: string) => text.startsWith('project::') || text.startsWith('sub-project::');

    const siblings = filteredTasks.filter(t => t.parentId === parentId);
    
    // Sort logic: 
    // 1. Pending tasks
    // 2. Completed tasks
    // 3. Child sub-projects
    // 4. Child projects
    // 5. Within those groups, use the 'order' property
    const sortedSiblings = [...siblings].sort((a, b) => {
      const rankA = a.text.startsWith('project::') ? 4 : a.text.startsWith('sub-project::') ? 3 : a.isCompleted ? 2 : 1;
      const rankB = b.text.startsWith('project::') ? 4 : b.text.startsWith('sub-project::') ? 3 : b.isCompleted ? 2 : 1;

      if (rankA !== rankB) return rankA - rankB;
      return a.order - b.order;
    });

    return sortedSiblings.map(task => (
      <React.Fragment key={task.id}>
        <TaskItem 
          task={task} 
          onKeyDown={handleKeyDown} 
          onUpdate={loadTasks} 
          depth={depth}
          projectColors={projectColors}
          taskService={taskService}
        />
        {renderTree(task.id, depth + 1)}
      </React.Fragment>
    ));
  };

  if (loading && tasks.length === 0) return <div className="p-8 text-neutral-400 font-mono text-sm">Loading...</div>;

  return (
    <div className="flex flex-col py-4 max-w-4xl mx-auto w-full px-4">
      {label && (
        <div className="mb-4 px-2">
          <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-[0.2em]">{label}</span>
        </div>
      )}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
           <p className="text-neutral-400 font-mono text-sm mb-4">No tasks match your filters</p>
           {!customFilters && (
             <button 
                onClick={() => taskService.createTask({ id: crypto.randomUUID(), text: '', parentId: null, order: 0 }).then(loadTasks)}
                className="bg-neutral-900 dark:bg-neutral-100 text-white dark:text-black px-4 py-2 rounded font-mono text-xs hover:opacity-80 transition-opacity"
            >
              + Create your first task
            </button>
           )}
        </div>
      ) : (
        renderTree(null, 0)
      )}
    </div>
  );
};
