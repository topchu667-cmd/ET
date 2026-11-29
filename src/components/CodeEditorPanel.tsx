import React, { useRef, useEffect } from 'react';
import { X, Terminal, Trash2, Code2, Play } from 'lucide-react';
import { SerialLine } from '../types/circuit';

interface CodeEditorPanelProps {
  isOpen: boolean;
  code: string;
  isSimulating: boolean;
  serialLines: SerialLine[];
  onChangeCode: (code: string) => void;
  onClose: () => void;
  onClearSerial: () => void;
  onStartSimulation: () => void;
}

const TOKEN_REGEX =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:void|int|long|unsigned|float|double|bool|boolean|byte|char|const|if|else|for|while|return|true|false|String|Servo|LiquidCrystal)\b|\b(?:pinMode|digitalWrite|digitalRead|analogRead|analogWrite|tone|noTone|delay|delayMicroseconds|millis|micros|map|constrain|min|max|abs|round|random|setup|loop|Serial|begin|print|println|attach|write|clear|setCursor)\b|\b(?:HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|A[0-5])\b|#(?:include|define)\b|\b\d+(?:\.\d+)?\b)/g;

const KEYWORDS = new Set([
  'void', 'int', 'long', 'unsigned', 'float', 'double', 'bool', 'boolean',
  'byte', 'char', 'const', 'if', 'else', 'for', 'while', 'return', 'true',
  'false', 'String', 'Servo', 'LiquidCrystal',
]);

const ARDUINO_APIS = new Set([
  'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite',
  'tone', 'noTone', 'delay', 'delayMicroseconds', 'millis', 'micros',
  'map', 'constrain', 'min', 'max', 'abs', 'round', 'random', 'setup',
  'loop', 'Serial', 'begin', 'print', 'println', 'attach', 'write',
  'clear', 'setCursor',
]);

const CONSTANTS = new Set([
  'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN',
  'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
]);

function highlightArduinoCode(code: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(code)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(code.slice(lastIndex, match.index));
    }
    const tok = match[0];
    let cls = 'text-slate-100';

    if (tok.startsWith('//') || tok.startsWith('/*')) {
      cls = 'text-slate-500 italic';
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      cls = 'text-emerald-300';
    } else if (tok.startsWith('#')) {
      cls = 'text-violet-400 font-medium';
    } else if (KEYWORDS.has(tok)) {
      cls = 'text-cyan-400 font-medium';
    } else if (ARDUINO_APIS.has(tok)) {
      cls = 'text-sky-300';
    } else if (CONSTANTS.has(tok)) {
      cls = 'text-amber-300 font-medium';
    } else if (/^\d/.test(tok)) {
      cls = 'text-amber-400';
    }

    nodes.push(
      <span key={match.index} className={cls}>
        {tok}
      </span>
    );
    lastIndex = match.index + tok.length;
  }

  if (lastIndex < code.length) {
    nodes.push(code.slice(lastIndex));
  }
  return nodes;
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  isOpen,
  code,
  isSimulating,
  serialLines,
  onChangeCode,
  onClose,
  onClearSerial,
  onStartSimulation,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineNumRef = useRef<HTMLDivElement>(null);
  const serialBottomRef = useRef<HTMLDivElement>(null);

  const lineCount = code.split('\n').length;

  useEffect(() => {
    serialBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [serialLines]);

  const handleScroll = () => {
    if (!textareaRef.current) return;
    const { scrollTop, scrollLeft } = textareaRef.current;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
    if (lineNumRef.current) {
      lineNumRef.current.scrollTop = scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.substring(0, start) + '  ' + code.substring(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div
      className={`fixed top-14 right-0 bottom-0 w-[460px] max-w-[94vw] bg-[#0F172A] border-l border-slate-700/80 shadow-2xl z-30 flex flex-col transition-transform duration-200 ease-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#1E293B] border-b border-slate-700/70 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-semibold text-slate-100">
            Arduino Sketch (C++)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isSimulating && (
            <button
              onClick={onStartSimulation}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300 transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Run</span>
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Close code editor"
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Code Editor Body */}
      <div className="flex-1 relative flex min-h-0 bg-[#0B1120]">
        {/* Line Numbers */}
        <div
          ref={lineNumRef}
          className="w-11 py-3 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-slate-600 bg-[#0F172A]/70 border-r border-slate-800 select-none overflow-hidden shrink-0"
        >
          {Array.from({ length: lineCount }).map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        {/* Highlighted Overlay + Textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="absolute inset-0 m-0 p-3 font-mono text-[12.5px] leading-[1.6] whitespace-pre overflow-hidden pointer-events-none"
          >
            {highlightArduinoCode(code)}
            {'\n'}
          </pre>
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onChangeCode(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            className="absolute inset-0 w-full h-full m-0 p-3 font-mono text-[12.5px] leading-[1.6] bg-transparent text-transparent caret-cyan-400 resize-none focus:outline-none overflow-auto whitespace-pre"
          />
        </div>
      </div>

      {/* Serial Monitor Console */}
      <div className="h-52 shrink-0 border-t border-slate-700/80 bg-[#0F172A] flex flex-col">
        <div className="px-3.5 py-2 bg-[#1E293B] border-b border-slate-700/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-xs font-semibold text-slate-200">Serial Monitor</span>
            <span className="text-[11px] font-mono text-slate-500">9600 baud</span>
          </div>
          <button
            onClick={onClearSerial}
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 font-mono text-[11.5px] leading-relaxed space-y-1">
          {serialLines.length === 0 ? (
            <div className="text-slate-600 italic">
              {isSimulating
                ? 'Listening for Serial.println() output...'
                : 'Start simulation to view Serial output.'}
            </div>
          ) : (
            serialLines.map((line) => (
              <div
                key={line.id}
                className={`flex items-start gap-2 ${
                  line.type === 'error'
                    ? 'text-rose-400'
                    : line.type === 'info'
                    ? 'text-cyan-400/90'
                    : 'text-emerald-300'
                }`}
              >
                <span className="text-slate-600 shrink-0 select-none">
                  {line.timestamp}
                </span>
                <span className="break-all">{line.text}</span>
              </div>
            ))
          )}
          <div ref={serialBottomRef} />
        </div>
      </div>
    </div>
  );
};
