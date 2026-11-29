import React, { useState, useMemo } from 'react';
import { Search, Layers, Sparkles, Plus, ArrowRight } from 'lucide-react';
import {
  ComponentCategory,
  ComponentProperties,
  ComponentType,
  StarterTemplate,
} from '../types/circuit';
import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { STARTER_TEMPLATES } from '../data/starterTemplates';
import { ComponentSvg } from './svg/ComponentSvg';

interface CatalogTrayItem {
  key: string;
  type: ComponentType;
  label: string;
  category: ComponentCategory;
  description: string;
  presetProps?: ComponentProperties;
}

const TRAY_ITEMS: CatalogTrayItem[] = [
  {
    key: 'arduino-uno',
    type: 'arduino-uno',
    label: 'Arduino Uno R3',
    category: 'microcontrollers',
    description: 'ATmega328P board with 14 digital & 6 analog pins',
  },
  {
    key: 'led-red',
    type: 'led',
    label: 'Red LED',
    category: 'outputs',
    description: 'Standard 5mm red light-emitting diode',
    presetProps: { color: 'red' },
  },
  {
    key: 'led-green',
    type: 'led',
    label: 'Green LED',
    category: 'outputs',
    description: 'Standard 5mm emerald green diode',
    presetProps: { color: 'green' },
  },
  {
    key: 'led-blue',
    type: 'led',
    label: 'Blue LED',
    category: 'outputs',
    description: 'Standard 5mm bright blue diode',
    presetProps: { color: 'blue' },
  },
  {
    key: 'lcd-16x2',
    type: 'lcd-16x2',
    label: '16x2 LCD Display',
    category: 'outputs',
    description: 'Alphanumeric backlit 16x2 character screen',
  },
  {
    key: 'buzzer',
    type: 'buzzer',
    label: 'Passive Buzzer',
    category: 'outputs',
    description: 'Piezo transducer driven by Arduino tone()',
  },
  {
    key: 'servo',
    type: 'servo',
    label: 'Micro Servo',
    category: 'outputs',
    description: 'SG90 positional 0–180° rotating horn',
  },
  {
    key: 'pushbutton',
    type: 'pushbutton',
    label: 'Pushbutton',
    category: 'inputs',
    description: 'Momentary 4-pin tactile switch',
  },
  {
    key: 'potentiometer',
    type: 'potentiometer',
    label: 'Potentiometer',
    category: 'inputs',
    description: '10kΩ rotary analog dial (0–1023)',
  },
  {
    key: 'slide-switch',
    type: 'slide-switch',
    label: 'Slide Switch',
    category: 'inputs',
    description: 'SPDT latching toggle switch',
  },
  {
    key: 'photoresistor',
    type: 'photoresistor',
    label: 'Photoresistor',
    category: 'inputs',
    description: 'Light-dependent resistor (LDR)',
  },
  {
    key: 'battery-9v',
    type: 'battery-9v',
    label: '9V Battery',
    category: 'basic',
    description: 'DC power cell with + and - terminals',
  },
  {
    key: 'resistor',
    type: 'resistor',
    label: 'Resistor',
    category: 'basic',
    description: 'Axial 220Ω resistor (editable Ohms)',
  },
  {
    key: 'breadboard',
    type: 'breadboard',
    label: 'Mini Breadboard',
    category: 'basic',
    description: '20-column solderless prototyping board',
  },
];

const CATEGORY_LABELS: Array<{ id: 'all' | ComponentCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'microcontrollers', label: 'MCU' },
  { id: 'outputs', label: 'Outputs' },
  { id: 'inputs', label: 'Inputs' },
  { id: 'basic', label: 'Basic' },
];

interface ComponentDrawerProps {
  isSimulating: boolean;
  onAddComponent: (type: ComponentType, presetProps?: ComponentProperties) => void;
  onLoadTemplate: (template: StarterTemplate) => void;
}

export const ComponentDrawer: React.FC<ComponentDrawerProps> = ({
  isSimulating,
  onAddComponent,
  onLoadTemplate,
}) => {
  const [activeTab, setActiveTab] = useState<'components' | 'templates'>('components');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<'all' | ComponentCategory>('all');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TRAY_ITEMS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, category]);

  return (
    <aside className="w-[30%] min-w-[300px] max-w-[420px] h-full bg-[#1E293B] border-l border-slate-700/70 flex flex-col select-none shrink-0 z-20">
      {/* Top Segmented Tabs */}
      <div className="p-3 border-b border-slate-700/70">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900/80 rounded-lg border border-slate-700/60">
          <button
            onClick={() => setActiveTab('components')}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'components'
                ? 'bg-[#1E293B] text-cyan-300 shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Components</span>
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-[#1E293B] text-emerald-300 shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Starter Templates</span>
          </button>
        </div>
      </div>

      {activeTab === 'components' ? (
        <>
          {/* Search & Category Filter */}
          <div className="p-3 space-y-2.5 border-b border-slate-700/50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search components..."
                className="w-full bg-slate-900/90 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {CATEGORY_LABELS.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat.id
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Component Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {isSimulating && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                Stop simulation to add or rearrange circuit components.
              </div>
            )}

            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No components match "{searchQuery}".
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {filteredItems.map((item) => {
                  const def = COMPONENT_CATALOG[item.type];
                  const previewComp = {
                    id: `preview-${item.key}`,
                    type: item.type,
                    x: 0,
                    y: 0,
                    rotation: 0,
                    props: { ...def.defaultProps, ...item.presetProps },
                  };

                  return (
                    <div
                      key={item.key}
                      draggable={!isSimulating}
                      onDragStart={(e) => {
                        if (isSimulating) {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.setData(
                          'application/voltlab-component',
                          JSON.stringify({
                            type: item.type,
                            presetProps: item.presetProps || {},
                          })
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        if (!isSimulating) {
                          onAddComponent(item.type, item.presetProps);
                        }
                      }}
                      title={item.description}
                      className={`group rounded-lg bg-[#0F172A]/85 border border-slate-700/80 p-2.5 flex flex-col items-center text-center transition-all ${
                        isSimulating
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:border-cyan-500/60 hover:bg-slate-900 cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      <div className="w-full h-16 flex items-center justify-center mb-2 overflow-hidden">
                        <svg
                          viewBox={`-6 -6 ${def.width + 12} ${def.height + 12}`}
                          className="max-w-full max-h-full"
                        >
                          <ComponentSvg component={previewComp} isRunning={false} />
                        </svg>
                      </div>
                      <div className="w-full flex items-center justify-between gap-1 pt-1 border-t border-slate-800">
                        <span className="text-[11px] font-medium text-slate-200 truncate">
                          {item.label}
                        </span>
                        <Plus className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0 transition-colors" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Starter Templates Tab */
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <p className="text-xs text-slate-400 leading-relaxed px-1">
            Load a pre-wired Arduino circuit and sketch with one click, then press Start Simulation.
          </p>

          {STARTER_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-lg bg-[#0F172A]/90 border border-slate-700/80 p-3.5 space-y-2.5 hover:border-cyan-500/50 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{tpl.name}</h3>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span className="text-cyan-400 font-medium">{tpl.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.project.components.length} parts</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.project.wires.length} wires</span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">{tpl.subtitle}</p>

              <div className="text-[11px] text-slate-500 font-mono truncate">
                {tpl.componentsList.join(' · ')}
              </div>

              <button
                onClick={() => onLoadTemplate(tpl)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-slate-800 hover:bg-cyan-500/15 hover:text-cyan-300 border border-slate-700 hover:border-cyan-500/50 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                <span>Load Circuit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
};
