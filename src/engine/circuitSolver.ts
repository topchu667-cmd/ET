import {
  CircuitComponent,
  Wire,
  SimulationState,
  LedRuntimeState,
  BuzzerRuntimeState,
  LcdRuntimeState,
} from '../types/circuit';
import { COMPONENT_CATALOG, getRotatedPinPosition } from '../data/componentCatalog';

export interface ArduinoPinOutput {
  mode: 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP';
  digitalValue: number; // 0 or 1
  pwmValue: number | null; // 0..255 if analogWrite active
  toneFreq: number | null; // Hz if tone() active
  servoAngle: number | null; // 0..180 if Servo attached & written
}

export interface ArduinoRuntimeOutputs {
  pins: Record<string, ArduinoPinOutput>; // key: pinName e.g. 'D13', 'D9', 'A0'
  builtinLed: boolean;
  txActive: boolean;
  lcdLines: [string, string];
  lcdActive: boolean;
  lcdPins?: { rs: string; en: string; d4: string; d5: string; d6: string; d7: string };
}

class DisjointSet {
  private parent: Map<string, string> = new Map();

  find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

export function pinKey(compId: string, pinId: string): string {
  return `${compId}:${pinId}`;
}

export function normalizeArduinoPinId(pinNumOrName: string | number): string {
  const s = String(pinNumOrName).trim().toUpperCase();
  if (s === 'LED_BUILTIN') return 'D13';
  if (/^A[0-5]$/.test(s)) return s;
  if (/^D\d+$/.test(s)) return s;
  const num = Number(s);
  if (!Number.isNaN(num)) {
    if (num >= 14 && num <= 19) return `A${num - 14}`;
    if (num >= 0 && num <= 13) return `D${num}`;
  }
  return s;
}

export function solveCircuit(
  components: CircuitComponent[],
  wires: Wire[],
  arduinoOutputsByComp: Record<string, ArduinoRuntimeOutputs>
): SimulationState {
  const ds = new DisjointSet();

  // Register every component pin
  const compMap = new Map<string, CircuitComponent>();
  const worldPins: Array<{ compId: string; pinId: string; x: number; y: number; type: string }> = [];

  for (const comp of components) {
    compMap.set(comp.id, comp);
    const def = COMPONENT_CATALOG[comp.type];
    for (const pin of def.pins) {
      const key = pinKey(comp.id, pin.id);
      ds.find(key);
      const pos = getRotatedPinPosition(comp, pin);
      worldPins.push({ compId: comp.id, pinId: pin.id, x: pos.x, y: pos.y, type: comp.type });
    }
  }

  // 1. Breadboard internal electrical buses
  const breadboards = components.filter((c) => c.type === 'breadboard');
  for (const bb of breadboards) {
    // Horizontal power rails: top_pos_1..20, top_neg_1..20, bot_pos_1..20, bot_neg_1..20
    const rails = ['top_pos', 'top_neg', 'bot_pos', 'bot_neg'];
    for (const rail of rails) {
      const first = pinKey(bb.id, `${rail}_1`);
      for (let c = 2; c <= 20; c++) {
        ds.union(first, pinKey(bb.id, `${rail}_${c}`));
      }
    }
    // Vertical 5-hole terminal strips: a..e and f..j per column
    for (let c = 1; c <= 20; c++) {
      const topFirst = pinKey(bb.id, `a${c}`);
      for (const r of ['b', 'c', 'd', 'e']) {
        ds.union(topFirst, pinKey(bb.id, `${r}${c}`));
      }
      const botFirst = pinKey(bb.id, `f${c}`);
      for (const r of ['g', 'h', 'i', 'j']) {
        ds.union(botFirst, pinKey(bb.id, `${r}${c}`));
      }
    }
  }

  // 2. Physical overlap snapping onto breadboard holes
  const bbHoles = worldPins.filter((p) => p.type === 'breadboard');
  const nonBbPins = worldPins.filter((p) => p.type !== 'breadboard');
  for (const pin of nonBbPins) {
    for (const hole of bbHoles) {
      if (Math.abs(pin.x - hole.x) <= 5 && Math.abs(pin.y - hole.y) <= 5) {
        ds.union(pinKey(pin.compId, pin.pinId), pinKey(hole.compId, hole.pinId));
      }
    }
  }

  // 3. Explicit wires
  for (const wire of wires) {
    if (compMap.has(wire.fromCompId) && compMap.has(wire.toCompId)) {
      ds.union(pinKey(wire.fromCompId, wire.fromPinId), pinKey(wire.toCompId, wire.toPinId));
    }
  }

  // 4. Ideal switch / pushbutton internal shorts
  for (const comp of components) {
    if (comp.type === 'pushbutton') {
      ds.union(pinKey(comp.id, '1A'), pinKey(comp.id, '1B'));
      ds.union(pinKey(comp.id, '2A'), pinKey(comp.id, '2B'));
      if (comp.props.pressed) {
        ds.union(pinKey(comp.id, '1A'), pinKey(comp.id, '2A'));
      }
    } else if (comp.type === 'slide-switch') {
      if (comp.props.switchOn !== false) {
        ds.union(pinKey(comp.id, 'COM'), pinKey(comp.id, 'T1'));
      } else {
        ds.union(pinKey(comp.id, 'COM'), pinKey(comp.id, 'T2'));
      }
    }
  }

  // Collect all ideal nets
  const allNetRoots = new Set<string>();
  for (const wp of worldPins) {
    allNetRoots.add(ds.find(pinKey(wp.compId, wp.pinId)));
  }

  // Fixed voltage sources & weak pull-ups on nets
  // Strength: 'hard' (power rail / driven digital output / battery), 'weak' (INPUT_PULLUP)
  const hardSources = new Map<string, number>();
  const weakSources = new Map<string, number>();

  for (const comp of components) {
    if (comp.type === 'battery-9v') {
      const v = comp.props.voltage ?? 9;
      hardSources.set(ds.find(pinKey(comp.id, 'pos')), v);
      hardSources.set(ds.find(pinKey(comp.id, 'neg')), 0);
    } else if (comp.type === 'arduino-uno') {
      hardSources.set(ds.find(pinKey(comp.id, '5V')), 5);
      hardSources.set(ds.find(pinKey(comp.id, '3V3')), 3.3);
      hardSources.set(ds.find(pinKey(comp.id, 'GND_TOP')), 0);
      hardSources.set(ds.find(pinKey(comp.id, 'GND_1')), 0);
      hardSources.set(ds.find(pinKey(comp.id, 'GND_2')), 0);

      const out = arduinoOutputsByComp[comp.id];
      if (out) {
        for (const [pinId, pinOut] of Object.entries(out.pins)) {
          const net = ds.find(pinKey(comp.id, pinId));
          if (pinOut.mode === 'OUTPUT') {
            if (pinOut.toneFreq && pinOut.toneFreq > 0) {
              hardSources.set(net, 2.5); // Active AC square wave midpoint
            } else if (pinOut.pwmValue !== null) {
              hardSources.set(net, (pinOut.pwmValue / 255) * 5);
            } else {
              hardSources.set(net, pinOut.digitalValue ? 5 : 0);
            }
          } else if (pinOut.mode === 'INPUT_PULLUP') {
            weakSources.set(net, 5);
          }
        }
      }
    }
  }

  // Build resistive conductance edges between ideal nets
  interface ConductanceEdge {
    netA: string;
    netB: string;
    conductance: number; // 1 / Ohms
    resistance: number;
  }
  const edges: ConductanceEdge[] = [];

  for (const comp of components) {
    if (comp.type === 'resistor') {
      const r = Math.max(1, comp.props.resistance ?? 220);
      const netA = ds.find(pinKey(comp.id, 'T1'));
      const netB = ds.find(pinKey(comp.id, 'T2'));
      if (netA !== netB) {
        edges.push({ netA, netB, conductance: 1 / r, resistance: r });
      }
    } else if (comp.type === 'photoresistor') {
      // Dark (0) -> 100k Ohm, Bright (1023) -> 200 Ohm
      const lux = Math.max(0, Math.min(1023, comp.props.value ?? 640));
      const r = Math.round(100000 - (lux / 1023) * 99800);
      const netA = ds.find(pinKey(comp.id, 'T1'));
      const netB = ds.find(pinKey(comp.id, 'T2'));
      if (netA !== netB) {
        edges.push({ netA, netB, conductance: 1 / r, resistance: r });
      }
    } else if (comp.type === 'potentiometer') {
      const totalR = comp.props.resistance ?? 10000;
      const alpha = Math.max(0.005, Math.min(0.995, (comp.props.value ?? 512) / 1023));
      const r1 = totalR * (1 - alpha); // VCC to SIG
      const r2 = totalR * alpha; // SIG to GND
      const netVcc = ds.find(pinKey(comp.id, 'VCC'));
      const netSig = ds.find(pinKey(comp.id, 'SIG'));
      const netGnd = ds.find(pinKey(comp.id, 'GND'));
      if (netVcc !== netSig) {
        edges.push({ netA: netVcc, netB: netSig, conductance: 1 / r1, resistance: r1 });
      }
      if (netSig !== netGnd) {
        edges.push({ netA: netSig, netB: netGnd, conductance: 1 / r2, resistance: r2 });
      }
    } else if (comp.type === 'led') {
      // Model forward-biased diode load (~1800 Ohm equivalent) so 220-1k resistors keep V_led > 1.45V
      const netAnode = ds.find(pinKey(comp.id, 'anode'));
      const netCathode = ds.find(pinKey(comp.id, 'cathode'));
      if (netAnode !== netCathode) {
        edges.push({ netA: netAnode, netB: netCathode, conductance: 1 / 1800, resistance: 1800 });
      }
    } else if (comp.type === 'buzzer') {
      const netPos = ds.find(pinKey(comp.id, 'pos'));
      const netNeg = ds.find(pinKey(comp.id, 'neg'));
      if (netPos !== netNeg) {
        edges.push({ netA: netPos, netB: netNeg, conductance: 1 / 1500, resistance: 1500 });
      }
    }
  }

  // Adjacency list for nodal relaxation
  const adj = new Map<string, Array<{ neighbor: string; g: number }>>();
  for (const root of allNetRoots) adj.set(root, []);
  for (const e of edges) {
    adj.get(e.netA)?.push({ neighbor: e.netB, g: e.conductance });
    adj.get(e.netB)?.push({ neighbor: e.netA, g: e.conductance });
  }

  // Gauss-Seidel nodal voltage solver
  const netVoltages = new Map<string, number>();
  for (const root of allNetRoots) {
    if (hardSources.has(root)) {
      netVoltages.set(root, hardSources.get(root)!);
    } else if (weakSources.has(root)) {
      netVoltages.set(root, weakSources.get(root)!);
    } else {
      netVoltages.set(root, 0);
    }
  }

  // Track which nets are actually reachable from any hard source (connected vs floating)
  const reachableFromSource = new Set<string>();
  const bfsQueue: string[] = [];
  for (const root of hardSources.keys()) {
    reachableFromSource.add(root);
    bfsQueue.push(root);
  }
  for (const root of weakSources.keys()) {
    if (!reachableFromSource.has(root)) {
      reachableFromSource.add(root);
      bfsQueue.push(root);
    }
  }
  while (bfsQueue.length > 0) {
    const curr = bfsQueue.shift()!;
    for (const item of adj.get(curr) || []) {
      if (!reachableFromSource.has(item.neighbor)) {
        reachableFromSource.add(item.neighbor);
        bfsQueue.push(item.neighbor);
      }
    }
  }

  for (let iter = 0; iter < 32; iter++) {
    for (const root of allNetRoots) {
      if (hardSources.has(root)) {
        netVoltages.set(root, hardSources.get(root)!);
        continue;
      }
      const neighbors = adj.get(root) || [];
      let sumGV = 0;
      let sumG = 0;
      if (weakSources.has(root)) {
        const pullG = 1 / 20000; // 20k internal pull-up
        sumG += pullG;
        sumGV += pullG * weakSources.get(root)!;
      }
      for (const n of neighbors) {
        if (!reachableFromSource.has(n.neighbor)) continue;
        sumG += n.g;
        sumGV += n.g * (netVoltages.get(n.neighbor) ?? 0);
      }
      if (sumG > 0) {
        netVoltages.set(root, sumGV / sumG);
      }
    }
  }

  // Export pin voltages
  const pinVoltages: Record<string, number> = {};
  for (const wp of worldPins) {
    const root = ds.find(pinKey(wp.compId, wp.pinId));
    if (reachableFromSource.has(root)) {
      pinVoltages[pinKey(wp.compId, wp.pinId)] = netVoltages.get(root) ?? 0;
    }
  }

  // Helper: check if a net has a direct 0-Ohm (no resistor) path to a >2V source and/or 0V GND
  const hasHighHardSource = (net: string): boolean => {
    const v = hardSources.get(net);
    return v !== undefined && v >= 2.2;
  };
  const hasGroundHardSource = (net: string): boolean => {
    const v = hardSources.get(net);
    return v !== undefined && v <= 0.4;
  };

  // Evaluate LEDs
  const leds: Record<string, LedRuntimeState> = {};
  for (const comp of components) {
    if (comp.type !== 'led') continue;
    const netAnode = ds.find(pinKey(comp.id, 'anode'));
    const netCathode = ds.find(pinKey(comp.id, 'cathode'));
    const vAnode = reachableFromSource.has(netAnode) ? netVoltages.get(netAnode) ?? 0 : NaN;
    const vCathode = reachableFromSource.has(netCathode) ? netVoltages.get(netCathode) ?? 0 : NaN;

    // Also check open-circuit voltage drop if LED wasn't shorted directly
    let powered = false;
    let brightness = 0;
    let noResistorWarning = false;

    if (!Number.isNaN(vAnode) && !Number.isNaN(vCathode)) {
      const diff = vAnode - vCathode;
      if (diff > 1.45) {
        powered = true;
        // Direct hard source on anode AND hard ground on cathode = no current limiting resistor!
        if (hasHighHardSource(netAnode) && hasGroundHardSource(netCathode)) {
          noResistorWarning = true;
          brightness = 1;
        } else {
          // Estimate series resistance from voltage drop vs source
          brightness = Math.max(0.25, Math.min(1, (diff - 1.4) / 2.2));
        }
      }
    }

    leds[comp.id] = { powered, brightness, noResistorWarning };
  }

  // Evaluate Servos
  const servos: Record<string, number> = {};
  for (const comp of components) {
    if (comp.type !== 'servo') continue;
    const netVcc = ds.find(pinKey(comp.id, 'VCC'));
    const netGnd = ds.find(pinKey(comp.id, 'GND'));
    const netSig = ds.find(pinKey(comp.id, 'SIG'));
    const vVcc = reachableFromSource.has(netVcc) ? netVoltages.get(netVcc) ?? 0 : 0;
    const vGnd = reachableFromSource.has(netGnd) ? netVoltages.get(netGnd) ?? 99 : 99;

    let angle = 90;
    if (vVcc >= 3.0 && vGnd <= 0.5) {
      // Find connected Arduino pin driving SIG
      for (const arduino of components.filter((c) => c.type === 'arduino-uno')) {
        const out = arduinoOutputsByComp[arduino.id];
        if (!out) continue;
        for (const [pinId, pinOut] of Object.entries(out.pins)) {
          if (ds.find(pinKey(arduino.id, pinId)) === netSig) {
            if (pinOut.servoAngle !== null) {
              angle = pinOut.servoAngle;
            } else if (pinOut.pwmValue !== null) {
              angle = Math.round((pinOut.pwmValue / 255) * 180);
            }
          }
        }
      }
    }
    servos[comp.id] = Math.max(0, Math.min(180, angle));
  }

  // Evaluate Buzzers
  const buzzers: Record<string, BuzzerRuntimeState> = {};
  for (const comp of components) {
    if (comp.type !== 'buzzer') continue;
    const netPos = ds.find(pinKey(comp.id, 'pos'));
    const netNeg = ds.find(pinKey(comp.id, 'neg'));
    const vPos = reachableFromSource.has(netPos) ? netVoltages.get(netPos) ?? 0 : NaN;
    const vNeg = reachableFromSource.has(netNeg) ? netVoltages.get(netNeg) ?? 0 : NaN;

    let active = false;
    let frequency = 0;

    if (!Number.isNaN(vPos) && !Number.isNaN(vNeg)) {
      // Check if driven by an Arduino tone() pin
      for (const arduino of components.filter((c) => c.type === 'arduino-uno')) {
        const out = arduinoOutputsByComp[arduino.id];
        if (!out) continue;
        for (const [pinId, pinOut] of Object.entries(out.pins)) {
          const arduinoPinNet = ds.find(pinKey(arduino.id, pinId));
          if ((arduinoPinNet === netPos || arduinoPinNet === netNeg) && pinOut.toneFreq) {
            // Confirm the other leg goes to ground/low potential
            const otherV = arduinoPinNet === netPos ? vNeg : vPos;
            if (otherV <= 0.6) {
              active = true;
              frequency = pinOut.toneFreq;
            }
          }
        }
      }

      // Also support direct DC/PWM buzzer activation if not already tone-driven
      if (!active && Math.abs(vPos - vNeg) >= 2.0) {
        // Check if it's a digital HIGH or battery
        active = true;
        frequency = 440;
      }
    }

    buzzers[comp.id] = { active, frequency };
  }

  // Evaluate 16x2 LCDs
  const lcds: Record<string, LcdRuntimeState> = {};
  for (const comp of components) {
    if (comp.type !== 'lcd-16x2') continue;
    const netVdd = ds.find(pinKey(comp.id, 'VDD'));
    const netVss = ds.find(pinKey(comp.id, 'VSS'));
    const netA = ds.find(pinKey(comp.id, 'A'));
    const netK = ds.find(pinKey(comp.id, 'K'));

    const vVdd = reachableFromSource.has(netVdd) ? netVoltages.get(netVdd) ?? 0 : 0;
    const vVss = reachableFromSource.has(netVss) ? netVoltages.get(netVss) ?? 99 : 99;
    const vA = reachableFromSource.has(netA) ? netVoltages.get(netA) ?? 0 : 0;
    const vK = reachableFromSource.has(netK) ? netVoltages.get(netK) ?? 99 : 99;

    const powered = vVdd >= 3.2 && vVss <= 0.5;
    const backlight = powered || (vA >= 3.0 && vK <= 0.5);
    let lines: [string, string] = ['                ', '                '];

    if (powered) {
      for (const arduino of components.filter((c) => c.type === 'arduino-uno')) {
        const out = arduinoOutputsByComp[arduino.id];
        if (out && out.lcdActive) {
          lines = out.lcdLines;
        }
      }
    }

    lcds[comp.id] = { powered, backlight, lines };
  }

  // Evaluate active wires (energized > 1.2V)
  const activeWires: Record<string, boolean> = {};
  for (const wire of wires) {
    const net = ds.find(pinKey(wire.fromCompId, wire.fromPinId));
    const v = reachableFromSource.has(net) ? netVoltages.get(net) ?? 0 : 0;
    activeWires[wire.id] = v >= 1.2;
  }

  // Arduino onboard indicators + live analogRead voltages
  const arduinoBuiltinLed: Record<string, boolean> = {};
  const arduinoTxActive: Record<string, boolean> = {};
  const arduinoAnalogReads: Record<string, number> = {};

  for (const comp of components) {
    if (comp.type !== 'arduino-uno') continue;
    const out = arduinoOutputsByComp[comp.id];
    arduinoBuiltinLed[comp.id] = out ? out.builtinLed : false;
    arduinoTxActive[comp.id] = out ? out.txActive : false;

    for (const pin of COMPONENT_CATALOG['arduino-uno'].pins) {
      const k = pinKey(comp.id, pin.id);
      const v = pinVoltages[k] ?? 0;
      arduinoAnalogReads[k] = Math.round(Math.max(0, Math.min(5, v)) / 5 * 1023);
    }
  }

  return {
    running: true,
    pinVoltages,
    activeWires,
    leds,
    servos,
    buzzers,
    lcds,
    arduinoBuiltinLed,
    arduinoTxActive,
    arduinoAnalogReads,
  };
}
