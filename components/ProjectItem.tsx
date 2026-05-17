'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Trash2, Clock, ListTodo } from 'lucide-react';
import { Project } from '../lib/objects/Project';
import { IProjectService } from '../lib/services/IProjectService';
import { syncService } from '@/lib/services/SyncService';
import { renderMarkdown } from '../lib/utils/markdown';

interface ProjectItemProps {
  project: Project;
  projects: Project[];
  onKeyDown: (e: React.KeyboardEvent, id: string) => void;
  onUpdate: () => void;
  depth: number;
  projectService: IProjectService;
}

export const ProjectItem: React.FC<ProjectItemProps> = ({ project, projects, onKeyDown, onUpdate, depth, projectService }) => {
  const [text, setText] = useState(project.text);
  const [isFocused, setIsFocused] = useState(false);
  const [stats, setStats] = useState({ pendingCount: 0, totalTime: 0 });
  const [detectedColor, setDetectedColor] = useState<{ color: string, match: string } | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setText(project.text);
    }
    projectService.getProjectStats(project.id).then(setStats);
  }, [project.text, project.id, projectService, isFocused]);

  const effectiveColor = React.useMemo(() => {
    let curr: Project | undefined = project;
    while (curr) {
      if (curr.color) return curr.color;
      const parentId: string | null = curr.parentId;
      if (!parentId) break;
      curr = projects.find(p => p.id === parentId);
    }
    return '#a855f7';
  }, [project, projects]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);
    
    // Check conflict
    const nameMatch = newText.trim().match(/^([^\s#]+)/);
    const newSlug = nameMatch ? nameMatch[1] : newText.trim();
    
    const siblings = projects.filter(p => p.parentId === project.parentId && p.id !== project.id);
    const isConflict = siblings.some(s => {
      const sNameMatch = s.text.trim().match(/^([^\s#]+)/);
      const sSlug = sNameMatch ? sNameMatch[1] : s.text.trim();
      if (!newSlug || !sSlug) return false;
      return newSlug.startsWith(`${sSlug}-`) || sSlug.startsWith(`${newSlug}-`);
    });

    setHasConflict(isConflict);

    if (isConflict) {
      return; // Don't save
    }

    // Check for color
    const { color, match } = projectService.parseText(newText);
    setDetectedColor(color && match ? { color, match } : null);

    // Instant save to Dexie
    projectService.updateProjectText(project.id, newText);
  };

  const handleFocus = () => {
    setIsFocused(true);
    syncService.setFocusedItem(project.id);
  };

  const handleBlur = () => {
    setIsFocused(false);
    syncService.setFocusedItem(null);
    onUpdate(); // Final sync with parent
  };

  const handleKeyDownLocal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.key === 'Tab' || e.key === 'Escape') && detectedColor) {
      e.preventDefault();
      e.stopPropagation();
      
      const newText = text.replace(detectedColor.match, '').replace(/  +/g, ' ').trimEnd();
      
      setText(newText);
      setDetectedColor(null);
      
      const colorToSave = detectedColor.color.toLowerCase() === 'inherit' ? null : detectedColor.color;
      projectService.updateProject(project.id, { text: newText, color: colorToSave }).then(onUpdate);
      return;
    }
    
    onKeyDown(e, project.id);
  };

  const handleDelete = async () => {
    await projectService.deleteProject(project.id);
    onUpdate();
  };

  return (
    <div 
      className="group flex flex-col" 
      style={{ marginLeft: `${depth * 24}px` }}
    >
      <div className="flex items-start gap-2 py-0.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 rounded transition-colors border-l-2 border-transparent hover:border-neutral-200 dark:hover:border-neutral-800">
        <div className="flex-1 flex flex-col items-start relative min-w-0">
          {!isFocused && text !== '' && text.includes('[') && text.includes('](') ? (
            <div 
              className={`w-full py-0.5 leading-relaxed font-mono text-sm break-words whitespace-pre-wrap cursor-text ${hasConflict ? 'text-red-500 font-bold' : 'text-neutral-800 dark:text-neutral-200'}`}
              onClick={() => {
                setIsFocused(true);
                syncService.setFocusedItem(project.id);
                setTimeout(() => {
                  const el = document.getElementById(`project-input-${project.id}`);
                  if (el) el.focus();
                }, 0);
              }}
            >
              {renderMarkdown(text)}
            </div>
          ) : (
            <textarea
              id={`project-input-${project.id}`}
              ref={textareaRef}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDownLocal}
              onFocus={handleFocus}
              onBlur={handleBlur}
              placeholder="Type project... e.g. - My App #blue"
              className={`w-full bg-transparent resize-none overflow-hidden focus:outline-none py-0.5 leading-relaxed font-mono text-sm ${hasConflict ? 'text-red-500 font-bold' : 'text-neutral-800 dark:text-neutral-200'}`}
              rows={1}
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = `${target.scrollHeight}px`;
              }}
            />
          )}
          {hasConflict && (
            <div className="text-[10px] text-red-500 bg-red-50 dark:bg-red-900/20 px-2 py-0.5 rounded-sm mt-1">
              Conflict: Sibling project name uses a reserved prefix.
            </div>
          )}
          {detectedColor && !hasConflict && (
            <div className="text-[10px] text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-sm mt-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: detectedColor.color }} />
              Press Tab/Esc to set color: {detectedColor.color}
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-4 whitespace-nowrap">
          <div className="flex items-center gap-3 text-[10px] font-mono text-neutral-500 uppercase tracking-tight">
            <div className="flex items-center gap-1" title="Pending Tasks">
              <ListTodo size={12} className="text-neutral-400" />
              <span>{stats.pendingCount}</span>
            </div>
            <div className="flex items-center gap-1" title="Total Time">
              <Clock size={12} className="text-neutral-400" />
              <span>{formatTime(stats.totalTime)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button onClick={handleDelete} title="Delete" className="hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded">
              <Trash2 size={14} className="text-red-500" />
            </button>
          </div>
          
          <div 
            className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-mono uppercase"
            style={{ 
              backgroundColor: `color-mix(in srgb, ${effectiveColor}, transparent 85%)`, 
              borderColor: `color-mix(in srgb, ${effectiveColor}, transparent 60%)`, 
              color: effectiveColor 
            }}
          >
            {project.color || 'inherit'}
          </div>
        </div>
      </div>
    </div>
  );
};

function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hrs}h ${mins}m`;
}
