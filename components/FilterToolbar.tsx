'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Filter, Save, ChevronDown, RefreshCw } from 'lucide-react';
import { TaskFilters, CustomViewEntity } from '@/lib/services/Database';
import { localCustomViewService } from '@/lib/services/LocalCustomViewService';
import { Project } from '@/lib/objects/Project';

interface FilterToolbarProps {
  viewId: string | null;
  isNew?: boolean;
  projects: Project[];
  onFiltersChange: (filters: TaskFilters) => void;
  onSaved: (view: CustomViewEntity) => void;
}

export const FilterToolbar: React.FC<FilterToolbarProps> = ({ 
  viewId, 
  isNew, 
  projects, 
  onFiltersChange,
  onSaved
}) => {
  const [activeView, setActiveView] = useState<CustomViewEntity | null>(null);
  const [filters, setFilters] = useState<TaskFilters>(localCustomViewService.getDefaultFilters());
  const [viewName, setViewName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Load existing view
  useEffect(() => {
    if (viewId && !isNew) {
      localCustomViewService.getView(viewId).then(view => {
        if (view) {
          const migratedFilters = {
            ...view.filters,
            relativeDates: view.filters.relativeDates || []
          };
          setActiveView({ ...view, filters: migratedFilters });
          setFilters(migratedFilters);
          setViewName(view.name);
          onFiltersChange(migratedFilters);
        }
      });
    } else if (isNew) {
      const defaultFilters = localCustomViewService.getDefaultFilters();
      setActiveView(null);
      setFilters(defaultFilters);
      setViewName('');
      onFiltersChange(defaultFilters);
    }
  }, [viewId, isNew, onFiltersChange]);

  const isDirty = useMemo(() => {
    if (isNew) return true;
    if (!activeView) return false;
    
    const currentRDs = filters.relativeDates || [];
    const activeRDs = activeView.filters.relativeDates || [];

    return JSON.stringify({ ...filters, relativeDates: currentRDs }) !== 
           JSON.stringify({ ...activeView.filters, relativeDates: activeRDs }) || 
           viewName !== activeView.name;
  }, [filters, activeView, viewName, isNew]);

  const handleSave = async () => {
    const name = viewName.trim() || 'New View';
    const id = activeView?.id || crypto.randomUUID();
    const newView: CustomViewEntity = {
      id,
      name,
      filters,
      updatedAt: Date.now()
    };
    
    setIsSaving(true);
    await localCustomViewService.saveView(newView);
    setActiveView(newView);
    onSaved(newView);
    setIsSaving(false);
  };

  const updateFilter = (updates: Partial<TaskFilters>) => {
    const newFilters = { ...filters, ...updates };
    setFilters(newFilters);
    onFiltersChange(newFilters);
  };

  const toggleProject = (id: string) => {
    const newProjectIds = filters.projectIds.includes(id)
      ? filters.projectIds.filter(pid => pid !== id)
      : [...filters.projectIds, id];
    updateFilter({ projectIds: newProjectIds });
  };

  return (
    <div className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 px-6 py-3 flex flex-wrap items-center gap-6">
      <div className="flex items-center gap-2 text-neutral-400">
        <Filter size={14} />
        <span className="text-[10px] font-bold uppercase tracking-widest">Filters</span>
      </div>

      <div className="flex items-center gap-2">
        <input 
          type="text"
          value={viewName}
          onChange={(e) => setViewName(e.target.value)}
          placeholder="View Name..."
          className="bg-transparent border-b border-neutral-300 dark:border-neutral-700 focus:border-blue-500 outline-none text-xs px-1 py-0.5 font-mono"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] text-neutral-500 uppercase">Status:</span>
        <select 
          value={filters.status}
          onChange={(e) => updateFilter({ status: e.target.value as any })}
          className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-2 py-1 text-[11px] outline-none"
        >
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] text-neutral-500 uppercase">Projects:</span>
        <div className="flex flex-wrap gap-1 max-w-xs">
           {projects.length === 0 ? (
             <span className="text-[11px] text-neutral-400 italic">No projects</span>
           ) : (
             <div className="relative group">
                <button className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-2 py-1 text-[11px] flex items-center gap-2 min-w-[100px]">
                  {filters.projectIds.length === 0 ? 'Any Project' : `${filters.projectIds.length} Selected`}
                  <ChevronDown size={10} />
                </button>
                <div className="absolute top-full left-0 mt-1 w-64 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-xl z-[60] hidden group-hover:block p-2 max-h-60 overflow-auto">
                   {projects.map(p => (
                     <label key={p.id} className="flex items-center gap-2 px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={filters.projectIds.includes(p.id)}
                          onChange={() => toggleProject(p.id)}
                          className="rounded border-neutral-300"
                        />
                        <span className="text-[11px] truncate">{p.text}</span>
                     </label>
                   ))}
                </div>
             </div>
           )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] text-neutral-500 uppercase">Date:</span>
        <select 
          value={filters.dateType}
          onChange={(e) => updateFilter({ dateType: e.target.value as any })}
          className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-2 py-1 text-[11px] outline-none"
        >
          <option value="any">Any Time</option>
          <option value="relative">Relative</option>
          <option value="exact">Exact Range</option>
        </select>
        
        {filters.dateType === 'relative' && (
          <div className="relative group">
            <button className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-2 py-1 text-[11px] flex items-center gap-2 min-w-[100px]">
              {(filters.relativeDates || []).length === 0 ? 'Select Dates' : `${(filters.relativeDates || []).length} Selected`}
              <ChevronDown size={10} />
            </button>
            <div className="absolute top-full left-0 mt-1 w-40 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-xl z-[60] hidden group-hover:block p-2">
              {['today', 'tomorrow', 'next7days', 'overdue'].map(rd => (
                <label key={rd} className="flex items-center gap-2 px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={(filters.relativeDates || []).includes(rd as any)}
                    onChange={() => {
                      const currentRDs = filters.relativeDates || [];
                      const newRDs = currentRDs.includes(rd as any)
                        ? currentRDs.filter(r => r !== rd)
                        : [...currentRDs, rd as any];
                      updateFilter({ relativeDates: newRDs });
                    }}
                    className="rounded border-neutral-300"
                  />
                  <span className="text-[11px] capitalize">{rd === 'next7days' ? 'Next 7 Days' : rd}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {filters.dateType === 'exact' && (
          <div className="flex items-center gap-1">
            <input 
              type="date" 
              value={filters.exactDateStart || ''}
              onChange={(e) => updateFilter({ exactDateStart: e.target.value })}
              className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-1 py-0.5 text-[10px]"
            />
            <span className="text-[10px]">-</span>
            <input 
              type="date" 
              value={filters.exactDateEnd || ''}
              onChange={(e) => updateFilter({ exactDateEnd: e.target.value })}
              className="bg-background text-foreground border border-neutral-200 dark:border-neutral-800 rounded px-1 py-0.5 text-[10px]"
            />
          </div>
        )}
      </div>

      <div className="flex-1 flex justify-end">
        {isDirty && (
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded text-[10px] font-bold uppercase tracking-widest transition-all shadow-md shadow-blue-500/20 disabled:opacity-50"
          >
            {isSaving ? <RefreshCw size={12} className="animate-spin" /> : <Save size={12} />}
            Save View
          </button>
        )}
      </div>
    </div>
  );
};
