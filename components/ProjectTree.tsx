'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Project } from '../lib/objects/Project';
import { IProjectService } from '../lib/services/IProjectService';
import { ProjectItem } from './ProjectItem';

interface ProjectTreeProps {
  projectService: IProjectService;
  label?: string;
}

export const ProjectTree: React.FC<ProjectTreeProps> = ({ projectService, label }) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    const allProjects = await projectService.getAllProjects();
    setProjects(allProjects);
    setLoading(false);
  }, [projectService]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleKeyDown = async (e: React.KeyboardEvent, id: string) => {
    const project = projects.find(p => p.id === id);
    if (!project) return;

    const target = e.target as HTMLTextAreaElement;

    if (e.key === 'Enter') {
      e.preventDefault();

      // Smart Outdent: If project is empty and has a parent, outdent instead of creating new
      if (target.value === '' && project.parentId) {
        const parent = projects.find(p => p.id === project.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;

        // Optimistic State
        setProjects(prev => {
          const shifted = prev.map(p => 
            p.parentId === newParentId && p.order >= newOrder
              ? new Project({ ...p, order: p.order + 1 })
              : p
          );
          return shifted.map(p => 
            p.id === project.id 
              ? new Project({ ...p, parentId: newParentId, order: newOrder }) 
              : p
          );
        });

        // Focus restoration
        setTimeout(() => {
          const el = document.getElementById(`project-input-${project.id}`);
          if (el) el.focus();
        }, 0);

        // Background persistence
        (async () => {
          const newSiblings = projects.filter(p => p.parentId === newParentId && p.order >= newOrder);
          for (const s of newSiblings) {
            await projectService.updateOrder(s.id, s.order + 1);
          }
          await projectService.moveProject(project.id, newParentId, newOrder);
          await loadProjects();
        })();
        return;
      }

      const newId = crypto.randomUUID();
      
      // Optimistic update for creation
      const newProject = new Project({
        id: newId,
        text: '',
        color: null,
        parentId: project.parentId,
        order: project.order + 1
      });

      setProjects(prev => {
        const updated = prev.map(p => 
          p.parentId === project.parentId && p.order > project.order 
            ? new Project({ ...p, order: p.order + 1 }) 
            : p
        );
        return [...updated, newProject];
      });

      // Focus on the new project immediately
      setTimeout(() => {
        const el = document.getElementById(`project-input-${newId}`);
        if (el) el.focus();
      }, 0);

      // Async background persistence
      (async () => {
        const siblings = projects.filter(p => p.parentId === project.parentId && p.order > project.order);
        for (const sibling of siblings) {
          await projectService.updateOrder(sibling.id, sibling.order + 1);
        }
        
        await projectService.createProject({
          id: newId,
          text: '',
          parentId: project.parentId,
          order: project.order + 1
        });
        await loadProjects();
      })();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        // Outdent
        if (project.parentId) {
          const parent = projects.find(p => p.id === project.parentId);
          const newParentId = parent?.parentId || null;
          const newOrder = (parent?.order || 0) + 1;
          
          // Optimistic State
          setProjects(prev => {
            const shifted = prev.map(p => 
              p.parentId === newParentId && p.order >= newOrder
                ? new Project({ ...p, order: p.order + 1 })
                : p
            );
            return shifted.map(p => 
              p.id === project.id 
                ? new Project({ ...p, parentId: newParentId, order: newOrder }) 
                : p
            );
          });

          // Focus restoration
          setTimeout(() => {
            const el = document.getElementById(`project-input-${project.id}`);
            if (el) el.focus();
          }, 0);

          // Background persistence
          (async () => {
            const newSiblings = projects.filter(p => p.parentId === newParentId && p.order >= newOrder);
            for (const s of newSiblings) {
              await projectService.updateOrder(s.id, s.order + 1);
            }
            await projectService.moveProject(project.id, newParentId, newOrder);
            await loadProjects();
          })();
        }
      } else {
        // Indent
        const siblings = projects.filter(p => p.parentId === project.parentId && p.order < project.order);
        if (siblings.length > 0) {
          const prevSibling = siblings.sort((a, b) => b.order - a.order)[0];
          const children = projects.filter(p => p.parentId === prevSibling.id);
          const newOrder = children.length > 0 ? Math.max(...children.map(c => c.order)) + 1 : 0;
          
          // Optimistic State
          setProjects(prev => prev.map(p => 
            p.id === project.id 
              ? new Project({ ...p, parentId: prevSibling.id, order: newOrder }) 
              : p
          ));

          // Focus restoration
          setTimeout(() => {
            const el = document.getElementById(`project-input-${project.id}`);
            if (el) el.focus();
          }, 0);

          // Background persistence
          (async () => {
            await projectService.moveProject(project.id, prevSibling.id, newOrder);
            await loadProjects();
          })();
        }
      }
    } else if (e.key === 'Backspace') {
      // Outdent if at start or empty and has parent
      if (((target.selectionStart === 0 && target.selectionEnd === 0) || target.value === '') && project.parentId) {
        e.preventDefault();
        const parent = projects.find(p => p.id === project.parentId);
        const newParentId = parent?.parentId || null;
        const newOrder = (parent?.order || 0) + 1;
        
        // Optimistic State
        setProjects(prev => {
          const shifted = prev.map(p => 
            p.parentId === newParentId && p.order >= newOrder
              ? new Project({ ...p, order: p.order + 1 })
              : p
          );
          return shifted.map(p => 
            p.id === project.id 
              ? new Project({ ...p, parentId: newParentId, order: newOrder }) 
              : p
          );
        });

        // Focus restoration
        setTimeout(() => {
          const el = document.getElementById(`project-input-${project.id}`);
          if (el) el.focus();
        }, 0);

        // Background persistence
        (async () => {
          const newSiblings = projects.filter(p => p.parentId === newParentId && p.order >= newOrder);
          for (const s of newSiblings) {
            await projectService.updateOrder(s.id, s.order + 1);
          }
          await projectService.moveProject(project.id, newParentId, newOrder);
          await loadProjects();
        })();
        return;
      }

      // Delete if empty and root
      if (target.value === '' && !project.parentId) {
        e.preventDefault();
        
        // Optimistic State: Remove project
        setProjects(prev => prev.filter(p => p.id !== id));

        // Background persistence
        (async () => {
          await projectService.deleteProject(id);
          await loadProjects();
        })();
      }
    }
  };

  const renderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const filteredProjects = projects.filter(p => p.parentId === parentId);

    return filteredProjects.sort((a, b) => a.order - b.order).map(project => (
      <React.Fragment key={project.id}>
        <ProjectItem 
          project={project} 
          projects={projects}
          onKeyDown={handleKeyDown} 
          onUpdate={loadProjects} 
          depth={depth}
          projectService={projectService}
        />
        {renderTree(project.id, depth + 1)}
      </React.Fragment>
    ));
  };

  if (loading && projects.length === 0) return <div className="p-8 text-neutral-400 font-mono text-sm">Loading...</div>;

  return (
    <div className="flex flex-col py-4 max-w-4xl mx-auto w-full px-4">
      {label && (
        <div className="mb-4 px-2">
          <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-[0.2em]">{label}</span>
        </div>
      )}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-20 border-2 border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
           <p className="text-neutral-400 font-mono text-sm mb-4">No projects found</p>
           <button 
              onClick={() => projectService.createProject({ id: crypto.randomUUID(), text: '', parentId: null, order: 0 }).then(loadProjects)}
              className="bg-neutral-900 dark:bg-neutral-100 text-white dark:text-black px-4 py-2 rounded font-mono text-xs hover:opacity-80 transition-opacity"
          >
            + Create your first project
          </button>
        </div>
      ) : (
        renderTree(null, 0)
      )}
    </div>
  );
};
