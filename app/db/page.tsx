'use client';

import React, { useEffect, useState } from 'react';
import { taskService } from '@/lib/services/TaskService';
import { Task } from '@/lib/objects/Task';
import { projectService } from '@/lib/services/ProjectService';
import { Project } from '@/lib/objects/Project';
import Link from 'next/link';

export default function DatabasePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    taskService.getAllTasks().then(setTasks);
    projectService.getAllProjects().then(setProjects);
  }, []);

  return (
    <div className="p-8 font-mono min-h-screen bg-white dark:bg-black text-neutral-800 dark:text-neutral-200">
      <div className="flex justify-between items-center mb-8 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <h1 className="text-xl font-bold tracking-tighter uppercase">Database Viewer</h1>
        <Link href="/" className="text-xs bg-neutral-100 dark:bg-neutral-900 px-3 py-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors">
          ← BACK TO APP
        </Link>
      </div>

      <div className="mb-12">
        <h2 className="text-sm font-bold tracking-tighter mb-4 uppercase text-neutral-500">TABLE: tasks</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-400 uppercase tracking-widest">
                <th className="p-3 font-normal">ID</th>
                <th className="p-3 font-normal">Text</th>
                <th className="p-3 font-normal">Done</th>
                <th className="p-3 font-normal">Parent</th>
                <th className="p-3 font-normal">Proj ID</th>
                <th className="p-3 font-normal">Order</th>
                <th className="p-3 font-normal">Deadline</th>
                <th className="p-3 font-normal">Time (s)</th>
                <th className="p-3 font-normal">Timer</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-500 italic">No records found</td>
                </tr>
              ) : (
                tasks.map(t => (
                  <tr key={t.id} className="border-b border-neutral-100 dark:border-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors">
                    <td className="p-3 text-neutral-500 font-mono" title={t.id}>{t.id.substring(0, 8)}...</td>
                    <td className="p-3 max-w-[200px] truncate">{t.text}</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded-sm ${t.isCompleted ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'}`}>
                        {t.isCompleted ? 'TRUE' : 'FALSE'}
                      </span>
                    </td>
                    <td className="p-3 text-neutral-500" title={t.parentId || ''}>{t.parentId ? `${t.parentId.substring(0, 8)}...` : 'NULL'}</td>
                    <td className="p-3">
                      {t.projectId ? (
                        <span className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 px-1.5 py-0.5 rounded-sm">
                          {t.projectId}
                        </span>
                      ) : (
                        <span className="text-neutral-400 italic">NULL</span>
                      )}
                    </td>
                    <td className="p-3">{t.order}</td>
                    <td className="p-3 text-neutral-500">{t.deadline ? t.deadline.toLocaleDateString() : 'NULL'}</td>
                    <td className="p-3">{t.timeSpent}</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded-sm ${t.timerState === 'running' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'}`}>
                        {t.timerState.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-bold tracking-tighter mb-4 uppercase text-neutral-500">TABLE: projects</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-400 uppercase tracking-widest">
                <th className="p-3 font-normal">ID</th>
                <th className="p-3 font-normal">Text</th>
                <th className="p-3 font-normal">Color</th>
                <th className="p-3 font-normal">Parent</th>
                <th className="p-3 font-normal">Order</th>
              </tr>
            </thead>
            <tbody>
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-neutral-500 italic">No records found</td>
                </tr>
              ) : (
                projects.map(p => (
                  <tr key={p.id} className="border-b border-neutral-100 dark:border-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors">
                    <td className="p-3 text-neutral-500 font-mono" title={p.id}>{p.id.substring(0, 8)}...</td>
                    <td className="p-3 max-w-[200px] truncate">{p.text}</td>
                    <td className="p-3">
                      {p.color ? (
                        <div className="flex items-center gap-2">
                          <span 
                            className="w-3 h-3 rounded-full border border-neutral-200 dark:border-neutral-700 shadow-sm" 
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-neutral-600 dark:text-neutral-400 font-mono">{p.color}</span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 italic">NULL</span>
                      )}
                    </td>
                    <td className="p-3 text-neutral-500" title={p.parentId || ''}>{p.parentId ? `${p.parentId.substring(0, 8)}...` : 'NULL'}</td>
                    <td className="p-3">{p.order}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
