import { ArduinoPinOutput, ArduinoRuntimeOutputs, normalizeArduinoPinId } from './circuitSolver';

type Value = number | string | boolean;

interface Stmt {
  kind:
    | 'block'
    | 'var'
    | 'assign'
    | 'expr'
    | 'if'
    | 'for'
    | 'while'
    | 'return';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

interface Expr {
  kind: 'lit' | 'ident' | 'bin' | 'unary' | 'call' | 'memberCall';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

interface Token {
  type: 'num' | 'str' | 'id' | 'op' | 'punc';
  val: string;
}

function stripCommentsAndDefines(src: string): { code: string; defines: Record<string, string> } {
  const defines: Record<string, string> = {};
  // Remove block comments
  let cleaned = src.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const lines = cleaned.split('\n');
  const outLines: string[] = [];

  for (const rawLine of lines) {
    // Strip // comments outside strings
    let line = '';
    let inStr = false;
    for (let i = 0; i < rawLine.length; i++) {
      const ch = rawLine[i];
      if (ch === '"' && rawLine[i - 1] !== '\\') inStr = !inStr;
      if (!inStr && ch === '/' && rawLine[i + 1] === '/') break;
      line += ch;
    }
    const trimmed = line.trim();
    if (trimmed.startsWith('#include')) {
      outLines.push('');
      continue;
    }
    if (trimmed.startsWith('#define')) {
      const m = trimmed.match(/^#define\s+([A-Za-z_]\w*)\s+(.+)$/);
      if (m) {
        defines[m[1]] = m[2].trim();
      }
      outLines.push('');
      continue;
    }
    outLines.push(line);
  }
  cleaned = outLines.join('\n');
  return { code: cleaned, defines };
}

function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const twoCharOps = ['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/='];
  const ops = new Set(['+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|']);
  const puncs = new Set(['(', ')', '{', '}', ';', ',', '.']);

  while (i < code.length) {
    const ch = code[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let s = '';
      while (i < code.length && code[i] !== quote) {
        if (code[i] === '\\' && i + 1 < code.length) {
          i++;
          s += code[i];
        } else {
          s += code[i];
        }
        i++;
      }
      i++;
      tokens.push({ type: 'str', val: s });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < code.length && /[0-9.]/.test(code[i])) {
        num += code[i++];
      }
      tokens.push({ type: 'num', val: num });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < code.length && /[A-Za-z0-9_]/.test(code[i])) {
        id += code[i++];
      }
      tokens.push({ type: 'id', val: id });
      continue;
    }
    const two = code.slice(i, i + 2);
    if (twoCharOps.includes(two)) {
      tokens.push({ type: 'op', val: two });
      i += 2;
      continue;
    }
    if (ops.has(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (puncs.has(ch)) {
      tokens.push({ type: 'punc', val: ch });
      i++;
      continue;
    }
    i++;
  }
  return tokens;
}

const TYPE_KEYWORDS = new Set([
  'void',
  'int',
  'long',
  'unsigned',
  'float',
  'double',
  'bool',
  'boolean',
  'byte',
  'char',
  'String',
  'Servo',
  'LiquidCrystal',
]);

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  consume(): Token {
    return this.tokens[this.pos++];
  }

  match(val: string): boolean {
    if (this.peek()?.val === val) {
      this.pos++;
      return true;
    }
    return false;
  }

  expect(val: string) {
    const t = this.peek();
    if (!t || t.val !== val) {
      throw new Error(`Expected '${val}' near '${t?.val ?? 'EOF'}'`);
    }
    this.pos++;
  }

  parseProgram() {
    const globals: Stmt[] = [];
    const functions: Record<string, { params: string[]; body: Stmt }> = {};

    while (this.pos < this.tokens.length) {
      let isConst = false;
      if (this.peek()?.val === 'const') {
        isConst = true;
        this.consume();
      }
      if (this.peek()?.val === 'unsigned') {
        this.consume();
      }

      const typeTok = this.peek();
      if (!typeTok || !TYPE_KEYWORDS.has(typeTok.val)) {
        // Recover gracefully
        this.pos++;
        continue;
      }
      const varType = this.consume().val;
      const nameTok = this.consume();
      if (!nameTok) break;
      const name = nameTok.val;

      if (this.peek()?.val === '(') {
        // Could be function declaration OR object constructor like LiquidCrystal lcd(12,11,5,4,3,2);
        this.consume(); // '('
        // Check if parameters are typed (function) vs expressions (object constructor)
        const nextTok = this.peek();
        if (varType === 'LiquidCrystal' || (nextTok && !TYPE_KEYWORDS.has(nextTok.val) && nextTok.val !== ')')) {
          // Object constructor args
          const args: Expr[] = [];
          while (this.peek() && this.peek()!.val !== ')') {
            args.push(this.parseExpr());
            if (!this.match(',')) break;
          }
          this.expect(')');
          this.match(';');
          globals.push({ kind: 'var', varType, name, ctorArgs: args, isConst });
        } else {
          // Function definition
          const params: string[] = [];
          while (this.peek() && this.peek()!.val !== ')') {
            if (TYPE_KEYWORDS.has(this.peek()!.val)) this.consume();
            const pName = this.consume();
            if (pName) params.push(pName.val);
            if (!this.match(',')) break;
          }
          this.expect(')');
          const body = this.parseBlock();
          functions[name] = { params, body };
        }
      } else {
        // Global variable declaration
        let init: Expr | null = null;
        if (this.match('=')) {
          init = this.parseExpr();
        }
        this.match(';');
        globals.push({ kind: 'var', varType, name, init, isConst });
      }
    }

    return { globals, functions };
  }

  parseBlock(): Stmt {
    this.expect('{');
    const stmts: Stmt[] = [];
    while (this.peek() && this.peek()!.val !== '}') {
      stmts.push(this.parseStmt());
    }
    this.expect('}');
    return { kind: 'block', stmts };
  }

  parseStmt(): Stmt {
    const t = this.peek();
    if (!t) return { kind: 'block', stmts: [] };
    if (t.val === '{') return this.parseBlock();
    if (t.val === ';') {
      this.consume();
      return { kind: 'block', stmts: [] };
    }

    if (t.val === 'if') {
      this.consume();
      this.expect('(');
      const cond = this.parseExpr();
      this.expect(')');
      const thenBranch = this.parseStmt();
      let elseBranch: Stmt | null = null;
      if (this.match('else')) {
        elseBranch = this.parseStmt();
      }
      return { kind: 'if', cond, thenBranch, elseBranch };
    }

    if (t.val === 'while') {
      this.consume();
      this.expect('(');
      const cond = this.parseExpr();
      this.expect(')');
      const body = this.parseStmt();
      return { kind: 'while', cond, body };
    }

    if (t.val === 'for') {
      this.consume();
      this.expect('(');
      const init = this.peek()?.val === ';' ? null : this.parseStmtNoSemi();
      this.expect(';');
      const cond = this.peek()?.val === ';' ? null : this.parseExpr();
      this.expect(';');
      const update = this.peek()?.val === ')' ? null : this.parseStmtNoSemi();
      this.expect(')');
      const body = this.parseStmt();
      return { kind: 'for', init, cond, update, body };
    }

    if (t.val === 'return') {
      this.consume();
      let expr: Expr | null = null;
      if (this.peek()?.val !== ';') {
        expr = this.parseExpr();
      }
      this.match(';');
      return { kind: 'return', expr };
    }

    const s = this.parseStmtNoSemi();
    this.match(';');
    return s;
  }

  parseStmtNoSemi(): Stmt {
    let isConst = false;
    if (this.peek()?.val === 'const') {
      isConst = true;
      this.consume();
    }
    if (this.peek()?.val === 'unsigned') {
      this.consume();
    }
    if (this.peek() && TYPE_KEYWORDS.has(this.peek()!.val)) {
      const varType = this.consume().val;
      const name = this.consume().val;
      let init: Expr | null = null;
      if (this.match('=')) {
        init = this.parseExpr();
      }
      return { kind: 'var', varType, name, init, isConst };
    }

    // Assignment or expression
    const first = this.peek();
    const second = this.peek(1);
    if (
      first?.type === 'id' &&
      second &&
      ['=', '+=', '-=', '*=', '/='].includes(second.val)
    ) {
      const name = this.consume().val;
      const op = this.consume().val;
      const value = this.parseExpr();
      return { kind: 'assign', name, op, value };
    }

    const expr = this.parseExpr();
    return { kind: 'expr', expr };
  }

  parseExpr(): Expr {
    return this.parseOr();
  }

  parseOr(): Expr {
    let left = this.parseAnd();
    while (this.peek()?.val === '||') {
      const op = this.consume().val;
      const right = this.parseAnd();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseAnd(): Expr {
    let left = this.parseEq();
    while (this.peek()?.val === '&&') {
      const op = this.consume().val;
      const right = this.parseEq();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseEq(): Expr {
    let left = this.parseRel();
    while (this.peek() && ['==', '!='].includes(this.peek()!.val)) {
      const op = this.consume().val;
      const right = this.parseRel();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseRel(): Expr {
    let left = this.parseAdd();
    while (this.peek() && ['<', '>', '<=', '>='].includes(this.peek()!.val)) {
      const op = this.consume().val;
      const right = this.parseAdd();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek() && ['+', '-'].includes(this.peek()!.val)) {
      const op = this.consume().val;
      const right = this.parseMul();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseMul(): Expr {
    let left = this.parseUnary();
    while (this.peek() && ['*', '/', '%'].includes(this.peek()!.val)) {
      const op = this.consume().val;
      const right = this.parseUnary();
      left = { kind: 'bin', op, left, right };
    }
    return left;
  }

  parseUnary(): Expr {
    if (this.peek() && ['!', '-', '+'].includes(this.peek()!.val)) {
      const op = this.consume().val;
      return { kind: 'unary', op, expr: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  parsePrimary(): Expr {
    const t = this.peek();
    if (!t) return { kind: 'lit', val: 0 };

    if (t.type === 'num') {
      this.consume();
      return { kind: 'lit', val: Number(t.val) };
    }
    if (t.type === 'str') {
      this.consume();
      return { kind: 'lit', val: t.val };
    }
    if (t.val === '(') {
      this.consume();
      const e = this.parseExpr();
      this.expect(')');
      return e;
    }
    if (t.type === 'id') {
      this.consume();
      if (t.val === 'true') return { kind: 'lit', val: true };
      if (t.val === 'false') return { kind: 'lit', val: false };

      if (this.peek()?.val === '.') {
        this.consume(); // '.'
        const method = this.consume().val;
        this.expect('(');
        const args: Expr[] = [];
        while (this.peek() && this.peek()!.val !== ')') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
        return { kind: 'memberCall', obj: t.val, method, args };
      }

      if (this.peek()?.val === '(') {
        this.consume();
        const args: Expr[] = [];
        while (this.peek() && this.peek()!.val !== ')') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
        return { kind: 'call', name: t.val, args };
      }

      // Postfix ++ / --
      if (this.peek()?.val === '++' || this.peek()?.val === '--') {
        const op = this.consume().val;
        return { kind: 'unary', op: `post${op}`, expr: { kind: 'ident', name: t.val } };
      }

      return { kind: 'ident', name: t.val };
    }

    this.consume();
    return { kind: 'lit', val: 0 };
  }
}

export interface InterpreterCallbacks {
  onSerial: (text: string, type?: 'output' | 'error' | 'info') => void;
  readDigitalPin: (pinId: string) => number; // 0 or 1
  readAnalogPin: (pinId: string) => number; // 0..1023
  onStateChange: () => void;
}

class ReturnSignal {
  constructor(public value: Value) {}
}

export class ArduinoSketchRunner {
  private outputs: ArduinoRuntimeOutputs = {
    pins: {},
    builtinLed: false,
    txActive: false,
    lcdLines: ['                ', '                '],
    lcdActive: false,
  };

  private env: Record<string, Value> = {};
  private servoPins: Record<string, string> = {}; // servoVar -> pinId
  private lcdNames = new Set<string>();
  private lcdCursor = { col: 0, row: 0 };
  private lcdGrid: [string[], string[]] = [
    Array(16).fill(' '),
    Array(16).fill(' '),
  ];

  private functions: Record<string, { params: string[]; body: Stmt }> = {};
  private globals: Stmt[] = [];
  private aborted = false;
  private startTime = performance.now();
  private txTimer: number | null = null;
  private toneTimers: Record<string, number> = {};
  private serialBuffer = '';
  private opBudget = 0;

  constructor(private code: string, private callbacks: InterpreterCallbacks) {}

  public getOutputs(): ArduinoRuntimeOutputs {
    return this.outputs;
  }

  public stop() {
    this.aborted = true;
    if (this.txTimer) window.clearTimeout(this.txTimer);
    Object.values(this.toneTimers).forEach((id) => window.clearTimeout(id));
  }

  private ensurePin(pinId: string): ArduinoPinOutput {
    if (!this.outputs.pins[pinId]) {
      this.outputs.pins[pinId] = {
        mode: 'INPUT',
        digitalValue: 0,
        pwmValue: null,
        toneFreq: null,
        servoAngle: null,
      };
    }
    return this.outputs.pins[pinId];
  }

  public compile(): string | null {
    try {
      const { code, defines } = stripCommentsAndDefines(this.code);
      const tokens = tokenize(code).map((tok) => {
        if (tok.type === 'id' && defines[tok.val] !== undefined) {
          const rep = defines[tok.val];
          if (/^\d+(\.\d+)?$/.test(rep)) return { type: 'num' as const, val: rep };
          return { type: 'id' as const, val: rep };
        }
        return tok;
      });
      const parser = new Parser(tokens);
      const ast = parser.parseProgram();
      this.globals = ast.globals;
      this.functions = ast.functions;

      // Seed Arduino constants
      this.env = {
        HIGH: 1,
        LOW: 0,
        INPUT: 0,
        OUTPUT: 1,
        INPUT_PULLUP: 2,
        LED_BUILTIN: 13,
        A0: 14,
        A1: 15,
        A2: 16,
        A3: 17,
        A4: 18,
        A5: 19,
      };
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Syntax error in sketch';
    }
  }

  public async start() {
    this.startTime = performance.now();
    this.aborted = false;

    try {
      // Execute global declarations
      for (const g of this.globals) {
        if (g.varType === 'Servo') {
          this.servoPins[g.name] = '';
        } else if (g.varType === 'LiquidCrystal') {
          this.lcdNames.add(g.name);
        } else {
          await this.execStmt(g, this.env);
        }
      }

      if (this.functions.setup) {
        await this.execStmt(this.functions.setup.body, { ...this.env });
        this.callbacks.onStateChange();
      }

      // Run loop() continuously
      while (!this.aborted && this.functions.loop) {
        const loopStart = performance.now();
        await this.execStmt(this.functions.loop.body, this.env);
        this.callbacks.onStateChange();

        // Yield at least 16ms if loop had no delay() so browser stays silky smooth
        const elapsed = performance.now() - loopStart;
        if (elapsed < 16 && !this.aborted) {
          await this.sleep(16);
        }
      }
    } catch (err) {
      if (!this.aborted) {
        this.callbacks.onSerial(
          `Runtime Error: ${err instanceof Error ? err.message : String(err)}`,
          'error'
        );
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const clamped = Math.max(1, Math.min(ms, 60000));
      const check = () => {
        if (this.aborted) return resolve();
        resolve();
      };
      window.setTimeout(check, clamped);
    });
  }

  private async maybeYield() {
    this.opBudget++;
    if (this.opBudget >= 250) {
      this.opBudget = 0;
      await this.sleep(1);
    }
  }

  private async execStmt(stmt: Stmt, scope: Record<string, Value>): Promise<void> {
    if (this.aborted) return;
    await this.maybeYield();

    switch (stmt.kind) {
      case 'block': {
        for (const s of stmt.stmts as Stmt[]) {
          if (this.aborted) return;
          await this.execStmt(s, scope);
        }
        return;
      }
      case 'var': {
        const val = stmt.init ? await this.evalExpr(stmt.init, scope) : 0;
        scope[stmt.name] = val;
        return;
      }
      case 'assign': {
        const val = await this.evalExpr(stmt.value, scope);
        const target = stmt.name in scope ? scope : this.env;
        const curr = Number(target[stmt.name] ?? 0);
        if (stmt.op === '=') target[stmt.name] = val;
        else if (stmt.op === '+=') target[stmt.name] = curr + Number(val);
        else if (stmt.op === '-=') target[stmt.name] = curr - Number(val);
        else if (stmt.op === '*=') target[stmt.name] = curr * Number(val);
        else if (stmt.op === '/=') target[stmt.name] = curr / (Number(val) || 1);
        return;
      }
      case 'expr': {
        await this.evalExpr(stmt.expr, scope);
        return;
      }
      case 'if': {
        const cond = await this.evalExpr(stmt.cond, scope);
        if (cond) {
          await this.execStmt(stmt.thenBranch, scope);
        } else if (stmt.elseBranch) {
          await this.execStmt(stmt.elseBranch, scope);
        }
        return;
      }
      case 'while': {
        let guard = 0;
        while (!this.aborted && (await this.evalExpr(stmt.cond, scope))) {
          await this.execStmt(stmt.body, scope);
          guard++;
          if (guard > 5000) {
            await this.sleep(10);
            guard = 0;
          }
        }
        return;
      }
      case 'for': {
        if (stmt.init) await this.execStmt(stmt.init, scope);
        let guard = 0;
        while (!this.aborted) {
          if (stmt.cond && !(await this.evalExpr(stmt.cond, scope))) break;
          await this.execStmt(stmt.body, scope);
          if (stmt.update) await this.execStmt(stmt.update, scope);
          guard++;
          if (guard > 5000) {
            await this.sleep(10);
            guard = 0;
          }
        }
        return;
      }
      case 'return': {
        const v = stmt.expr ? await this.evalExpr(stmt.expr, scope) : 0;
        throw new ReturnSignal(v);
      }
    }
  }

  private async evalExpr(expr: Expr, scope: Record<string, Value>): Promise<Value> {
    if (this.aborted) return 0;

    switch (expr.kind) {
      case 'lit':
        return expr.val;
      case 'ident': {
        if (expr.name in scope) return scope[expr.name];
        if (expr.name in this.env) return this.env[expr.name];
        return 0;
      }
      case 'unary': {
        if (expr.op === 'post++' || expr.op === 'post--') {
          const name = expr.expr.name;
          const target = name in scope ? scope : this.env;
          const prev = Number(target[name] ?? 0);
          target[name] = expr.op === 'post++' ? prev + 1 : prev - 1;
          return prev;
        }
        const v = await this.evalExpr(expr.expr, scope);
        if (expr.op === '!') return !v;
        if (expr.op === '-') return -Number(v);
        return Number(v);
      }
      case 'bin': {
        const l = await this.evalExpr(expr.left, scope);
        const r = await this.evalExpr(expr.right, scope);
        switch (expr.op) {
          case '+':
            if (typeof l === 'string' || typeof r === 'string') return `${l}${r}`;
            return Number(l) + Number(r);
          case '-':
            return Number(l) - Number(r);
          case '*':
            return Number(l) * Number(r);
          case '/':
            return Number(r) === 0 ? 0 : Number(l) / Number(r);
          case '%':
            return Number(r) === 0 ? 0 : Number(l) % Number(r);
          case '==':
            return l == r;
          case '!=':
            return l != r;
          case '<':
            return Number(l) < Number(r);
          case '>':
            return Number(l) > Number(r);
          case '<=':
            return Number(l) <= Number(r);
          case '>=':
            return Number(l) >= Number(r);
          case '&&':
            return Boolean(l) && Boolean(r);
          case '||':
            return Boolean(l) || Boolean(r);
        }
        return 0;
      }
      case 'call': {
        const args: Value[] = [];
        for (const a of expr.args as Expr[]) {
          args.push(await this.evalExpr(a, scope));
        }
        return await this.callBuiltinOrUser(expr.name, args);
      }
      case 'memberCall': {
        const args: Value[] = [];
        for (const a of expr.args as Expr[]) {
          args.push(await this.evalExpr(a, scope));
        }
        return this.callMember(expr.obj, expr.method, args);
      }
    }
    return 0;
  }

  private async callBuiltinOrUser(name: string, args: Value[]): Promise<Value> {
    switch (name) {
      case 'pinMode': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        const modeVal = Number(args[1]);
        const pin = this.ensurePin(pinId);
        pin.mode = modeVal === 1 ? 'OUTPUT' : modeVal === 2 ? 'INPUT_PULLUP' : 'INPUT';
        return 0;
      }
      case 'digitalWrite': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        const val = args[1] ? 1 : 0;
        const pin = this.ensurePin(pinId);
        pin.mode = 'OUTPUT';
        pin.pwmValue = null;
        pin.toneFreq = null;
        pin.digitalValue = val;
        if (pinId === 'D13') {
          this.outputs.builtinLed = val === 1;
        }
        this.callbacks.onStateChange();
        return 0;
      }
      case 'analogWrite': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        const val = Math.max(0, Math.min(255, Math.round(Number(args[1] ?? 0))));
        const pin = this.ensurePin(pinId);
        pin.mode = 'OUTPUT';
        pin.pwmValue = val;
        pin.digitalValue = val > 127 ? 1 : 0;
        this.callbacks.onStateChange();
        return 0;
      }
      case 'digitalRead': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        return this.callbacks.readDigitalPin(pinId);
      }
      case 'analogRead': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        return this.callbacks.readAnalogPin(pinId);
      }
      case 'tone': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        const freq = Math.round(Number(args[1] ?? 440));
        const dur = args[2] !== undefined ? Number(args[2]) : null;
        const pin = this.ensurePin(pinId);
        pin.mode = 'OUTPUT';
        pin.toneFreq = freq;
        if (this.toneTimers[pinId]) {
          window.clearTimeout(this.toneTimers[pinId]);
          delete this.toneTimers[pinId];
        }
        if (dur && dur > 0) {
          this.toneTimers[pinId] = window.setTimeout(() => {
            if (!this.aborted) {
              pin.toneFreq = null;
              this.callbacks.onStateChange();
            }
          }, dur);
        }
        this.callbacks.onStateChange();
        return 0;
      }
      case 'noTone': {
        const pinId = normalizeArduinoPinId(args[0] as number);
        const pin = this.ensurePin(pinId);
        pin.toneFreq = null;
        pin.digitalValue = 0;
        if (this.toneTimers[pinId]) {
          window.clearTimeout(this.toneTimers[pinId]);
          delete this.toneTimers[pinId];
        }
        this.callbacks.onStateChange();
        return 0;
      }
      case 'delay': {
        const ms = Number(args[0] ?? 0);
        this.callbacks.onStateChange();
        await this.sleep(ms);
        return 0;
      }
      case 'delayMicroseconds': {
        const us = Number(args[0] ?? 0);
        if (us >= 1000) await this.sleep(us / 1000);
        return 0;
      }
      case 'millis':
        return Math.round(performance.now() - this.startTime);
      case 'micros':
        return Math.round((performance.now() - this.startTime) * 1000);
      case 'map': {
        const [x, inMin, inMax, outMin, outMax] = args.map(Number);
        if (inMax === inMin) return outMin;
        return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin);
      }
      case 'constrain': {
        const [x, a, b] = args.map(Number);
        return Math.max(a, Math.min(b, x));
      }
      case 'min':
        return Math.min(Number(args[0]), Number(args[1]));
      case 'max':
        return Math.max(Number(args[0]), Number(args[1]));
      case 'abs':
        return Math.abs(Number(args[0]));
      case 'round':
        return Math.round(Number(args[0]));
      case 'String':
        return String(args[0] ?? '');
      case 'random': {
        if (args.length === 1) return Math.floor(Math.random() * Number(args[0]));
        const min = Number(args[0]);
        const max = Number(args[1]);
        return Math.floor(Math.random() * (max - min) + min);
      }
      default: {
        const fn = this.functions[name];
        if (fn) {
          const fnScope: Record<string, Value> = {};
          fn.params.forEach((p, idx) => {
            fnScope[p] = args[idx] ?? 0;
          });
          try {
            await this.execStmt(fn.body, fnScope);
          } catch (sig) {
            if (sig instanceof ReturnSignal) {
              return sig.value;
            }
            throw sig;
          }
        }
        return 0;
      }
    }
  }

  private callMember(obj: string, method: string, args: Value[]): Value {
    if (obj === 'Serial') {
      if (method === 'begin') {
        return 0;
      }
      if (method === 'print' || method === 'println') {
        const str = args.length > 0 ? String(args[0]) : '';
        this.outputs.txActive = true;
        if (this.txTimer) window.clearTimeout(this.txTimer);
        this.txTimer = window.setTimeout(() => {
          this.outputs.txActive = false;
          this.callbacks.onStateChange();
        }, 120);

        if (method === 'print') {
          this.serialBuffer += str;
        } else {
          const line = this.serialBuffer + str;
          this.serialBuffer = '';
          this.callbacks.onSerial(line, 'output');
        }
        return 0;
      }
    }

    if (obj in this.servoPins) {
      if (method === 'attach') {
        const pinId = normalizeArduinoPinId(args[0] as number);
        this.servoPins[obj] = pinId;
        const pin = this.ensurePin(pinId);
        pin.mode = 'OUTPUT';
        pin.servoAngle = 90;
        this.callbacks.onStateChange();
        return 0;
      }
      if (method === 'write') {
        const pinId = this.servoPins[obj];
        if (pinId) {
          const angle = Math.max(0, Math.min(180, Math.round(Number(args[0] ?? 90))));
          const pin = this.ensurePin(pinId);
          pin.mode = 'OUTPUT';
          pin.servoAngle = angle;
          this.callbacks.onStateChange();
        }
        return 0;
      }
    }

    if (this.lcdNames.has(obj)) {
      if (method === 'begin') {
        this.outputs.lcdActive = true;
        this.syncLcdLines();
        return 0;
      }
      if (method === 'clear') {
        this.lcdGrid = [Array(16).fill(' '), Array(16).fill(' ')];
        this.lcdCursor = { col: 0, row: 0 };
        this.syncLcdLines();
        return 0;
      }
      if (method === 'setCursor') {
        this.lcdCursor = {
          col: Math.max(0, Math.min(15, Number(args[0] ?? 0))),
          row: Math.max(0, Math.min(1, Number(args[1] ?? 0))),
        };
        return 0;
      }
      if (method === 'print') {
        this.outputs.lcdActive = true;
        const txt = String(args[0] ?? '');
        for (let i = 0; i < txt.length; i++) {
          const c = this.lcdCursor.col + i;
          if (c >= 0 && c < 16) {
            this.lcdGrid[this.lcdCursor.row][c] = txt[i];
          }
        }
        this.lcdCursor.col = Math.min(16, this.lcdCursor.col + txt.length);
        this.syncLcdLines();
        return 0;
      }
    }

    return 0;
  }

  private syncLcdLines() {
    this.outputs.lcdLines = [
      this.lcdGrid[0].join(''),
      this.lcdGrid[1].join(''),
    ];
    this.callbacks.onStateChange();
  }
}
