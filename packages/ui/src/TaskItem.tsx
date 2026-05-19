'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, CheckCircle2, Trash2 } from 'lucide-react';
import { Task } from '@retrotasks/core';
import { ITaskService } from '@retrotasks/core';
import { syncService } from '@retrotasks/core';
import { renderMarkdown } from '@retrotasks/core';
import * as chrono from 'chrono-node';

interface TaskItemProps {
  task: Task;
  onKeyDown: (e: React.KeyboardEvent, id: string) => void;
  onUpdate: () => void;
  depth: number;
  projectColors?: Record<string, string>;
  taskService: ITaskService;
}

export const TaskItem: React.FC<TaskItemProps> = ({ task, onKeyDown, onUpdate, depth, projectColors = {}, taskService }) => {
  const [text, setText] = useState(task.text);
  const [isFocused, setIsFocused] = useState(false);
  const [detectedDate, setDetectedDate] = useState<{ date: Date, text: string, index: number } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isProjectMarker = task.text.startsWith('project::') || task.text.startsWith('sub-project::');
  
  const projectColor = task.projectId ? projectColors[task.projectId] : null;

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [text, isFocused]);

  useEffect(() => {
    if (!isFocused) {
      setText(task.text);
    }
  }, [task.text, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);
    
    // Check for date if not a project marker
    if (!newText.startsWith('project::') && !newText.startsWith('sub-project::')) {
      const results = chrono.parse(newText);
      if (results.length > 0) {
        const res = results[0];
        setDetectedDate({
          date: res.start.date(),
          text: res.text,
          index: res.index
        });
      } else {
        setDetectedDate(null);
      }
    } else {
      setDetectedDate(null);
    }

    // Instant save to Dexie
    taskService.updateTaskText(task.id, newText);
  };

  const handleFocus = () => {
    setIsFocused(true);
    syncService.setFocusedItem(task.id);
  };

  const handleBlur = () => {
    setIsFocused(false);
    syncService.setFocusedItem(null);
    onUpdate(); // Final sync with parent
  };

  const handleKeyDownLocal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.key === 'Tab' || e.key === 'Escape') && detectedDate) {
      e.preventDefault();
      e.stopPropagation();
      
      const newText = text.substring(0, detectedDate.index) + text.substring(detectedDate.index + detectedDate.text.length);
      const cleanText = newText.replace(/  +/g, ' ').trimEnd();
      
      setText(cleanText);
      setDetectedDate(null);
      
      taskService.updateTask(task.id, { text: cleanText, deadline: detectedDate.date.toISOString() }).then(onUpdate);
      return;
    }
    
    onKeyDown(e, task.id);
  };

  const handleStart = async () => {
    await taskService.startTimer(task.id);
    onUpdate();
  };

  const handlePause = async () => {
    await taskService.pauseTimer(task.id);
    onUpdate();
  };

  const handleFinish = async () => {
    await taskService.finishTimer(task.id);
    onUpdate();
  };

  const handleDelete = async () => {
    await taskService.deleteTask(task.id);
    onUpdate();
  };

  const markerStyle = isProjectMarker ? {
    borderColor: projectColor ? `color-mix(in srgb, ${projectColor}, transparent 40%)` : '#a855f7',
    backgroundColor: task.text.startsWith('sub-project::') 
      ? 'transparent' 
      : (projectColor ? `color-mix(in srgb, ${projectColor}, transparent 85%)` : 'rgba(168, 85, 247, 0.1)'),
    color: projectColor || '#a855f7'
  } : {};

  return (
    <div 
      className="group flex flex-col" 
      style={{ marginLeft: `${depth * 24}px` }}
    >
      <div 
        className={`flex items-start gap-2 py-0.5 px-2 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 rounded transition-colors border-l-2 ${!isProjectMarker ? 'border-transparent hover:border-neutral-200 dark:hover:border-neutral-800' : ''}`}
        style={isProjectMarker ? markerStyle : {}}
      >
        <div className="flex-1 flex flex-col items-start relative min-w-0">
          {!isFocused && !isProjectMarker && text !== '' && text.includes('[') && text.includes('](') ? (
            <div 
              className={`w-full py-0.5 leading-relaxed font-mono text-sm break-words whitespace-pre-wrap cursor-text ${
                task.isCompleted ? 'text-neutral-400 line-through' : 'text-neutral-800 dark:text-neutral-200'
              }`}
              onClick={() => {
                setIsFocused(true);
                syncService.setFocusedItem(task.id);
                setTimeout(() => {
                  const el = document.getElementById(`task-input-${task.id}`);
                  if (el) el.focus();
                }, 0);
              }}
            >
              {renderMarkdown(text)}
            </div>
          ) : (
            <textarea
              id={`task-input-${task.id}`}
              ref={textareaRef}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDownLocal}
              onFocus={handleFocus}
              onBlur={handleBlur}
              placeholder={isProjectMarker ? "" : "Type task... e.g. - to start"}
              className={`w-full bg-transparent resize-none overflow-hidden focus:outline-none py-0.5 leading-relaxed font-mono text-sm ${
                isProjectMarker 
                  ? 'font-bold' 
                  : task.isCompleted ? 'text-neutral-400 line-through' : 'text-neutral-800 dark:text-neutral-200'
              }`}
              rows={1}
              style={{ 
                 height: 'auto',
                 color: isProjectMarker && projectColor ? projectColor : undefined
              }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = `${target.scrollHeight}px`;
              }}
            />
          )}
          {detectedDate && (
            <div className="text-[10px] text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-sm mt-1">
              Press Tab/Esc to set deadline: {detectedDate.date.toLocaleDateString()}
            </div>
          )}
        </div>
        
        {!isProjectMarker && (
          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity whitespace-nowrap">
            <div className="flex items-center gap-1">
              {task.timerState === 'running' ? (
                <button onClick={handlePause} title="Pause" className="hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded">
                  <Pause size={14} className="text-yellow-500 fill-yellow-500" />
                </button>
              ) : (
                !task.isCompleted && (
                  <button onClick={handleStart} title="Start" className="hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded">
                    <Play size={14} className="text-green-500 fill-green-500" />
                  </button>
                )
              )}
              
              {!task.isCompleted && (
                <button onClick={handleFinish} title="Finish" className="hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded">
                  <CheckCircle2 size={14} className="text-blue-500" />
                </button>
              )}

              <button onClick={handleDelete} title="Delete" className="hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded">
                <Trash2 size={14} className="text-red-500" />
              </button>
            </div>
            
            <div className="text-[11px] text-neutral-500 font-mono min-w-[45px] text-right">
              {formatTime(task.getCurrentTimeSpent())}
            </div>
          </div>
        )}

        {isProjectMarker && (
           <button onClick={handleDelete} title="Delete Marker" className="opacity-0 group-hover:opacity-100 hover:bg-neutral-200 dark:hover:bg-neutral-800 p-1 rounded transition-opacity">
              <Trash2 size={14} className="text-neutral-400 hover:text-red-500" />
           </button>
        )}

        {!isProjectMarker && (task.isCompleted ? task.completedAt : task.deadline) && (
          <div className="flex items-center pt-0.5 whitespace-nowrap">
            {(() => {
              if (task.isCompleted && task.completedAt) {
                const completedAt = new Date(task.completedAt);
                completedAt.setHours(0, 0, 0, 0);
                const now = new Date();
                now.setHours(0, 0, 0, 0);

                const diffTime = now.getTime() - completedAt.getTime();
                const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                
                let label = `completed on ${completedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
                if (diffDays === 0) label = 'completed today';
                else if (diffDays === 1) label = 'completed yesterday';
                else if (diffDays < 7) label = `completed ${diffDays} days ago`;
                else if (diffDays < 30) label = `completed ${Math.floor(diffDays / 7)} weeks ago`;
                else if (diffDays < 365) label = `completed ${Math.floor(diffDays / 30)} months ago`;

                return (
                  <div className="text-[10px] px-1.5 py-0.5 rounded border font-bold text-neutral-500 bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700">
                    {label}
                  </div>
                );
              }

              if (!task.isCompleted && task.deadline) {
                const deadline = new Date(task.deadline);
                deadline.setHours(0, 0, 0, 0);
                const now = new Date();
                now.setHours(0, 0, 0, 0);
                
                const diffTime = deadline.getTime() - now.getTime();
                const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                
                let label = task.deadline.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                let colorClass = 'text-neutral-500 bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700';

                if (diffDays < 0) {
                  // Overdue
                  colorClass = 'text-red-600 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
                  if (diffDays === -1) label = 'due yesterday';
                  else if (diffDays >= -7) label = `due ${Math.abs(diffDays)} days ago`;
                } else if (diffDays === 0) {
                  // Today
                  colorClass = 'text-amber-600 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800';
                  label = 'due today';
                } else if (diffDays === 1) {
                  // Tomorrow
                  colorClass = 'text-green-600 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
                  label = 'due tomorrow';
                } else if (diffDays <= 7) {
                  // Within next week
                  colorClass = 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
                  label = `due after ${diffDays} days`;
                }

                return (
                  <div className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${colorClass}`}>
                    {label}
                  </div>
                );
              }

              return null;
            })()}
          </div>
        )}
      </div>
    </div>
  );
};

function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hrs > 0 ? hrs + ':' : ''}${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
