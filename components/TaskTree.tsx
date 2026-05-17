'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Task } from '../lib/objects/Task';
import { Project } from '../lib/objects/Project';
import { ITaskService } from '../lib/services/ITaskService';
import { IProjectService } from '../lib/services/IProjectService';
import { TaskItem } from './TaskItem';

interface TaskTreeProps {
  filterPending?: boolean;
  taskService: ITaskService;
  projectService: IProjectService;
  label?: string;
}

export const TaskTree: React.FC<TaskTreeProps> = ({ 
  filterPending = false,
  taskService,
  projectService,
  label
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectColors, setProjectColors] = useState<Record<string, string>>({});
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

    // Pre-resolve all official project colors
    allProjects.forEach(p => getProjectColor(p.id));

    const colors: Record<string, string> = {};
    
    // Function to resolve color for any slug (official or ad-hoc)
    const resolveSlugColor = (slug: string): string => {
      if (colors[slug]) return colors[slug];

      const id = slugToId.get(slug);
      if (id) {
        return getProjectColor(id);
      }

      // If ad-hoc, try to find the parent by stripping the last segment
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

    // Also ensure all official slugs are in the colors record
    slugToId.forEach((id, slug) => {
      colors[slug] = getProjectColor(id);
    });

    setProjectColors(colors);
    setTasks(allTasks);
    setLoading(false);
  }, [taskService, projectService]);

  useEffect(() => {
    loadTasks();
    const interval = setInterval(loadTasks, 2000); // refresh for timers, slowed down for cloud
    return () => clearInterval(interval);
  }, [loadTasks]);

  const getFlattenedTasks = useCallback(() => {
    const flat: Task[] = [];
    const traverse = (parentId: string | null) => {
      let siblings = tasks.filter(t => t.parentId === parentId);
      
      if (filterPending) {
        siblings = siblings.filter(t => {
          if (!t.isCompleted) return true;
          const hasPendingChild = (id: string): boolean => {
            const children = tasks.filter(c => c.parentId === id);
            return children.some(c => !c.isCompleted || hasPendingChild(c.id));
          };
          return hasPendingChild(t.id);
        });
      }

      siblings.sort((a, b) => a.order - b.order).forEach(t => {
        flat.push(t);
        traverse(t.id);
      });
    };
    traverse(null);
    return flat;
  }, [tasks, filterPending]);

  const handleKeyDown = async (e: React.KeyboardEvent, id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const target = e.target as HTMLTextAreaElement;

    if (e.key === 'Enter') {
      e.preventDefault();

      // Smart Outdent: If task is empty and has a parent, outdent instead of creating new
      if (target.value === '' && task.parentId) {
        const parent = tasks.find(t => t.id === task.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;

        // Optimistic State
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

        // Focus restoration
        setTimeout(() => {
          const el = document.getElementById(`task-input-${task.id}`);
          if (el) el.focus();
        }, 0);

        // Background persistence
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
      
      // Optimistic update for creation
      const newTask = new Task({
        id: newId,
        text: '',
        isCompleted: false,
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

      // Focus on the new task immediately
      setTimeout(() => {
        const el = document.getElementById(`task-input-${newId}`);
        if (el) el.focus();
      }, 0);

      // Async background persistence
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
        // Outdent: Move to parent's level, after the parent
        if (task.parentId) {
          const parent = tasks.find(t => t.id === task.parentId);
          const newParentId = parent?.parentId || null;
          const newOrder = (parent?.order || 0) + 1;
          
          // Optimistic State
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

          // Focus restoration
          setTimeout(() => {
            const el = document.getElementById(`task-input-${task.id}`);
            if (el) el.focus();
          }, 0);

          // Background persistence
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
        // Indent: Move to child of previous sibling
        const siblings = tasks.filter(t => t.parentId === task.parentId && t.order < task.order);
        if (siblings.length > 0) {
          const prevSibling = siblings.sort((a, b) => b.order - a.order)[0];
          const children = tasks.filter(t => t.parentId === prevSibling.id);
          const newOrder = children.length > 0 ? Math.max(...children.map(c => c.order)) + 1 : 0;
          
          // Optimistic State
          setTasks(prev => prev.map(t => 
            t.id === task.id 
              ? new Task({ ...t, parentId: prevSibling.id, order: newOrder }) 
              : t
          ));

          // Focus restoration
          setTimeout(() => {
            const el = document.getElementById(`task-input-${task.id}`);
            if (el) el.focus();
          }, 0);

          // Background persistence
          (async () => {
            await taskService.moveTask(task.id, prevSibling.id, newOrder);
            await loadTasks();
          })();
        }
      }
    } else if (e.key === 'Backspace') {
      // If at start of line and it's a sub-task, OR if task is empty and it's a sub-task: Outdent
      if (((target.selectionStart === 0 && target.selectionEnd === 0) || target.value === '') && task.parentId) {
        e.preventDefault();
        const parent = tasks.find(t => t.id === task.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;
        
        // Optimistic State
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

        // Focus restoration
        setTimeout(() => {
          const el = document.getElementById(`task-input-${task.id}`);
          if (el) el.focus();
        }, 0);

        // Background persistence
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

      // If input is empty and it's a root task: Delete
      if (target.value === '' && !task.parentId) {
        e.preventDefault();
        
        // Find task visually above for focus
        const flatTasks = getFlattenedTasks();
        const currentIndex = flatTasks.findIndex(t => t.id === id);
        const prevTask = currentIndex > 0 ? flatTasks[currentIndex - 1] : null;

        // Optimistic State: Remove task
        setTasks(prev => prev.filter(t => t.id !== id));

        // Background persistence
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
    let filteredTasks = tasks.filter(t => t.parentId === parentId);
    
    if (filterPending) {
      filteredTasks = filteredTasks.filter(t => {
        if (!t.isCompleted) return true;
        const hasPendingChild = (id: string): boolean => {
          const children = tasks.filter(c => c.parentId === id);
          return children.some(c => !c.isCompleted || hasPendingChild(c.id));
        };
        return hasPendingChild(t.id);
      });
    }

    return filteredTasks.sort((a, b) => a.order - b.order).map(task => (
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
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
           <p className="text-neutral-400 font-mono text-sm mb-4">No tasks found</p>
           <button 
              onClick={() => taskService.createTask({ id: crypto.randomUUID(), text: '', parentId: null, order: 0 }).then(loadTasks)}
              className="bg-neutral-900 dark:bg-neutral-100 text-white dark:text-black px-4 py-2 rounded font-mono text-xs hover:opacity-80 transition-opacity"
          >
            + Create your first task
          </button>
        </div>
      ) : (
        renderTree(null, 0)
      )}
    </div>
  );
};
