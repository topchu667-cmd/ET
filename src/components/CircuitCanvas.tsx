import React, { useState, useRef, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCw,
  Trash2,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import {
  CircuitComponent,
  ComponentProperties,
  ComponentType,
  GRID_SIZE,
  LedColor,
  SimulationState,
  Wire,
} from '../types/circuit';
import { COMPONENT_CATALOG, getRotatedPinPosition } from '../data/componentCatalog';
import { ComponentSvg, formatOhms } from './svg/ComponentSvg';
import { pinKey } from '../engine/circuitSolver';

interface CircuitCanvasProps {
  components: CircuitComponent[];
  wires: Wire[];
  selectedCompId: string | null;
  selectedWireId: string | null;
  activeWireColor: string;
  isSimulating: boolean;
  simState: SimulationState;
  onSelectComp: (id: string | null) => void;
  onSelectWire: (id: string | null) => void;
  onMoveComponent: (id: string, x: number, y: number) => void;
  onCommitMove: () => void;
  onDropNewComponent: (
    type: ComponentType,
    x: number,
    y: number,
    presetProps?: ComponentProperties
  ) => void;
  onAddWire: (
    fromCompId: string,
    fromPinId: string,
    toCompId: string,
    toPinId: string,
    waypoints?: { x: number; y: number }[]
  ) => void;
  onUpdateCompProps: (id: string, props: Partial<ComponentProperties>) => void;
  onRotateSelected: () => void;
  onDeleteSelected: () => void;
  onRegisterViewportCenter?: (getter: () => { x: number; y: number }) => void;
}

interface WireDraft {
  fromCompId: string;
  fromPinId: string;
  startX: number;
  startY: number;
  waypoints: { x: number; y: number }[];
  cursorX: number;
  cursorY: number;
}

function snapToGrid(val: number): number {
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
}

function buildWirePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  waypoints?: { x: number; y: number }[]
): string {
  if (waypoints && waypoints.length > 0) {
    const pts = [{ x: x1, y: y1 }, ...waypoints, { x: x2, y: y2 }];
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const mx = (prev.x + curr.x) / 2;
      d += ` Q ${mx} ${prev.y}, ${mx} ${(prev.y + curr.y) / 2} T ${curr.x} ${curr.y}`;
    }
    return d;
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const sag = Math.min(48, Math.max(18, dist * 0.22));

  if (Math.abs(dx) >= Math.abs(dy)) {
    const cx1 = x1 + dx * 0.35;
    const cx2 = x2 - dx * 0.35;
    return `M ${x1} ${y1} C ${cx1} ${y1 + sag * 0.35}, ${cx2} ${y2 + sag * 0.35}, ${x2} ${y2}`;
  } else {
    const cy1 = y1 + dy * 0.45;
    const cy2 = y2 - dy * 0.45;
    return `M ${x1} ${y1} C ${x1 + sag * 0.25} ${cy1}, ${x2 - sag * 0.25} ${cy2}, ${x2} ${y2}`;
  }
}

export const CircuitCanvas: React.FC<CircuitCanvasProps> = ({
  components,
  wires,
  selectedCompId,
  selectedWireId,
  activeWireColor,
  isSimulating,
  simState,
  onSelectComp,
  onSelectWire,
  onMoveComponent,
  onCommitMove,
  onDropNewComponent,
  onAddWire,
  onUpdateCompProps,
  onRotateSelected,
  onDeleteSelected,
  onRegisterViewportCenter,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [zoom, setZoom] = useState(1);
  const [wireDraft, setWireDraft] = useState<WireDraft | null>(null);
  const [hoveredPin, setHoveredPin] = useState<{
    compId: string;
    pinId: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);

  const dragRef = useRef<{
    kind: 'pan' | 'comp';
    compId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  React.useEffect(() => {
    onRegisterViewportCenter?.(() => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 300, y: 200 };
      return {
        x: snapToGrid((rect.width / 2 - pan.x) / zoom),
        y: snapToGrid((rect.height / 2 - pan.y) / zoom),
      };
    });
  }, [pan, zoom, onRegisterViewportCenter]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.max(0.4, Math.min(2.2, zoom * factor));
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const worldX = (mouseX - pan.x) / zoom;
    const worldY = (mouseY - pan.y) / zoom;
    setPan({
      x: mouseX - worldX * nextZoom,
      y: mouseY - worldY * nextZoom,
    });
    setZoom(nextZoom);
  };

  const handleBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      if (wireDraft) setWireDraft(null);
      return;
    }

    if (wireDraft) {
      const w = screenToWorld(e.clientX, e.clientY);
      setWireDraft((prev) =>
        prev
          ? {
              ...prev,
              waypoints: [...prev.waypoints, { x: snapToGrid(w.x), y: snapToGrid(w.y) }],
            }
          : null
      );
      return;
    }

    onSelectComp(null);
    onSelectWire(null);
    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wireDraft) {
      const w = screenToWorld(e.clientX, e.clientY);
      setWireDraft((prev) => (prev ? { ...prev, cursorX: w.x, cursorY: w.y } : null));
    }

    const drag = dragRef.current;
    if (!drag) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;

    if (drag.kind === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
    } else if (drag.kind === 'comp' && drag.compId) {
      const nx = snapToGrid(drag.origX + dx / zoom);
      const ny = snapToGrid(drag.origY + dy / zoom);
      onMoveComponent(drag.compId, nx, ny);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.kind === 'comp' && drag.moved) {
      onCommitMove();
    }
    dragRef.current = null;
  };

  const handlePinClick = (
    e: React.MouseEvent,
    compId: string,
    pinId: string,
    wx: number,
    wy: number
  ) => {
    e.stopPropagation();
    if (isSimulating) return;

    if (!wireDraft) {
      setWireDraft({
        fromCompId: compId,
        fromPinId: pinId,
        startX: wx,
        startY: wy,
        waypoints: [],
        cursorX: wx,
        cursorY: wy,
      });
    } else {
      if (wireDraft.fromCompId === compId && wireDraft.fromPinId === pinId) {
        setWireDraft(null);
        return;
      }
      onAddWire(
        wireDraft.fromCompId,
        wireDraft.fromPinId,
        compId,
        pinId,
        wireDraft.waypoints.length > 0 ? wireDraft.waypoints : undefined
      );
      setWireDraft(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (isSimulating) return;
    const raw = e.dataTransfer.getData('application/voltlab-component');
    if (!raw) return;
    try {
      const { type, presetProps } = JSON.parse(raw) as {
        type: ComponentType;
        presetProps?: ComponentProperties;
      };
      const def = COMPONENT_CATALOG[type];
      const world = screenToWorld(e.clientX, e.clientY);
      const x = snapToGrid(world.x - def.width / 2);
      const y = snapToGrid(world.y - def.height / 2);
      onDropNewComponent(type, x, y, presetProps);
    } catch {
      // ignore invalid drag payload
    }
  };

  // Keyboard Escape cancels wire drawing
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && wireDraft) {
        setWireDraft(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wireDraft]);

  // Sort components so breadboards render underneath other parts
  const orderedComponents = [...components].sort((a, b) => {
    if (a.type === 'breadboard' && b.type !== 'breadboard') return -1;
    if (a.type !== 'breadboard' && b.type === 'breadboard') return 1;
    return 0;
  });

  // Lookup pin world coordinates map for wire rendering
  const pinWorldMap = new Map<string, { x: number; y: number }>();
  for (const comp of components) {
    const def = COMPONENT_CATALOG[comp.type];
    for (const pin of def.pins) {
      pinWorldMap.set(pinKey(comp.id, pin.id), getRotatedPinPosition(comp, pin));
    }
  }

  const selectedComp = components.find((c) => c.id === selectedCompId) || null;
  const selectedDef = selectedComp ? COMPONENT_CATALOG[selectedComp.type] : null;
  const ledWarnings = Object.values(simState.leds).filter((l) => l.noResistorWarning).length;

  const gridSpacing = GRID_SIZE * zoom;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onContextMenu={(e) => {
        if (wireDraft) {
          e.preventDefault();
          setWireDraft(null);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
      className="relative flex-1 h-full bg-[#0F172A] overflow-hidden select-none"
      style={{
        backgroundImage: `radial-gradient(circle, rgba(148, 163, 184, 0.22) 1.25px, transparent 1.25px)`,
        backgroundSize: `${gridSpacing}px ${gridSpacing}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
        cursor: wireDraft ? 'crosshair' : 'default',
      }}
    >
      {/* Main Interactive SVG Stage */}
      <svg className="w-full h-full block overflow-visible">
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Render Components */}
          {orderedComponents.map((comp) => {
            const def = COMPONENT_CATALOG[comp.type];
            const isSelected = comp.id === selectedCompId;
            const cx = def.width / 2;
            const cy = def.height / 2;
            const hoveredBbPin =
              hoveredPin && hoveredPin.compId === comp.id && comp.type === 'breadboard'
                ? hoveredPin.pinId
                : null;

            return (
              <g
                key={comp.id}
                transform={`translate(${comp.x}, ${comp.y})`}
                onPointerDown={(e) => {
                  if (wireDraft) return;
                  e.stopPropagation();
                  onSelectWire(null);
                  onSelectComp(comp.id);
                  if (!isSimulating) {
                    dragRef.current = {
                      kind: 'comp',
                      compId: comp.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: comp.x,
                      origY: comp.y,
                      moved: false,
                    };
                  }
                }}
                className={isSimulating ? 'cursor-default' : 'cursor-move'}
              >
                <g transform={`rotate(${comp.rotation} ${cx} ${cy})`}>
                  {/* Selection Bounding Outline */}
                  {isSelected && (
                    <rect
                      x={-6}
                      y={-6}
                      width={def.width + 12}
                      height={def.height + 12}
                      rx={8}
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth={1.5 / zoom}
                      strokeDasharray="4 3"
                    />
                  )}

                  <ComponentSvg
                    component={comp}
                    isRunning={isSimulating}
                    ledState={simState.leds[comp.id]}
                    servoAngle={simState.servos[comp.id]}
                    buzzerState={simState.buzzers[comp.id]}
                    lcdState={simState.lcds[comp.id]}
                    builtinLed={simState.arduinoBuiltinLed[comp.id]}
                    txActive={simState.arduinoTxActive[comp.id]}
                    hoveredBreadboardPin={hoveredBbPin}
                    onPressPushbutton={(id, pressed) =>
                      onUpdateCompProps(id, { pressed })
                    }
                    onToggleSlideSwitch={(id) =>
                      onUpdateCompProps(id, {
                        switchOn: comp.props.switchOn === false ? true : false,
                      })
                    }
                    onChangePotentiometer={(id, value) =>
                      onUpdateCompProps(id, { value })
                    }
                  />
                </g>

                {/* Interactive Pin Terminals (in component local space using rotated positions) */}
                {def.pins.map((pin) => {
                  const worldPos = getRotatedPinPosition(comp, pin);
                  const localX = worldPos.x - comp.x;
                  const localY = worldPos.y - comp.y;
                  const isHovered =
                    hoveredPin?.compId === comp.id && hoveredPin?.pinId === pin.id;
                  const isDraftSource =
                    wireDraft?.fromCompId === comp.id && wireDraft?.fromPinId === pin.id;
                  const isBb = comp.type === 'breadboard';
                  const pinVoltage = simState.pinVoltages[pinKey(comp.id, pin.id)];

                  return (
                    <g
                      key={pin.id}
                      transform={`translate(${localX}, ${localY})`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) =>
                        handlePinClick(e, comp.id, pin.id, worldPos.x, worldPos.y)
                      }
                      onMouseEnter={() =>
                        setHoveredPin({
                          compId: comp.id,
                          pinId: pin.id,
                          label: pin.label,
                          x: worldPos.x,
                          y: worldPos.y,
                        })
                      }
                      onMouseLeave={() => setHoveredPin(null)}
                      className={isSimulating ? 'cursor-default' : 'cursor-crosshair'}
                    >
                      {/* Generous invisible hit area */}
                      <circle r={isBb ? 6.5 : 7.5} fill="transparent" />

                      {/* Visual pin pad */}
                      {(!isBb || isHovered || isDraftSource) && (
                        <circle
                          r={isHovered || isDraftSource ? 5.2 : 3.2}
                          fill={
                            isDraftSource
                              ? '#22D3EE'
                              : isHovered
                              ? '#06B6D4'
                              : isSimulating && pinVoltage !== undefined && pinVoltage >= 2.0
                              ? '#10B981'
                              : '#0F172A'
                          }
                          fillOpacity={isBb && !isHovered && !isDraftSource ? 0 : 0.85}
                          stroke={
                            isDraftSource || isHovered
                              ? '#67E8F9'
                              : pin.kind === 'power'
                              ? '#EF4444'
                              : pin.kind === 'ground'
                              ? '#94A3B8'
                              : '#06B6D4'
                          }
                          strokeWidth={isHovered || isDraftSource ? 1.8 : 1.1}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Render Committed Wires */}
          {wires.map((wire) => {
            const p1 = pinWorldMap.get(pinKey(wire.fromCompId, wire.fromPinId));
            const p2 = pinWorldMap.get(pinKey(wire.toCompId, wire.toPinId));
            if (!p1 || !p2) return null;

            const d = buildWirePath(p1.x, p1.y, p2.x, p2.y, wire.waypoints);
            const isSelected = wire.id === selectedWireId;
            const isEnergized = isSimulating && simState.activeWires[wire.id];

            return (
              <g
                key={wire.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectComp(null);
                  onSelectWire(wire.id);
                }}
                className="cursor-pointer"
              >
                {/* Wide hit path */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />

                {/* Selection halo */}
                {isSelected && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth={7}
                    strokeLinecap="round"
                    opacity={0.45}
                  />
                )}

                {/* Outer dark insulation border */}
                <path
                  d={d}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={5}
                  strokeLinecap="round"
                />

                {/* Core wire color */}
                <path
                  d={d}
                  fill="none"
                  stroke={wire.color}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                />

                {/* Live electrical flow pulse */}
                {isEnergized && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    opacity={0.65}
                    className="wire-flow"
                  />
                )}

                {/* Terminal solder dots */}
                <circle cx={p1.x} cy={p1.y} r={3.5} fill={wire.color} stroke="#0F172A" strokeWidth={1} />
                <circle cx={p2.x} cy={p2.y} r={3.5} fill={wire.color} stroke="#0F172A" strokeWidth={1} />
              </g>
            );
          })}

          {/* Render In-Progress Wire Preview */}
          {wireDraft && (
            <g pointerEvents="none">
              <path
                d={buildWirePath(
                  wireDraft.startX,
                  wireDraft.startY,
                  wireDraft.cursorX,
                  wireDraft.cursorY,
                  wireDraft.waypoints
                )}
                fill="none"
                stroke={activeWireColor}
                strokeWidth={2.8}
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
              <circle cx={wireDraft.startX} cy={wireDraft.startY} r={4.5} fill={activeWireColor} />
            </g>
          )}

          {/* Hovered Pin Label Tooltip */}
          {hoveredPin && (
            <g
              transform={`translate(${hoveredPin.x}, ${hoveredPin.y - 16})`}
              pointerEvents="none"
            >
              <rect
                x={-48}
                y={-14}
                width={96}
                height={18}
                rx={4}
                fill="#0F172A"
                stroke="#334155"
                strokeWidth={1}
              />
              <text
                x={0}
                y={-2}
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize={9}
                fontFamily="IBM Plex Mono"
              >
                {hoveredPin.label}
              </text>
            </g>
          )}
        </g>
      </svg>

      {/* Active Wire Hint Banner */}
      {wireDraft && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-[#1E293B]/95 border border-cyan-500/50 text-xs text-cyan-200 shadow-lg pointer-events-none">
          Click a destination pin to finish wire · Click canvas for bend · Esc to cancel
        </div>
      )}

      {/* Missing Resistor Overcurrent Warning Banner */}
      {isSimulating && ledWarnings > 0 && (
        <div className="absolute top-3 left-3 flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/50 text-xs text-amber-200 shadow-lg">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {ledWarnings} LED{ledWarnings > 1 ? 's' : ''} connected without a current-limiting resistor.
          </span>
        </div>
      )}

      {/* Component Inspector Card */}
      {selectedComp && selectedDef && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 right-3 w-64 rounded-lg bg-[#1E293B]/95 backdrop-blur-sm border border-slate-700 shadow-xl p-3.5 space-y-3 z-10"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-700/70">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>{selectedDef.name}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                {selectedDef.description}
              </p>
            </div>
          </div>

          {/* Resistor Ohms */}
          {selectedComp.type === 'resistor' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Resistance</span>
                <span className="font-mono text-cyan-300">
                  {formatOhms(selectedComp.props.resistance ?? 220)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[100, 220, 330, 1000, 4700, 10000].map((val) => (
                  <button
                    key={val}
                    onClick={() => onUpdateCompProps(selectedComp.id, { resistance: val })}
                    className={`py-1 px-1.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                      (selectedComp.props.resistance ?? 220) === val
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {formatOhms(val)}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={10000000}
                  value={selectedComp.props.resistance ?? 220}
                  onChange={(e) =>
                    onUpdateCompProps(selectedComp.id, {
                      resistance: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <span className="text-xs font-mono text-slate-400">Ω</span>
              </div>
            </div>
          )}

          {/* LED Color */}
          {selectedComp.type === 'led' && (
            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 font-medium block">LED Color</span>
              <div className="grid grid-cols-5 gap-1.5">
                {(['red', 'green', 'blue', 'amber', 'cyan'] as LedColor[]).map((col) => (
                  <button
                    key={col}
                    onClick={() => onUpdateCompProps(selectedComp.id, { color: col })}
                    title={col}
                    className={`h-7 rounded-md border text-[10px] capitalize font-medium transition-all cursor-pointer ${
                      (selectedComp.props.color || 'red') === col
                        ? 'border-white ring-1 ring-cyan-400 text-white'
                        : 'border-slate-700 text-slate-300 opacity-75 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor:
                        col === 'red'
                          ? '#991B1B'
                          : col === 'green'
                          ? '#065F46'
                          : col === 'blue'
                          ? '#1E40AF'
                          : col === 'amber'
                          ? '#92400E'
                          : '#155E75',
                    }}
                  >
                    {col.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Potentiometer Slider */}
          {selectedComp.type === 'potentiometer' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Wiper Position</span>
                <span className="font-mono text-cyan-300">
                  {selectedComp.props.value ?? 512} / 1023
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1023}
                value={selectedComp.props.value ?? 512}
                onChange={(e) =>
                  onUpdateCompProps(selectedComp.id, { value: Number(e.target.value) })
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          )}

          {/* Photoresistor Light Level */}
          {selectedComp.type === 'photoresistor' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Ambient Light</span>
                <span className="font-mono text-amber-300">
                  {selectedComp.props.value ?? 640} lux
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1023}
                value={selectedComp.props.value ?? 640}
                onChange={(e) =>
                  onUpdateCompProps(selectedComp.id, { value: Number(e.target.value) })
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Dark (100kΩ)</span>
                <span>Bright (200Ω)</span>
              </div>
            </div>
          )}

          {/* Battery Voltage */}
          {selectedComp.type === 'battery-9v' && (
            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 font-medium block">Supply Voltage</span>
              <div className="grid grid-cols-4 gap-1">
                {[3.3, 5, 9, 12].map((v) => (
                  <button
                    key={v}
                    onClick={() => onUpdateCompProps(selectedComp.id, { voltage: v })}
                    className={`py-1 rounded text-[11px] font-mono border cursor-pointer ${
                      (selectedComp.props.voltage ?? 9) === v
                        ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {v}V
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Slide Switch */}
          {selectedComp.type === 'slide-switch' && (
            <button
              onClick={() =>
                onUpdateCompProps(selectedComp.id, {
                  switchOn: selectedComp.props.switchOn === false ? true : false,
                })
              }
              className="w-full py-1.5 px-3 rounded bg-slate-900 border border-slate-700 hover:border-cyan-500 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              Active Contact: {selectedComp.props.switchOn !== false ? 'Terminal 1' : 'Terminal 2'}
            </button>
          )}

          {/* Quick Actions */}
          {!isSimulating && (
            <div className="pt-2 border-t border-slate-700/70 flex items-center gap-2">
              <button
                onClick={onRotateSelected}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate</span>
              </button>
              <button
                onClick={onDeleteSelected}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Zoom Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 flex items-center gap-1 bg-[#1E293B]/95 border border-slate-700 rounded-lg p-1 shadow-lg"
      >
        <button
          onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
          title="Zoom out"
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="px-2 text-xs font-mono text-slate-300 min-w-[46px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
          title="Zoom in"
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 40, y: 40 });
          }}
          title="Reset view"
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
