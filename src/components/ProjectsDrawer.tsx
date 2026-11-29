import React from 'react';
import { X, Plus, Trash2, FolderOpen, Clock, Cpu } from 'lucide-react';
import { CircuitProject } from '../types/circuit';

interface ProjectsDrawerProps {
  isOpen: boolean;
  projects: CircuitProject[];
  activeProjectId: string;
  onClose: () => void;
  onNewCircuit: () => void;
  onLoadProject: (project: CircuitProject) => void;
  onDeleteProject: (id: string) => void;
}

function formatTimestamp(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export const ProjectsDrawer: React.FC<ProjectsDrawerProps> = ({
  isOpen,
  projects,
  activeProjectId,
  onClose,
  onNewCircuit,
  onLoadProject,
  onDeleteProject,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-md h-full bg-[#1E293B] border-r border-slate-700 shadow-2xl flex flex-col z-10">
        <div className="px-5 py-4 border-b border-slate-700/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100">
              My Mini-Projects
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700/60">
          <button
            onClick={() => {
              onNewCircuit();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Circuit</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {projects.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Cpu className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No saved circuits yet</p>
              <p className="text-xs text-slate-500">
                Save your active workspace from Export / Save to revisit it here.
              </p>
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  onClick={() => {
                    onLoadProject(proj);
                    onClose();
                  }}
                  className={`group rounded-lg p-3.5 border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 border-cyan-500/60'
                      : 'bg-[#0F172A]/85 border-slate-700/80 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-100 truncate">
                        {proj.name}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                        <span>{proj.components.length} components</span>
                        <span aria-hidden="true">·</span>
                        <span>{proj.wires.length} wires</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTimestamp(proj.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(proj.id);
                      }}
                      title="Delete saved circuit"
                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
