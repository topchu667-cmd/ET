import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  CircuitComponent,
  CircuitProject,
  ComponentProperties,
  ComponentType,
  GRID_SIZE,
  SerialLine,
  SimulationState,
  StarterTemplate,
  WIRE_COLORS,
  Wire,
} from './types/circuit';
import { COMPONENT_CATALOG } from './data/componentCatalog';
import { STARTER_TEMPLATES } from './data/starterTemplates';
import {
  ArduinoRuntimeOutputs,
  pinKey,
  solveCircuit,
} from './engine/circuitSolver';
import { ArduinoSketchRunner } from './engine/arduinoInterpreter';
import { audioEngine } from './engine/audioEngine';
import { TopNavBar } from './components/TopNavBar';
import { CircuitCanvas } from './components/CircuitCanvas';
import { ComponentDrawer } from './components/ComponentDrawer';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { ProjectsDrawer } from './components/ProjectsDrawer';

const STORAGE_KEY = 'voltlab_saved_projects_v1';

const EMPTY_SIM_STATE: SimulationState = {
  running: false,
  pinVoltages: {},
  activeWires: {},
  leds: {},
  servos: {},
  buzzers: {},
  lcds: {},
  arduinoBuiltinLed: {},
  arduinoTxActive: {},
  arduinoAnalogReads: {},
};

interface HistorySnapshot {
  components: CircuitComponent[];
  wires: Wire[];
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function loadSavedProjects(): CircuitProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }

  // Seed initial mini-projects from starter templates
  const now = Date.now();
  const seeded: CircuitProject[] = STARTER_TEMPLATES.map((tpl, idx) => ({
    id: `proj-${tpl.id}`,
    name: tpl.project.name,
    code: tpl.project.code,
    components: tpl.project.components,
    wires: tpl.project.wires,
    updatedAt: now - idx * 1000 * 60 * 35,
  }));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // ignore
  }
  return seeded;
}

const DEFAULT_BLANK_CODE = `// VoltLab Arduino Sketch
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`;

export default function App() {
  const initialTemplate = STARTER_TEMPLATES[0].project;

  const [projectId, setProjectId] = useState<string>('proj-blink-led');
  const [projectName, setProjectName] = useState<string>(initialTemplate.name);
  const [code, setCode] = useState<string>(initialTemplate.code);
  const [components, setComponents] = useState<CircuitComponent[]>(initialTemplate.components);
  const [wires, setWires] = useState<Wire[]>(initialTemplate.wires);

  // History for Undo / Redo
  const [history, setHistory] = useState<HistorySnapshot[]>([
    { components: initialTemplate.components, wires: initialTemplate.wires },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Selection & UI state
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [wireColor, setWireColor] = useState<string>(WIRE_COLORS[0].hex);
  const [isCodeOpen, setIsCodeOpen] = useState<boolean>(false);
  const [isProjectsOpen, setIsProjectsOpen] = useState<boolean>(false);
  const [savedProjects, setSavedProjects] = useState<CircuitProject[]>(loadSavedProjects);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Simulation state
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simState, setSimState] = useState<SimulationState>(EMPTY_SIM_STATE);
  const [serialLines, setSerialLines] = useState<SerialLine[]>([]);

  // Live mutable refs for real-time interpreter & solver
  const componentsRef = useRef<CircuitComponent[]>(components);
  const wiresRef = useRef<Wire[]>(wires);
  const isSimulatingRef = useRef<boolean>(isSimulating);
  const runnersRef = useRef<Record<string, ArduinoSketchRunner>>({});
  const simStateRef = useRef<SimulationState>(EMPTY_SIM_STATE);
  const viewportCenterGetterRef = useRef<() => { x: number; y: number }>(() => ({
    x: 360,
    y: 220,
  }));

  useEffect(() => {
    componentsRef.current = components;
  }, [components]);

  useEffect(() => {
    wiresRef.current = wires;
  }, [wires]);

  useEffect(() => {
    isSimulatingRef.current = isSimulating;
  }, [isSimulating]);

  const appendSerial = useCallback(
    (text: string, type: 'output' | 'error' | 'info' = 'output') => {
      setSerialLines((prev) => {
        const next = [
          ...prev,
          { id: makeId('ser'), text, timestamp: nowTimeStr(), type },
        ];
        return next.length > 250 ? next.slice(next.length - 250) : next;
      });
    },
    []
  );

  const recomputeSimulation = useCallback(() => {
    if (!isSimulatingRef.current) return;

    const arduinoOutputsByComp: Record<string, ArduinoRuntimeOutputs> = {};
    for (const [compId, runner] of Object.entries(runnersRef.current)) {
      arduinoOutputsByComp[compId] = runner.getOutputs();
    }

    const nextSim = solveCircuit(
      componentsRef.current,
      wiresRef.current,
      arduinoOutputsByComp
    );
    simStateRef.current = nextSim;
    setSimState(nextSim);

    // Update buzzer audio
    const activeBuzzer = Object.values(nextSim.buzzers).find((b) => b.active && b.frequency > 0);
    if (activeBuzzer) {
      audioEngine.playTone(activeBuzzer.frequency);
    } else {
      audioEngine.stop();
    }
  }, []);

  const stopSimulation = useCallback(() => {
    Object.values(runnersRef.current).forEach((r) => r.stop());
    runnersRef.current = {};
    audioEngine.stop();
    isSimulatingRef.current = false;
    setIsSimulating(false);
    simStateRef.current = EMPTY_SIM_STATE;
    setSimState(EMPTY_SIM_STATE);
  }, []);

  const startSimulation = useCallback(() => {
    stopSimulation();
    setSerialLines([]);
    isSimulatingRef.current = true;
    setIsSimulating(true);

    const arduinos = componentsRef.current.filter((c) => c.type === 'arduino-uno');
    const newRunners: Record<string, ArduinoSketchRunner> = {};

    for (const board of arduinos) {
      const runner = new ArduinoSketchRunner(code, {
        onSerial: (txt, type) => appendSerial(txt, type),
        readDigitalPin: (pinId) => {
          // Re-solve passively so input changes (pushbutton/switch) reflect immediately
          const tempOutputs: Record<string, ArduinoRuntimeOutputs> = {};
          for (const [cid, r] of Object.entries(runnersRef.current)) {
            tempOutputs[cid] = r.getOutputs();
          }
          const latest = solveCircuit(componentsRef.current, wiresRef.current, tempOutputs);
          const v = latest.pinVoltages[pinKey(board.id, pinId)] ?? 0;
          return v >= 2.3 ? 1 : 0;
        },
        readAnalogPin: (pinId) => {
          const tempOutputs: Record<string, ArduinoRuntimeOutputs> = {};
          for (const [cid, r] of Object.entries(runnersRef.current)) {
            tempOutputs[cid] = r.getOutputs();
          }
          const latest = solveCircuit(componentsRef.current, wiresRef.current, tempOutputs);
          return latest.arduinoAnalogReads[pinKey(board.id, pinId)] ?? 0;
        },
        onStateChange: () => {
          recomputeSimulation();
        },
      });

      const err = runner.compile();
      if (err) {
        appendSerial(`Compile Error: ${err}`, 'error');
        setIsCodeOpen(true);
        stopSimulation();
        return;
      }
      newRunners[board.id] = runner;
    }

    runnersRef.current = newRunners;
    recomputeSimulation();

    Object.values(newRunners).forEach((runner) => {
      runner.start();
    });
  }, [code, appendSerial, recomputeSimulation, stopSimulation]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Object.values(runnersRef.current).forEach((r) => r.stop());
      audioEngine.stop();
    };
  }, []);

  const pushHistory = useCallback(
    (nextComponents: CircuitComponent[], nextWires: Wire[]) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, { components: nextComponents, wires: nextWires }];
        return updated.length > 50 ? updated.slice(updated.length - 50) : updated;
      });
      setHistoryIndex((idx) => Math.min(idx + 1, 49));
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0 || isSimulating) return;
    const nextIdx = historyIndex - 1;
    const snap = history[nextIdx];
    setHistoryIndex(nextIdx);
    setComponents(snap.components);
    setWires(snap.wires);
    setSelectedCompId(null);
    setSelectedWireId(null);
  }, [history, historyIndex, isSimulating]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1 || isSimulating) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    setHistoryIndex(nextIdx);
    setComponents(snap.components);
    setWires(snap.wires);
    setSelectedCompId(null);
    setSelectedWireId(null);
  }, [history, historyIndex, isSimulating]);

  const handleAddComponent = useCallback(
    (type: ComponentType, presetProps?: ComponentProperties) => {
      if (isSimulating) return;
      const def = COMPONENT_CATALOG[type];
      const center = viewportCenterGetterRef.current();
      const offset = (components.length % 5) * GRID_SIZE;
      const x = Math.round((center.x - def.width / 2 + offset) / GRID_SIZE) * GRID_SIZE;
      const y = Math.round((center.y - def.height / 2 + offset) / GRID_SIZE) * GRID_SIZE;

      const newComp: CircuitComponent = {
        id: makeId(type.split('-')[0]),
        type,
        x,
        y,
        rotation: 0,
        props: { ...def.defaultProps, ...presetProps },
      };
      const nextComps = [...components, newComp];
      setComponents(nextComps);
      setSelectedCompId(newComp.id);
      setSelectedWireId(null);
      pushHistory(nextComps, wires);
    },
    [components, wires, isSimulating, pushHistory]
  );

  const handleDropNewComponent = useCallback(
    (
      type: ComponentType,
      x: number,
      y: number,
      presetProps?: ComponentProperties
    ) => {
      if (isSimulating) return;
      const def = COMPONENT_CATALOG[type];
      const newComp: CircuitComponent = {
        id: makeId(type.split('-')[0]),
        type,
        x,
        y,
        rotation: 0,
        props: { ...def.defaultProps, ...presetProps },
      };
      const nextComps = [...components, newComp];
      setComponents(nextComps);
      setSelectedCompId(newComp.id);
      setSelectedWireId(null);
      pushHistory(nextComps, wires);
    },
    [components, wires, isSimulating, pushHistory]
  );

  const handleMoveComponent = useCallback((id: string, x: number, y: number) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, x, y } : c))
    );
  }, []);

  const handleCommitMove = useCallback(() => {
    pushHistory(componentsRef.current, wiresRef.current);
  }, [pushHistory]);

  const handleAddWire = useCallback(
    (
      fromCompId: string,
      fromPinId: string,
      toCompId: string,
      toPinId: string,
      waypoints?: { x: number; y: number }[]
    ) => {
      if (isSimulating) return;
      const newWire: Wire = {
        id: makeId('w'),
        fromCompId,
        fromPinId,
        toCompId,
        toPinId,
        color: wireColor,
        waypoints,
      };
      const nextWires = [...wires, newWire];
      setWires(nextWires);
      setSelectedWireId(newWire.id);
      setSelectedCompId(null);
      pushHistory(components, nextWires);
    },
    [components, wires, wireColor, isSimulating, pushHistory]
  );

  const handleRotateSelected = useCallback(() => {
    if (!selectedCompId || isSimulating) return;
    const nextComps = components.map((c) =>
      c.id === selectedCompId ? { ...c, rotation: (c.rotation + 90) % 360 } : c
    );
    setComponents(nextComps);
    pushHistory(nextComps, wires);
  }, [selectedCompId, components, wires, isSimulating, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (isSimulating) return;
    if (selectedCompId) {
      const nextComps = components.filter((c) => c.id !== selectedCompId);
      const nextWires = wires.filter(
        (w) => w.fromCompId !== selectedCompId && w.toCompId !== selectedCompId
      );
      setComponents(nextComps);
      setWires(nextWires);
      setSelectedCompId(null);
      pushHistory(nextComps, nextWires);
    } else if (selectedWireId) {
      const nextWires = wires.filter((w) => w.id !== selectedWireId);
      setWires(nextWires);
      setSelectedWireId(null);
      pushHistory(components, nextWires);
    }
  }, [selectedCompId, selectedWireId, components, wires, isSimulating, pushHistory]);

  const handleUpdateCompProps = useCallback(
    (id: string, patch: Partial<ComponentProperties>) => {
      const nextComps = componentsRef.current.map((c) =>
        c.id === id ? { ...c, props: { ...c.props, ...patch } } : c
      );
      componentsRef.current = nextComps;
      setComponents(nextComps);
      if (isSimulatingRef.current) {
        recomputeSimulation();
      }
    },
    [recomputeSimulation]
  );

  const handleSelectWireColor = useCallback(
    (hex: string) => {
      setWireColor(hex);
      if (selectedWireId && !isSimulating) {
        const nextWires = wires.map((w) =>
          w.id === selectedWireId ? { ...w, color: hex } : w
        );
        setWires(nextWires);
        pushHistory(components, nextWires);
      }
    },
    [selectedWireId, wires, components, isSimulating, pushHistory]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 'r') {
        handleRotateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleRotateSelected, handleDeleteSelected]);

  // Persistence & Project Management
  const persistProjects = (list: CircuitProject[]) => {
    setSavedProjects(list);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveProject = () => {
    const current: CircuitProject = {
      id: projectId,
      name: projectName,
      code,
      components,
      wires,
      updatedAt: Date.now(),
    };
    const existingIdx = savedProjects.findIndex((p) => p.id === projectId);
    const nextList =
      existingIdx >= 0
        ? savedProjects.map((p, i) => (i === existingIdx ? current : p))
        : [current, ...savedProjects];
    persistProjects(nextList);
    setSavedNotice('Saved');
    window.setTimeout(() => setSavedNotice(null), 2000);
  };

  const handleLoadProject = (proj: CircuitProject) => {
    stopSimulation();
    setProjectId(proj.id);
    setProjectName(proj.name);
    setCode(proj.code);
    setComponents(proj.components);
    setWires(proj.wires);
    setSelectedCompId(null);
    setSelectedWireId(null);
    setHistory([{ components: proj.components, wires: proj.wires }]);
    setHistoryIndex(0);
    setSerialLines([]);
  };

  const handleLoadTemplate = (tpl: StarterTemplate) => {
    stopSimulation();
    const newId = `proj-${tpl.id}-${Date.now().toString(36)}`;
    setProjectId(newId);
    setProjectName(tpl.project.name);
    setCode(tpl.project.code);
    setComponents(tpl.project.components);
    setWires(tpl.project.wires);
    setSelectedCompId(null);
    setSelectedWireId(null);
    setHistory([{ components: tpl.project.components, wires: tpl.project.wires }]);
    setHistoryIndex(0);
    setSerialLines([]);
  };

  const handleNewCircuit = () => {
    stopSimulation();
    const newId = makeId('proj');
    const blankBoard: CircuitComponent[] = [
      {
        id: makeId('uno'),
        type: 'arduino-uno',
        x: 105,
        y: 135,
        rotation: 0,
        props: {},
      },
      {
        id: makeId('bb'),
        type: 'breadboard',
        x: 450,
        y: 105,
        rotation: 0,
        props: {},
      },
    ];
    setProjectId(newId);
    setProjectName('Untitled Circuit');
    setCode(DEFAULT_BLANK_CODE);
    setComponents(blankBoard);
    setWires([]);
    setSelectedCompId(null);
    setSelectedWireId(null);
    setHistory([{ components: blankBoard, wires: [] }]);
    setHistoryIndex(0);
    setSerialLines([]);
  };

  const handleDeleteSavedProject = (id: string) => {
    persistProjects(savedProjects.filter((p) => p.id !== id));
  };

  const handleExportJson = () => {
    const payload: CircuitProject = {
      id: projectId,
      name: projectName,
      code,
      components,
      wires,
      updatedAt: Date.now(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (Array.isArray(data.components) && Array.isArray(data.wires)) {
          handleLoadProject({
            id: data.id || makeId('proj'),
            name: data.name || 'Imported Circuit',
            code: typeof data.code === 'string' ? data.code : DEFAULT_BLANK_CODE,
            components: data.components,
            wires: data.wires,
            updatedAt: Date.now(),
          });
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioEngine.setMuted(next);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0F172A] text-slate-100 overflow-hidden">
      <TopNavBar
        projectName={projectName}
        onRenameProject={setProjectName}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        hasSelection={Boolean(selectedCompId || selectedWireId)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRotate={handleRotateSelected}
        onDelete={handleDeleteSelected}
        wireColor={wireColor}
        onSelectWireColor={handleSelectWireColor}
        isCodeOpen={isCodeOpen}
        onToggleCode={() => setIsCodeOpen((o) => !o)}
        isSimulating={isSimulating}
        onToggleSimulation={() =>
          isSimulating ? stopSimulation() : startSimulation()
        }
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onSaveProject={handleSaveProject}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onToggleProjectsDrawer={() => setIsProjectsOpen((o) => !o)}
        savedNotice={savedNotice}
      />

      {/* Main Split Workspace: 70% Canvas + 30% Component Drawer */}
      <main className="flex-1 flex min-h-0 relative overflow-hidden">
        <CircuitCanvas
          components={components}
          wires={wires}
          selectedCompId={selectedCompId}
          selectedWireId={selectedWireId}
          activeWireColor={wireColor}
          isSimulating={isSimulating}
          simState={simState}
          onSelectComp={setSelectedCompId}
          onSelectWire={setSelectedWireId}
          onMoveComponent={handleMoveComponent}
          onCommitMove={handleCommitMove}
          onDropNewComponent={handleDropNewComponent}
          onAddWire={handleAddWire}
          onUpdateCompProps={handleUpdateCompProps}
          onRotateSelected={handleRotateSelected}
          onDeleteSelected={handleDeleteSelected}
          onRegisterViewportCenter={(fn) => {
            viewportCenterGetterRef.current = fn;
          }}
        />

        <ComponentDrawer
          isSimulating={isSimulating}
          onAddComponent={handleAddComponent}
          onLoadTemplate={handleLoadTemplate}
        />

        <CodeEditorPanel
          isOpen={isCodeOpen}
          code={code}
          isSimulating={isSimulating}
          serialLines={serialLines}
          onChangeCode={setCode}
          onClose={() => setIsCodeOpen(false)}
          onClearSerial={() => setSerialLines([])}
          onStartSimulation={startSimulation}
        />
      </main>

      <ProjectsDrawer
        isOpen={isProjectsOpen}
        projects={savedProjects}
        activeProjectId={projectId}
        onClose={() => setIsProjectsOpen(false)}
        onNewCircuit={handleNewCircuit}
        onLoadProject={handleLoadProject}
        onDeleteProject={handleDeleteSavedProject}
      />
    </div>
  );
}
