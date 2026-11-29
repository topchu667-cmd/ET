export type ComponentType =
  | 'arduino-uno'
  | 'led'
  | 'lcd-16x2'
  | 'buzzer'
  | 'servo'
  | 'pushbutton'
  | 'potentiometer'
  | 'slide-switch'
  | 'photoresistor'
  | 'battery-9v'
  | 'resistor'
  | 'breadboard';

export type ComponentCategory =
  | 'microcontrollers'
  | 'outputs'
  | 'inputs'
  | 'basic';

export type LedColor = 'red' | 'green' | 'blue' | 'amber' | 'cyan';

export interface PinDefinition {
  id: string;
  label: string;
  x: number; // relative to component unrotated top-left
  y: number;
  kind: 'power' | 'ground' | 'digital' | 'analog' | 'passive';
}

export interface ComponentDefinition {
  type: ComponentType;
  name: string;
  shortName: string;
  category: ComponentCategory;
  description: string;
  width: number;
  height: number;
  pins: PinDefinition[];
  defaultProps: ComponentProperties;
}

export interface ComponentProperties {
  color?: LedColor;
  resistance?: number; // Ohms for resistor
  voltage?: number; // Volts for battery
  value?: number; // 0..1023 for potentiometer or photoresistor light level
  pressed?: boolean; // pushbutton runtime state
  switchOn?: boolean; // slide switch state (true = T1-COM, false = T2-COM)
  label?: string;
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;
  x: number;
  y: number;
  rotation: number; // 0, 90, 180, 270
  props: ComponentProperties;
}

export interface Wire {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
  waypoints?: { x: number; y: number }[];
}

export interface CircuitProject {
  id: string;
  name: string;
  code: string;
  components: CircuitComponent[];
  wires: Wire[];
  updatedAt: number;
}

export interface StarterTemplate {
  id: string;
  name: string;
  subtitle: string;
  difficulty: string;
  componentsList: string[];
  project: Omit<CircuitProject, 'id' | 'updatedAt'>;
}

export interface SerialLine {
  id: string;
  text: string;
  timestamp: string;
  type: 'output' | 'error' | 'info';
}

export interface LedRuntimeState {
  brightness: number; // 0..1
  noResistorWarning: boolean;
  powered: boolean;
}

export interface BuzzerRuntimeState {
  active: boolean;
  frequency: number;
}

export interface LcdRuntimeState {
  powered: boolean;
  backlight: boolean;
  lines: [string, string];
}

export interface SimulationState {
  running: boolean;
  pinVoltages: Record<string, number>; // key: `${compId}:${pinId}` -> voltage (0..9)
  activeWires: Record<string, boolean>; // key: wireId -> energized
  leds: Record<string, LedRuntimeState>;
  servos: Record<string, number>; // compId -> angle 0..180
  buzzers: Record<string, BuzzerRuntimeState>;
  lcds: Record<string, LcdRuntimeState>;
  arduinoBuiltinLed: Record<string, boolean>; // compId -> pin 13 onboard LED
  arduinoTxActive: Record<string, boolean>;
  arduinoAnalogReads: Record<string, number>; // compId:pinId -> 0..1023
}

export const GRID_SIZE = 15;

export const WIRE_COLORS = [
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Slate', hex: '#CBD5E1' },
];
