import React from 'react';
import {
  CircuitComponent,
  LedColor,
  LedRuntimeState,
  BuzzerRuntimeState,
  LcdRuntimeState,
  GRID_SIZE,
} from '../../types/circuit';

const LED_PALETTE: Record<LedColor, { fill: string; glow: string; core: string }> = {
  red: { fill: '#EF4444', glow: '#F87171', core: '#FECACA' },
  green: { fill: '#10B981', glow: '#34D399', core: '#D1FAE5' },
  blue: { fill: '#3B82F6', glow: '#60A5FA', core: '#DBEAFE' },
  amber: { fill: '#F59E0B', glow: '#FBBF24', core: '#FEF3C7' },
  cyan: { fill: '#06B6D4', glow: '#22D3EE', core: '#CFFAFE' },
};

const RESISTOR_DIGIT_COLORS = [
  '#111827', // 0 Black
  '#78350F', // 1 Brown
  '#DC2626', // 2 Red
  '#EA580C', // 3 Orange
  '#EAB308', // 4 Yellow
  '#16A34A', // 5 Green
  '#2563EB', // 6 Blue
  '#9333EA', // 7 Violet
  '#64748B', // 8 Grey
  '#F8FAFC', // 9 White
];

function getResistorBands(ohms: number): [string, string, string, string] {
  const safe = Math.max(1, Math.round(ohms));
  const str = String(safe);
  if (safe < 10) {
    return [
      RESISTOR_DIGIT_COLORS[safe],
      RESISTOR_DIGIT_COLORS[0],
      '#94A3B8',
      '#D97706',
    ];
  }
  const d1 = Number(str[0]);
  const d2 = Number(str[1]);
  const mult = Math.max(0, Math.min(9, str.length - 2));
  return [
    RESISTOR_DIGIT_COLORS[d1] || '#78350F',
    RESISTOR_DIGIT_COLORS[d2] || '#111827',
    RESISTOR_DIGIT_COLORS[mult] || '#78350F',
    '#D97706', // Gold 5%
  ];
}

export function formatOhms(ohms: number): string {
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(1).replace(/\.0$/, '')}MΩ`;
  if (ohms >= 1000) return `${(ohms / 1000).toFixed(1).replace(/\.0$/, '')}kΩ`;
  return `${ohms}Ω`;
}

interface ComponentSvgProps {
  component: CircuitComponent;
  isRunning: boolean;
  ledState?: LedRuntimeState;
  servoAngle?: number;
  buzzerState?: BuzzerRuntimeState;
  lcdState?: LcdRuntimeState;
  builtinLed?: boolean;
  txActive?: boolean;
  hoveredBreadboardPin?: string | null;
  onPressPushbutton?: (id: string, pressed: boolean) => void;
  onToggleSlideSwitch?: (id: string) => void;
  onChangePotentiometer?: (id: string, value: number) => void;
}

function getBreadboardGroup(pinId: string): string {
  if (pinId.startsWith('top_pos_')) return 'top_pos';
  if (pinId.startsWith('top_neg_')) return 'top_neg';
  if (pinId.startsWith('bot_pos_')) return 'bot_pos';
  if (pinId.startsWith('bot_neg_')) return 'bot_neg';
  const m = pinId.match(/^([a-j])(\d+)$/);
  if (m) {
    const row = m[1];
    const col = m[2];
    const half = ['a', 'b', 'c', 'd', 'e'].includes(row) ? 'top' : 'bot';
    return `${half}_col_${col}`;
  }
  return pinId;
}

export const ComponentSvg: React.FC<ComponentSvgProps> = ({
  component,
  isRunning,
  ledState,
  servoAngle = 90,
  buzzerState,
  lcdState,
  builtinLed = false,
  txActive = false,
  hoveredBreadboardPin,
  onPressPushbutton,
  onToggleSlideSwitch,
  onChangePotentiometer,
}) => {
  const { type, props, id } = component;

  if (type === 'arduino-uno') {
    const topPins = ['GND', '13', '12', '~11', '~10', '~9', '8', '7', '~6', '~5', '4', '~3', '2', 'TX1', 'RX0'];
    const botPower = ['3V3', '5V', 'GND', 'GND', 'VIN'];
    const botAnalog = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

    return (
      <g>
        {/* Main PCB */}
        <rect
          x={18}
          y={4}
          width={265}
          height={187}
          rx={8}
          fill="#0B3B49"
          stroke="#06B6D4"
          strokeOpacity={0.45}
          strokeWidth={1.5}
        />
        {/* Mounting holes */}
        {[
          [28, 16],
          [270, 16],
          [28, 178],
          [270, 178],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={4} fill="#0F172A" stroke="#64748B" strokeWidth={1} />
        ))}

        {/* USB-B Port */}
        <rect x={0} y={32} width={34} height={44} rx={3} fill="#94A3B8" stroke="#475569" strokeWidth={1.2} />
        <rect x={4} y={38} width={22} height={32} rx={1.5} fill="#CBD5E1" opacity={0.45} />

        {/* DC Barrel Jack */}
        <rect x={2} y={128} width={36} height={34} rx={3} fill="#1E293B" stroke="#475569" strokeWidth={1.2} />
        <circle cx={18} cy={145} r={7} fill="#0F172A" />

        {/* Reset Button */}
        <rect x={44} y={14} width={16} height={16} rx={3} fill="#334155" stroke="#64748B" strokeWidth={1} />
        <circle cx={52} cy={22} r={4} fill="#EF4444" />

        {/* 16MHz Crystal */}
        <rect x={76} y={76} width={24} height={10} rx={5} fill="#CBD5E1" stroke="#64748B" strokeWidth={0.8} />

        {/* ATmega328P IC */}
        <rect x={125} y={102} width={120} height={34} rx={3} fill="#111827" stroke="#334155" strokeWidth={1.2} />
        <circle cx={132} cy={119} r={3} fill="#334155" />
        <text x={185} y={123} textAnchor="middle" fill="#64748B" fontSize={8.5} fontFamily="IBM Plex Mono">
          ATMEGA328P
        </text>
        {Array.from({ length: 14 }).map((_, i) => (
          <React.Fragment key={i}>
            <rect x={130 + i * 8} y={98} width={4} height={4} fill="#CBD5E1" />
            <rect x={130 + i * 8} y={136} width={4} height={4} fill="#CBD5E1" />
          </React.Fragment>
        ))}

        {/* Board Branding */}
        <text x={148} y={58} fill="#E2E8F0" fontSize={14} fontWeight={700} fontFamily="Plus Jakarta Sans">
          ARDUINO
        </text>
        <text x={148} y={72} fill="#06B6D4" fontSize={10} fontWeight={600} fontFamily="IBM Plex Mono">
          UNO R3
        </text>

        {/* Status LEDs: ON, L, TX */}
        <g transform="translate(232, 46)">
          <text x={10} y={4} fill="#94A3B8" fontSize={7} fontFamily="IBM Plex Mono">
            ON
          </text>
          <rect
            x={0}
            y={-2}
            width={7}
            height={5}
            rx={1}
            fill={isRunning ? '#10B981' : '#1E293B'}
          />
          {isRunning && <circle cx={3.5} cy={0.5} r={6} fill="#10B981" opacity={0.35} />}

          <text x={10} y={18} fill="#94A3B8" fontSize={7} fontFamily="IBM Plex Mono">
            L
          </text>
          <rect
            x={0}
            y={12}
            width={7}
            height={5}
            rx={1}
            fill={isRunning && builtinLed ? '#F59E0B' : '#1E293B'}
          />
          {isRunning && builtinLed && <circle cx={3.5} cy={14.5} r={7} fill="#F59E0B" opacity={0.45} />}

          <text x={10} y={32} fill="#94A3B8" fontSize={7} fontFamily="IBM Plex Mono">
            TX
          </text>
          <rect
            x={0}
            y={26}
            width={7}
            height={5}
            rx={1}
            fill={isRunning && txActive ? '#06B6D4' : '#1E293B'}
          />
          {isRunning && txActive && <circle cx={3.5} cy={28.5} r={6} fill="#06B6D4" opacity={0.45} />}
        </g>

        {/* Top Header Strip */}
        <rect x={53} y={0} width={224} height={14} rx={2} fill="#0F172A" stroke="#334155" strokeWidth={1} />
        {topPins.map((lbl, idx) => {
          const px = 60 + idx * 15;
          return (
            <g key={lbl + idx}>
              <rect x={px - 3.5} y={3} width={7} height={7} rx={1} fill="#1E293B" stroke="#64748B" strokeWidth={0.8} />
              <text
                x={px}
                y={24}
                textAnchor="middle"
                fill={lbl === 'GND' ? '#94A3B8' : '#CBD5E1'}
                fontSize={6.5}
                fontFamily="IBM Plex Mono"
              >
                {lbl}
              </text>
            </g>
          );
        })}

        {/* Bottom Power & Analog Header Strips */}
        <rect x={83} y={181} width={74} height={14} rx={2} fill="#0F172A" stroke="#334155" strokeWidth={1} />
        {botPower.map((lbl, idx) => {
          const px = 90 + idx * 15;
          return (
            <g key={lbl + idx}>
              <rect x={px - 3.5} y={185} width={7} height={7} rx={1} fill="#1E293B" stroke="#64748B" strokeWidth={0.8} />
              <text
                x={px}
                y={176}
                textAnchor="middle"
                fill={lbl === '5V' || lbl === '3V3' ? '#F87171' : '#94A3B8'}
                fontSize={6.5}
                fontFamily="IBM Plex Mono"
              >
                {lbl}
              </text>
            </g>
          );
        })}

        <rect x={188} y={181} width={89} height={14} rx={2} fill="#0F172A" stroke="#334155" strokeWidth={1} />
        {botAnalog.map((lbl, idx) => {
          const px = 195 + idx * 15;
          return (
            <g key={lbl}>
              <rect x={px - 3.5} y={185} width={7} height={7} rx={1} fill="#1E293B" stroke="#64748B" strokeWidth={0.8} />
              <text x={px} y={176} textAnchor="middle" fill="#38BDF8" fontSize={6.5} fontFamily="IBM Plex Mono">
                {lbl}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  if (type === 'led') {
    const colorKey: LedColor = props.color || 'red';
    const pal = LED_PALETTE[colorKey];
    const powered = Boolean(isRunning && ledState?.powered);
    const brightness = powered ? ledState?.brightness ?? 0.8 : 0;
    const warn = Boolean(isRunning && ledState?.noResistorWarning);
    const gradId = `led-glow-${id}`;

    return (
      <g>
        <defs>
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.core} stopOpacity={0.95} />
            <stop offset="35%" stopColor={pal.glow} stopOpacity={0.65 * brightness} />
            <stop offset="100%" stopColor={pal.fill} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Leads */}
        <path d="M 15 36 L 15 60" stroke="#94A3B8" strokeWidth={2.5} strokeLinecap="round" />
        <path d="M 30 36 L 30 60" stroke="#CBD5E1" strokeWidth={2.5} strokeLinecap="round" />
        {/* Polarity indicators */}
        <text x={11} y={54} fill="#64748B" fontSize={8} fontFamily="IBM Plex Mono">-</text>
        <text x={33} y={54} fill="#94A3B8" fontSize={8} fontFamily="IBM Plex Mono">+</text>

        {/* Outer Glow Bloom */}
        {powered && (
          <circle cx={22.5} cy={22} r={34} fill={`url(#${gradId})`} pointerEvents="none" />
        )}

        {/* LED Base Rim */}
        <rect x={9} y={32} width={27} height={6} rx={2} fill={pal.fill} opacity={0.85} />
        {/* LED Dome */}
        <path
          d="M 11 32 L 11 19 A 11.5 11.5 0 0 1 34 19 L 34 32 Z"
          fill={powered ? pal.glow : pal.fill}
          fillOpacity={powered ? 0.95 : 0.42}
          stroke={pal.glow}
          strokeWidth={1.2}
        />
        {/* Inner filament / core */}
        <path d="M 17 32 L 17 20 L 21 20 L 21 32" fill="#475569" opacity={0.5} />
        <path d="M 25 32 L 25 22 L 29 22 L 29 32" fill="#475569" opacity={0.5} />
        {powered && (
          <circle cx={22.5} cy={20} r={6} fill={pal.core} opacity={0.85 * brightness} />
        )}
        {/* Specular highlight */}
        <path d="M 15 17 A 7 7 0 0 1 21 11" fill="none" stroke="#FFFFFF" strokeWidth={1.5} strokeLinecap="round" opacity={0.45} />

        {/* Missing Resistor Overcurrent Warning */}
        {warn && (
          <g transform="translate(30, -4)">
            <title>Warning: LED connected without a current-limiting resistor</title>
            <polygon points="8,0 16,14 0,14" fill="#F59E0B" stroke="#0F172A" strokeWidth={1} />
            <text x={8} y={12} textAnchor="middle" fill="#0F172A" fontSize={9.5} fontWeight={700}>
              !
            </text>
          </g>
        )}
      </g>
    );
  }

  if (type === 'resistor') {
    const ohms = props.resistance ?? 220;
    const [b1, b2, b3, b4] = getResistorBands(ohms);
    return (
      <g>
        {/* Leads */}
        <line x1={0} y1={15} x2={12} y2={15} stroke="#94A3B8" strokeWidth={2.5} />
        <line x1={48} y1={15} x2={60} y2={15} stroke="#94A3B8" strokeWidth={2.5} />
        {/* Ceramic Body */}
        <rect x={11} y={7} width={38} height={16} rx={6} fill="#E7D8C3" stroke="#94A3B8" strokeWidth={1} />
        {/* Color Bands */}
        <rect x={17} y={7.5} width={3.5} height={15} fill={b1} />
        <rect x={24} y={7.5} width={3.5} height={15} fill={b2} />
        <rect x={31} y={7.5} width={3.5} height={15} fill={b3} />
        <rect x={40} y={7.5} width={3} height={15} fill={b4} />
        {/* Value tag */}
        <text x={30} y={4} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">
          {formatOhms(ohms)}
        </text>
      </g>
    );
  }

  if (type === 'breadboard') {
    const hoveredGroup = hoveredBreadboardPin ? getBreadboardGroup(hoveredBreadboardPin) : null;
    const cols = 20;

    return (
      <g>
        {/* Main Board Body */}
        <rect
          x={0}
          y={0}
          width={330}
          height={270}
          rx={8}
          fill="#1E293B"
          stroke="#334155"
          strokeWidth={1.5}
        />
        {/* Power Rail Stripes */}
        <line x1={12} y1={8} x2={306} y2={8} stroke="#EF4444" strokeWidth={1.5} opacity={0.7} />
        <line x1={12} y1={38} x2={306} y2={38} stroke="#06B6D4" strokeWidth={1.5} opacity={0.7} />
        <line x1={12} y1={232} x2={306} y2={232} stroke="#EF4444" strokeWidth={1.5} opacity={0.7} />
        <line x1={12} y1={262} x2={306} y2={262} stroke="#06B6D4" strokeWidth={1.5} opacity={0.7} />

        {/* + / - Labels */}
        <text x={314} y={18} fill="#EF4444" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">+</text>
        <text x={314} y={33} fill="#06B6D4" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">-</text>
        <text x={314} y={243} fill="#EF4444" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">+</text>
        <text x={314} y={258} fill="#06B6D4" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">-</text>

        {/* Center IC Ravine */}
        <rect x={8} y={129} width={314} height={12} rx={2} fill="#0F172A" />

        {/* Column numbers */}
        {Array.from({ length: cols }).map((_, idx) => {
          const c = idx + 1;
          const x = c * GRID_SIZE;
          return (
            <text
              key={c}
              x={x}
              y={51}
              textAnchor="middle"
              fill="#64748B"
              fontSize={6.5}
              fontFamily="IBM Plex Mono"
            >
              {c}
            </text>
          );
        })}

        {/* Row labels */}
        {['a', 'b', 'c', 'd', 'e'].map((r, i) => (
          <text key={r} x={5} y={62.5 + i * GRID_SIZE} fill="#64748B" fontSize={6.5} fontFamily="IBM Plex Mono">
            {r}
          </text>
        ))}
        {['f', 'g', 'h', 'i', 'j'].map((r, i) => (
          <text key={r} x={5} y={152.5 + i * GRID_SIZE} fill="#64748B" fontSize={6.5} fontFamily="IBM Plex Mono">
            {r}
          </text>
        ))}

        {/* Render all holes with bus highlight */}
        {Array.from({ length: cols }).map((_, idx) => {
          const c = idx + 1;
          const x = c * GRID_SIZE;
          const rows: Array<{ id: string; y: number }> = [
            { id: `top_pos_${c}`, y: 15 },
            { id: `top_neg_${c}`, y: 30 },
            { id: `a${c}`, y: 60 },
            { id: `b${c}`, y: 75 },
            { id: `c${c}`, y: 90 },
            { id: `d${c}`, y: 105 },
            { id: `e${c}`, y: 120 },
            { id: `f${c}`, y: 150 },
            { id: `g${c}`, y: 165 },
            { id: `h${c}`, y: 180 },
            { id: `i${c}`, y: 195 },
            { id: `j${c}`, y: 210 },
            { id: `bot_pos_${c}`, y: 240 },
            { id: `bot_neg_${c}`, y: 255 },
          ];
          return rows.map((hole) => {
            const isHighlighted =
              hoveredGroup !== null && getBreadboardGroup(hole.id) === hoveredGroup;
            return (
              <rect
                key={hole.id}
                x={x - 3.5}
                y={hole.y - 3.5}
                width={7}
                height={7}
                rx={1.5}
                fill={isHighlighted ? '#06B6D4' : '#0F172A'}
                fillOpacity={isHighlighted ? 0.35 : 1}
                stroke={isHighlighted ? '#22D3EE' : '#475569'}
                strokeWidth={isHighlighted ? 1.2 : 0.7}
              />
            );
          });
        })}
      </g>
    );
  }

  if (type === 'pushbutton') {
    const pressed = Boolean(props.pressed);
    return (
      <g>
        {/* 4 corner pins */}
        {[
          [15, 15],
          [45, 15],
          [15, 45],
          [45, 45],
        ].map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r={3.5} fill="#CBD5E1" stroke="#475569" strokeWidth={1} />
        ))}
        {/* Tactile body */}
        <rect x={12} y={10} width={36} height={40} rx={4} fill="#334155" stroke="#64748B" strokeWidth={1.2} />
        {/* Corner screws */}
        {[
          [17, 15],
          [43, 15],
          [17, 45],
          [43, 45],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={2} fill="#0F172A" />
        ))}
        {/* Interactive Actuator Cap */}
        <g
          className="cursor-pointer"
          onPointerDown={(e) => {
            e.stopPropagation();
            onPressPushbutton?.(id, true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onPressPushbutton?.(id, false);
          }}
          onPointerLeave={() => {
            if (pressed) onPressPushbutton?.(id, false);
          }}
        >
          <circle
            cx={30}
            cy={30}
            r={pressed ? 11 : 12.5}
            fill={pressed ? '#06B6D4' : '#1E293B'}
            stroke={pressed ? '#22D3EE' : '#94A3B8'}
            strokeWidth={1.5}
          />
          <circle
            cx={30}
            cy={30}
            r={pressed ? 6.5 : 8}
            fill={pressed ? '#CFFAFE' : '#475569'}
            opacity={pressed ? 0.9 : 0.5}
          />
        </g>
      </g>
    );
  }

  if (type === 'potentiometer') {
    const val = props.value ?? 512;
    const angleDeg = -135 + (val / 1023) * 270;

    const handleDialDrag = (e: React.PointerEvent<SVGGElement>) => {
      e.stopPropagation();
      if (!onChangePotentiometer) return;
      const svgEl = e.currentTarget;
      const rect = svgEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const updateFromClient = (clientX: number, clientY: number) => {
        const dx = clientX - cx;
        const dy = clientY - cy;
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        if (deg > 180) deg -= 360;
        const clamped = Math.max(-135, Math.min(135, deg));
        const nextVal = Math.round(((clamped + 135) / 270) * 1023);
        onChangePotentiometer(id, nextVal);
      };

      updateFromClient(e.clientX, e.clientY);
      const onMove = (ev: PointerEvent) => updateFromClient(ev.clientX, ev.clientY);
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    return (
      <g>
        {/* 3 legs */}
        <line x1={15} y1={52} x2={15} y2={75} stroke="#94A3B8" strokeWidth={2.5} />
        <line x1={30} y1={52} x2={30} y2={75} stroke="#10B981" strokeWidth={2.5} />
        <line x1={45} y1={52} x2={45} y2={75} stroke="#94A3B8" strokeWidth={2.5} />
        <text x={15} y={66} textAnchor="middle" fill="#64748B" fontSize={6} fontFamily="IBM Plex Mono">1</text>
        <text x={30} y={66} textAnchor="middle" fill="#10B981" fontSize={6} fontFamily="IBM Plex Mono">S</text>
        <text x={45} y={66} textAnchor="middle" fill="#64748B" fontSize={6} fontFamily="IBM Plex Mono">2</text>

        {/* Base housing */}
        <rect x={7} y={5} width={46} height={48} rx={6} fill="#1E293B" stroke="#475569" strokeWidth={1.3} />
        {/* Rotary Dial */}
        <g onPointerDown={handleDialDrag} className="cursor-grab active:cursor-grabbing">
          <circle cx={30} cy={29} r={18} fill="#334155" stroke="#64748B" strokeWidth={1.5} />
          <g transform={`rotate(${angleDeg} 30 29)`}>
            <circle cx={30} cy={29} r={12} fill="#0F172A" stroke="#06B6D4" strokeWidth={1.2} />
            <line x1={30} y1={29} x2={30} y2={16} stroke="#06B6D4" strokeWidth={2.5} strokeLinecap="round" />
          </g>
        </g>
        {/* Live value tag */}
        <text x={30} y={2} textAnchor="middle" fill="#38BDF8" fontSize={7.5} fontFamily="IBM Plex Mono">
          {val}
        </text>
      </g>
    );
  }

  if (type === 'slide-switch') {
    const isOn = props.switchOn !== false;
    return (
      <g>
        {/* 3 legs */}
        <line x1={15} y1={30} x2={15} y2={45} stroke="#94A3B8" strokeWidth={2.5} />
        <line x1={30} y1={30} x2={30} y2={45} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={45} y1={30} x2={45} y2={45} stroke="#94A3B8" strokeWidth={2.5} />
        {/* Body */}
        <rect x={8} y={8} width={44} height={22} rx={3} fill="#334155" stroke="#64748B" strokeWidth={1.2} />
        {/* Track */}
        <rect x={14} y={14} width={32} height={10} rx={2} fill="#0F172A" />
        {/* Clickable slider */}
        <g
          className="cursor-pointer"
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleSlideSwitch?.(id);
          }}
        >
          <rect
            x={isOn ? 15 : 31}
            y={12}
            width={14}
            height={14}
            rx={2}
            fill={isOn ? '#10B981' : '#F59E0B'}
            stroke="#F8FAFC"
            strokeWidth={0.8}
          />
        </g>
      </g>
    );
  }

  if (type === 'photoresistor') {
    const lux = props.value ?? 640;
    const glow = Math.max(0.15, lux / 1023);
    return (
      <g>
        <line x1={15} y1={28} x2={15} y2={45} stroke="#94A3B8" strokeWidth={2} />
        <line x1={30} y1={28} x2={30} y2={45} stroke="#94A3B8" strokeWidth={2} />
        <ellipse cx={22.5} cy={17} rx={17} ry={12} fill="#78350F" stroke="#F59E0B" strokeWidth={1.2} />
        <ellipse cx={22.5} cy={17} rx={13} ry={8.5} fill="#F59E0B" fillOpacity={0.25 + glow * 0.55} />
        {/* Cadmium-sulfide serpentine track */}
        <path
          d="M 12 15 Q 15 11 18 15 T 24 15 T 30 15 T 33 19 Q 29 23 25 19 T 19 19 T 12 19"
          fill="none"
          stroke="#FEF3C7"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (type === 'buzzer') {
    const active = Boolean(isRunning && buzzerState?.active);
    const freq = buzzerState?.frequency ?? 0;
    return (
      <g>
        <line x1={15} y1={48} x2={15} y2={60} stroke="#94A3B8" strokeWidth={2.5} />
        <line x1={45} y1={48} x2={45} y2={60} stroke="#CBD5E1" strokeWidth={2.5} />
        {/* Sound wave rings */}
        {active && (
          <g style={{ transformOrigin: '30px 26px' }}>
            <circle
              cx={30}
              cy={26}
              r={22}
              fill="none"
              stroke="#06B6D4"
              strokeWidth={2}
              className="animate-sound-pulse"
              style={{ transformOrigin: '30px 26px' }}
            />
            <circle
              cx={30}
              cy={26}
              r={22}
              fill="none"
              stroke="#F59E0B"
              strokeWidth={1.5}
              className="animate-sound-pulse-delayed"
              style={{ transformOrigin: '30px 26px' }}
            />
          </g>
        )}
        <circle
          cx={30}
          cy={26}
          r={23}
          fill="#1E293B"
          stroke={active ? '#06B6D4' : '#475569'}
          strokeWidth={1.6}
        />
        <circle cx={30} cy={26} r={16} fill="#0F172A" stroke="#334155" strokeWidth={1} />
        <circle cx={30} cy={26} r={5} fill={active ? '#06B6D4' : '#334155'} />
        <text x={38} y={18} fill="#94A3B8" fontSize={8} fontWeight={700} fontFamily="IBM Plex Mono">+</text>
        {active && freq > 0 && (
          <text x={30} y={-2} textAnchor="middle" fill="#22D3EE" fontSize={7.5} fontFamily="IBM Plex Mono">
            {freq} Hz
          </text>
        )}
      </g>
    );
  }

  if (type === 'servo') {
    const angle = isRunning ? servoAngle : 90;
    const hornRot = angle - 90;
    return (
      <g>
        {/* 3-wire lead to right pins */}
        <path d="M 68 25 C 78 25, 80 15, 90 15" fill="none" stroke="#78350F" strokeWidth={2.5} />
        <path d="M 68 30 L 90 30" fill="none" stroke="#EF4444" strokeWidth={2.5} />
        <path d="M 68 35 C 78 35, 80 45, 90 45" fill="none" stroke="#F59E0B" strokeWidth={2.5} />

        {/* Mounting ears */}
        <rect x={2} y={24} width={72} height={14} rx={2} fill="#0E7490" opacity={0.85} />
        {/* Main Servo Body */}
        <rect x={10} y={10} width={56} height={54} rx={4} fill="#0284C7" stroke="#38BDF8" strokeWidth={1.2} />
        <rect x={14} y={14} width={48} height={24} rx={2} fill="#0369A1" />
        <text x={38} y={56} textAnchor="middle" fill="#E0F2FE" fontSize={7.5} fontWeight={600} fontFamily="IBM Plex Mono">
          SG90 {Math.round(angle)}°
        </text>

        {/* Output gear hub & rotating horn */}
        <circle cx={38} cy={28} r={11} fill="#0F172A" stroke="#38BDF8" strokeWidth={1} />
        <g
          transform={`rotate(${hornRot} 38 28)`}
          style={{ transition: 'transform 80ms linear' }}
        >
          <path
            d="M 33 28 L 35 6 A 3 3 0 0 1 41 6 L 43 28 A 5 5 0 0 1 33 28 Z"
            fill="#F8FAFC"
            stroke="#94A3B8"
            strokeWidth={1}
          />
          <circle cx={38} cy={28} r={3} fill="#475569" />
          <circle cx={38} cy={12} r={1.2} fill="#64748B" />
        </g>
      </g>
    );
  }

  if (type === 'lcd-16x2') {
    const powered = Boolean(isRunning && lcdState?.powered);
    const backlight = Boolean(isRunning && lcdState?.backlight);
    const lines = lcdState?.lines ?? ['                ', '                '];

    return (
      <g>
        {/* Outer PCB */}
        <rect
          x={0}
          y={0}
          width={240}
          height={102}
          rx={6}
          fill="#064E3B"
          stroke="#10B981"
          strokeOpacity={0.5}
          strokeWidth={1.5}
        />
        {/* Metal bezel */}
        <rect x={10} y={12} width={220} height={66} rx={4} fill="#0F172A" stroke="#334155" strokeWidth={1.5} />
        {/* LCD Glass */}
        <rect
          x={18}
          y={19}
          width={204}
          height={52}
          rx={2}
          fill={backlight ? '#059669' : '#1E293B'}
          fillOpacity={backlight ? 0.92 : 1}
        />
        {powered && (
          <>
            <text
              x={26}
              y={39}
              fill="#ECFDF5"
              fontSize={12.5}
              fontWeight={600}
              fontFamily="IBM Plex Mono"
              letterSpacing="1.2"
            >
              {lines[0]}
            </text>
            <text
              x={26}
              y={59}
              fill="#ECFDF5"
              fontSize={12.5}
              fontWeight={600}
              fontFamily="IBM Plex Mono"
              letterSpacing="1.2"
            >
              {lines[1]}
            </text>
          </>
        )}
        {!powered && (
          <text x={120} y={48} textAnchor="middle" fill="#475569" fontSize={10} fontFamily="IBM Plex Mono">
            16x2 CHARACTER LCD
          </text>
        )}

        {/* Bottom 12 pins */}
        {['VSS', 'VDD', 'VO', 'RS', 'RW', 'E', 'D4', 'D5', 'D6', 'D7', 'A', 'K'].map((lbl, idx) => {
          const px = 30 + idx * 15;
          return (
            <g key={lbl}>
              <circle cx={px} cy={96} r={3} fill="#F59E0B" opacity={0.85} />
              <line x1={px} y1={96} x2={px} y2={105} stroke="#CBD5E1" strokeWidth={2} />
              <text x={px} y={89} textAnchor="middle" fill="#A7F3D0" fontSize={5.5} fontFamily="IBM Plex Mono">
                {lbl}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  if (type === 'battery-9v') {
    const v = props.voltage ?? 9;
    return (
      <g>
        {/* Snap terminals */}
        <rect x={11} y={0} width={8} height={12} rx={2} fill="#CBD5E1" />
        <polygon points="56,0 64,0 66,12 54,12" fill="#94A3B8" />
        {/* Battery Body */}
        <rect x={4} y={12} width={67} height={106} rx={6} fill="#1E293B" stroke="#475569" strokeWidth={1.5} />
        <rect x={4} y={12} width={67} height={32} rx={6} fill="#D97706" />
        <rect x={4} y={34} width={67} height={10} fill="#D97706" />
        <text x={15} y={28} textAnchor="middle" fill="#0F172A" fontSize={11} fontWeight={700}>+</text>
        <text x={60} y={28} textAnchor="middle" fill="#0F172A" fontSize={11} fontWeight={700}>-</text>
        <text x={37.5} y={76} textAnchor="middle" fill="#F8FAFC" fontSize={18} fontWeight={700} fontFamily="Plus Jakarta Sans">
          {v}V
        </text>
        <text x={37.5} y={94} textAnchor="middle" fill="#94A3B8" fontSize={8} fontFamily="IBM Plex Mono">
          ALKALINE
        </text>
      </g>
    );
  }

  return null;
};
