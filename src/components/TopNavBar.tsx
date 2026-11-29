import React, { useState, useRef, useEffect } from 'react';
import {
  Undo2,
  Redo2,
  RotateCw,
  Trash2,
  Code2,
  Play,
  Square,
  Save,
  Download,
  Upload,
  FolderOpen,
  Volume2,
  VolumeX,
  ChevronDown,
  Cpu,
  Pencil,
} from 'lucide-react';
import { WIRE_COLORS } from '../types/circuit';

interface TopNavBarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onRotate: () => void;
  onDelete: () => void;
  wireColor: string;
  onSelectWireColor: (hex: string) => void;
  isCodeOpen: boolean;
  onToggleCode: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onSaveProject: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onToggleProjectsDrawer: () => void;
  savedNotice: string | null;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  projectName,
  onRenameProject,
  canUndo,
  canRedo,
  hasSelection,
  onUndo,
  onRedo,
  onRotate,
  onDelete,
  wireColor,
  onSelectWireColor,
  isCodeOpen,
  onToggleCode,
  isSimulating,
  onToggleSimulation,
  isMuted,
  onToggleMute,
  onSaveProject,
  onExportJson,
  onImportJson,
  onToggleProjectsDrawer,
  savedNotice,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(projectName);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [wireMenuOpen, setWireMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const wireMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftTitle(projectName);
  }, [projectName]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
      if (wireMenuRef.current && !wireMenuRef.current.contains(e.target as Node)) {
        setWireMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameProject(trimmed);
    } else {
      setDraftTitle(projectName);
    }
  };

  const activeWireObj = WIRE_COLORS.find((w) => w.hex === wireColor) || WIRE_COLORS[0];

  return (
    <header className="h-14 shrink-0 bg-[#1E293B] border-b border-slate-700/70 px-4 flex items-center justify-between gap-4 z-30 select-none">
      {/* Left: Brand, Projects Drawer Trigger, Editable Project Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleProjectsDrawer}
          title="My Mini-Projects"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4 text-cyan-400" />
          <span className="hidden xl:inline">Projects</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center">
            <Cpu className="w-4 h-4 text-cyan-400" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-100 whitespace-nowrap">
            VoltLab
          </span>
        </div>

        <span className="text-slate-600 select-none" aria-hidden="true">/</span>

        {editingTitle ? (
          <input
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(projectName);
                setEditingTitle(false);
              }
            }}
            className="bg-slate-900 border border-cyan-500/60 rounded-md px-2.5 py-1 text-sm font-medium text-slate-100 focus:outline-none w-48"
          />
        ) : (
          <button
            onClick={() => setEditingTitle(true)}
            title="Click to rename circuit"
            className="group flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-800/80 transition-colors min-w-0 cursor-pointer"
          >
            <span className="text-sm font-medium text-slate-200 truncate max-w-[180px]">
              {projectName}
            </span>
            <Pencil className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 transition-colors" />
          </button>
        )}

        {savedNotice && (
          <span className="text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
            {savedNotice}
          </span>
        )}
      </div>

      {/* Center: Canvas Editing Controls & Wire Color */}
      <div className="flex items-center gap-1 bg-slate-900/70 border border-slate-700/70 rounded-lg p-1 shrink-0">
        <button
          onClick={onUndo}
          disabled={!canUndo || isSimulating}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo || isSimulating}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-slate-700 mx-1" />

        <button
          onClick={onRotate}
          disabled={!hasSelection || isSimulating}
          title="Rotate 90° (R)"
          className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          onClick={onDelete}
          disabled={!hasSelection || isSimulating}
          title="Delete selected (Del)"
          className="p-1.5 rounded-md text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-slate-700 mx-1" />

        {/* Wire Color Selector */}
        <div className="relative" ref={wireMenuRef}>
          <button
            onClick={() => setWireMenuOpen((o) => !o)}
            title="Active Wire Color"
            className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span
              className="w-3 h-3 rounded-full border border-white/30 shrink-0"
              style={{ backgroundColor: wireColor }}
            />
            <span className="hidden lg:inline">{activeWireObj.name}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {wireMenuOpen && (
            <div className="absolute top-full left-0 mt-2 bg-[#1E293B] border border-slate-700 rounded-lg p-2 shadow-xl z-50 w-40">
              <div className="text-[11px] font-medium text-slate-400 px-1.5 pb-1.5">
                Wire Color
              </div>
              <div className="grid grid-cols-1 gap-0.5">
                {WIRE_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    onClick={() => {
                      onSelectWireColor(c.hex);
                      setWireMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                      wireColor === c.hex
                        ? 'bg-slate-700/80 text-white font-medium'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-slate-700 mx-1" />

        <button
          onClick={onToggleMute}
          title={isMuted ? 'Unmute Buzzer Audio' : 'Mute Buzzer Audio'}
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            isMuted
              ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
              : 'text-cyan-400 hover:bg-slate-800'
          }`}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Right: Code, Start/Stop Simulation, Export/Save */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          onClick={onToggleCode}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isCodeOpen
              ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300'
              : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>Code</span>
        </button>

        <button
          onClick={onToggleSimulation}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            isSimulating
              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-[0_0_18px_rgba(225,29,72,0.45)]'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
          }`}
        >
          {isSimulating ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop Simulation</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Simulation</span>
            </>
          )}
        </button>

        <div className="relative" ref={exportMenuRef}>
          <button
            onClick={() => setExportMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>Export / Save</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {exportMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-[#1E293B] border border-slate-700 rounded-lg p-1.5 shadow-xl z-50">
              <button
                onClick={() => {
                  onSaveProject();
                  setExportMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4 text-emerald-400" />
                <span>Save to Local Storage</span>
              </button>
              <button
                onClick={() => {
                  onToggleProjectsDrawer();
                  setExportMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <span>My Mini-Projects</span>
              </button>
              <div className="my-1 border-t border-slate-700/70" />
              <button
                onClick={() => {
                  onExportJson();
                  setExportMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>Download Circuit JSON</span>
              </button>
              <button
                onClick={() => {
                  fileInputRef.current?.click();
                  setExportMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-slate-400" />
                <span>Import Circuit JSON</span>
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </header>
  );
};
