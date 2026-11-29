import {
  ComponentDefinition,
  ComponentType,
  PinDefinition,
  GRID_SIZE,
} from '../types/circuit';

function generateBreadboardPins(): PinDefinition[] {
  const pins: PinDefinition[] = [];
  const cols = 20;

  // Top power rails (+ at y=15, - at y=30)
  for (let c = 1; c <= cols; c++) {
    const x = c * GRID_SIZE;
    pins.push({
      id: `top_pos_${c}`,
      label: `Top + (${c})`,
      x,
      y: 15,
      kind: 'power',
    });
    pins.push({
      id: `top_neg_${c}`,
      label: `Top - (${c})`,
      x,
      y: 30,
      kind: 'ground',
    });
  }

  // Top terminal strips: rows a..e (y = 60, 75, 90, 105, 120)
  const topRows = ['a', 'b', 'c', 'd', 'e'];
  topRows.forEach((rowLabel, rIdx) => {
    const y = 60 + rIdx * GRID_SIZE;
    for (let c = 1; c <= cols; c++) {
      pins.push({
        id: `${rowLabel}${c}`,
        label: `${c}${rowLabel.toUpperCase()}`,
        x: c * GRID_SIZE,
        y,
        kind: 'passive',
      });
    }
  });

  // Bottom terminal strips: rows f..j (y = 150, 165, 180, 195, 210)
  const botRows = ['f', 'g', 'h', 'i', 'j'];
  botRows.forEach((rowLabel, rIdx) => {
    const y = 150 + rIdx * GRID_SIZE;
    for (let c = 1; c <= cols; c++) {
      pins.push({
        id: `${rowLabel}${c}`,
        label: `${c}${rowLabel.toUpperCase()}`,
        x: c * GRID_SIZE,
        y,
        kind: 'passive',
      });
    }
  });

  // Bottom power rails (+ at y=240, - at y=255)
  for (let c = 1; c <= cols; c++) {
    const x = c * GRID_SIZE;
    pins.push({
      id: `bot_pos_${c}`,
      label: `Bottom + (${c})`,
      x,
      y: 240,
      kind: 'power',
    });
    pins.push({
      id: `bot_neg_${c}`,
      label: `Bottom - (${c})`,
      x,
      y: 255,
      kind: 'ground',
    });
  }

  return pins;
}

export const COMPONENT_CATALOG: Record<ComponentType, ComponentDefinition> = {
  'arduino-uno': {
    type: 'arduino-uno',
    name: 'Arduino Uno R3',
    shortName: 'Arduino Uno',
    category: 'microcontrollers',
    description: 'ATmega328P microcontroller board with 14 digital I/O and 6 analog inputs.',
    width: 285,
    height: 195,
    defaultProps: {},
    pins: [
      // Top row (Digital + GND + AREF)
      { id: 'GND_TOP', label: 'GND', x: 60, y: 0, kind: 'ground' },
      { id: 'D13', label: 'D13', x: 75, y: 0, kind: 'digital' },
      { id: 'D12', label: 'D12', x: 90, y: 0, kind: 'digital' },
      { id: 'D11', label: 'D11 (~)', x: 105, y: 0, kind: 'digital' },
      { id: 'D10', label: 'D10 (~)', x: 120, y: 0, kind: 'digital' },
      { id: 'D9', label: 'D9 (~)', x: 135, y: 0, kind: 'digital' },
      { id: 'D8', label: 'D8', x: 150, y: 0, kind: 'digital' },
      { id: 'D7', label: 'D7', x: 165, y: 0, kind: 'digital' },
      { id: 'D6', label: 'D6 (~)', x: 180, y: 0, kind: 'digital' },
      { id: 'D5', label: 'D5 (~)', x: 195, y: 0, kind: 'digital' },
      { id: 'D4', label: 'D4', x: 210, y: 0, kind: 'digital' },
      { id: 'D3', label: 'D3 (~)', x: 225, y: 0, kind: 'digital' },
      { id: 'D2', label: 'D2', x: 240, y: 0, kind: 'digital' },
      { id: 'D1', label: 'TX1', x: 255, y: 0, kind: 'digital' },
      { id: 'D0', label: 'RX0', x: 270, y: 0, kind: 'digital' },

      // Bottom row (Power + Analog)
      { id: '3V3', label: '3.3V', x: 90, y: 195, kind: 'power' },
      { id: '5V', label: '5V', x: 105, y: 195, kind: 'power' },
      { id: 'GND_1', label: 'GND', x: 120, y: 195, kind: 'ground' },
      { id: 'GND_2', label: 'GND', x: 135, y: 195, kind: 'ground' },
      { id: 'VIN', label: 'VIN', x: 150, y: 195, kind: 'power' },

      { id: 'A0', label: 'A0', x: 195, y: 195, kind: 'analog' },
      { id: 'A1', label: 'A1', x: 210, y: 195, kind: 'analog' },
      { id: 'A2', label: 'A2', x: 225, y: 195, kind: 'analog' },
      { id: 'A3', label: 'A3', x: 240, y: 195, kind: 'analog' },
      { id: 'A4', label: 'A4', x: 255, y: 195, kind: 'analog' },
      { id: 'A5', label: 'A5', x: 270, y: 195, kind: 'analog' },
    ],
  },

  led: {
    type: 'led',
    name: 'LED',
    shortName: 'LED',
    category: 'outputs',
    description: 'Light-emitting diode. Requires a current-limiting resistor in series.',
    width: 45,
    height: 60,
    defaultProps: { color: 'red' },
    pins: [
      { id: 'cathode', label: 'Cathode (-)', x: 15, y: 60, kind: 'passive' },
      { id: 'anode', label: 'Anode (+)', x: 30, y: 60, kind: 'passive' },
    ],
  },

  'lcd-16x2': {
    type: 'lcd-16x2',
    name: '16x2 LCD Display',
    shortName: '16x2 LCD',
    category: 'outputs',
    description: 'Alphanumeric 16-column, 2-row backlit display controlled via LiquidCrystal.',
    width: 240,
    height: 105,
    defaultProps: {},
    pins: [
      { id: 'VSS', label: 'GND (VSS)', x: 30, y: 105, kind: 'ground' },
      { id: 'VDD', label: '5V (VDD)', x: 45, y: 105, kind: 'power' },
      { id: 'VO', label: 'Contrast (V0)', x: 60, y: 105, kind: 'passive' },
      { id: 'RS', label: 'RS', x: 75, y: 105, kind: 'digital' },
      { id: 'RW', label: 'RW', x: 90, y: 105, kind: 'passive' },
      { id: 'E', label: 'Enable (E)', x: 105, y: 105, kind: 'digital' },
      { id: 'D4', label: 'DB4', x: 120, y: 105, kind: 'digital' },
      { id: 'D5', label: 'DB5', x: 135, y: 105, kind: 'digital' },
      { id: 'D6', label: 'DB6', x: 150, y: 105, kind: 'digital' },
      { id: 'D7', label: 'DB7', x: 165, y: 105, kind: 'digital' },
      { id: 'A', label: 'LED+ (A)', x: 180, y: 105, kind: 'power' },
      { id: 'K', label: 'LED- (K)', x: 195, y: 105, kind: 'ground' },
    ],
  },

  buzzer: {
    type: 'buzzer',
    name: 'Passive Buzzer',
    shortName: 'Buzzer',
    category: 'outputs',
    description: 'Piezo transducer that generates tones from Arduino tone() or PWM signals.',
    width: 60,
    height: 60,
    defaultProps: {},
    pins: [
      { id: 'neg', label: 'Negative (-)', x: 15, y: 60, kind: 'ground' },
      { id: 'pos', label: 'Signal (+)', x: 45, y: 60, kind: 'passive' },
    ],
  },

  servo: {
    type: 'servo',
    name: 'Micro Servo (SG90)',
    shortName: 'Micro Servo',
    category: 'outputs',
    description: 'Positional rotary actuator (0–180°) controlled via Servo library PWM.',
    width: 90,
    height: 75,
    defaultProps: {},
    pins: [
      { id: 'GND', label: 'GND (Brown)', x: 90, y: 15, kind: 'ground' },
      { id: 'VCC', label: 'VCC (Red)', x: 90, y: 30, kind: 'power' },
      { id: 'SIG', label: 'Signal (Orange)', x: 90, y: 45, kind: 'digital' },
    ],
  },

  pushbutton: {
    type: 'pushbutton',
    name: 'Pushbutton',
    shortName: 'Pushbutton',
    category: 'inputs',
    description: 'Momentary tactile switch. Bridges Terminal 1 and Terminal 2 while pressed.',
    width: 60,
    height: 60,
    defaultProps: { pressed: false },
    pins: [
      { id: '1A', label: 'Terminal 1A', x: 15, y: 15, kind: 'passive' },
      { id: '2A', label: 'Terminal 2A', x: 45, y: 15, kind: 'passive' },
      { id: '1B', label: 'Terminal 1B', x: 15, y: 45, kind: 'passive' },
      { id: '2B', label: 'Terminal 2B', x: 45, y: 45, kind: 'passive' },
    ],
  },

  potentiometer: {
    type: 'potentiometer',
    name: 'Potentiometer',
    shortName: 'Potentiometer',
    category: 'inputs',
    description: 'Rotary 10kΩ variable voltage divider outputting 0V to 5V on the wiper pin.',
    width: 60,
    height: 75,
    defaultProps: { value: 512, resistance: 10000 },
    pins: [
      { id: 'VCC', label: 'Terminal 1 (VCC)', x: 15, y: 75, kind: 'passive' },
      { id: 'SIG', label: 'Wiper (SIG)', x: 30, y: 75, kind: 'analog' },
      { id: 'GND', label: 'Terminal 2 (GND)', x: 45, y: 75, kind: 'passive' },
    ],
  },

  'slide-switch': {
    type: 'slide-switch',
    name: 'Slide Switch',
    shortName: 'Slide Switch',
    category: 'inputs',
    description: 'SPDT latching switch connecting Common pin to Terminal 1 or Terminal 2.',
    width: 60,
    height: 45,
    defaultProps: { switchOn: true },
    pins: [
      { id: 'T1', label: 'Terminal 1', x: 15, y: 45, kind: 'passive' },
      { id: 'COM', label: 'Common', x: 30, y: 45, kind: 'passive' },
      { id: 'T2', label: 'Terminal 2', x: 45, y: 45, kind: 'passive' },
    ],
  },

  photoresistor: {
    type: 'photoresistor',
    name: 'Photoresistor (LDR)',
    shortName: 'Photoresistor',
    category: 'inputs',
    description: 'Light-dependent resistor whose resistance drops as ambient light increases.',
    width: 45,
    height: 45,
    defaultProps: { value: 640 },
    pins: [
      { id: 'T1', label: 'Terminal 1', x: 15, y: 45, kind: 'passive' },
      { id: 'T2', label: 'Terminal 2', x: 30, y: 45, kind: 'passive' },
    ],
  },

  'battery-9v': {
    type: 'battery-9v',
    name: '9V Battery',
    shortName: '9V Battery',
    category: 'basic',
    description: 'DC power source supplying 9V across positive (+) and negative (-) terminals.',
    width: 75,
    height: 120,
    defaultProps: { voltage: 9 },
    pins: [
      { id: 'pos', label: 'Positive (+)', x: 15, y: 0, kind: 'power' },
      { id: 'neg', label: 'Negative (-)', x: 60, y: 0, kind: 'ground' },
    ],
  },

  resistor: {
    type: 'resistor',
    name: 'Resistor',
    shortName: 'Resistor',
    category: 'basic',
    description: 'Passive axial resistor limiting current flow. Editable Ohm rating.',
    width: 60,
    height: 30,
    defaultProps: { resistance: 220 },
    pins: [
      { id: 'T1', label: 'Terminal 1', x: 0, y: 15, kind: 'passive' },
      { id: 'T2', label: 'Terminal 2', x: 60, y: 15, kind: 'passive' },
    ],
  },

  breadboard: {
    type: 'breadboard',
    name: 'Mini Breadboard',
    shortName: 'Breadboard',
    category: 'basic',
    description: 'Solderless prototyping board with horizontal power rails and 5-pin terminal strips.',
    width: 330,
    height: 270,
    defaultProps: {},
    pins: generateBreadboardPins(),
  },
};

export function getRotatedPinPosition(
  comp: { x: number; y: number; rotation: number; type: ComponentType },
  pin: PinDefinition
): { x: number; y: number } {
  const def = COMPONENT_CATALOG[comp.type];
  const cx = def.width / 2;
  const cy = def.height / 2;
  const dx = pin.x - cx;
  const dy = pin.y - cy;
  const rad = (comp.rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));
  const rx = dx * cos - dy * sin + cx;
  const ry = dx * sin + dy * cos + cy;
  return {
    x: comp.x + rx,
    y: comp.y + ry,
  };
}
