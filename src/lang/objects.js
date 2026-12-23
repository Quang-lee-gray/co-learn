// Mô hình giá trị Python trong JS.
//   None -> null, bool -> boolean, int -> number (số nguyên an toàn) hoặc bigint,
//   float -> PyFloat, str -> string, list -> PyList, tuple -> PyTuple, dict -> PyDict,
//   set -> PySet, range -> PyRange, hàm -> PyFunction / PyBuiltin / PyBoundMethod.

export class PyFloat { constructor(v) { this.v = v; } }
export class PyList { constructor(items) { this.items = items || []; } }
export class PyTuple { constructor(items) { this.items = items || []; } }
export class PySlice { constructor(start, stop, step) { this.start = start; this.stop = stop; this.step = step; } }
export class PyRange {
  constructor(start, stop, step) { this.start = start; this.stop = stop; this.step = step; }
  get length() {
    const { start, stop, step } = this;
    if (step > 0) return stop > start ? Math.floor((stop - start - 1) / step) + 1 : 0;
    return start > stop ? Math.floor((start - stop - 1) / -step) + 1 : 0;
  }
  at(i) { return this.start + i * this.step; }
}
export class PyFunction {
  constructor(code, globals, defaults, kwdefaults, env) {
    this.code = code; this.globals = globals; this.defaults = defaults; this.kwdefaults = kwdefaults; this.env = env;
    this.name = code.name;
  }
}
// Hàm có sẵn: fn(args: any[], kwargs: Map|null, vm) -> giá trị | Suspension
export class PyBuiltin {
  constructor(name, fn, opts) { this.name = name; this.fn = fn; if (opts) Object.assign(this, opts); }
}
export class PyBoundMethod { constructor(self, fn) { this.self = self; this.fn = fn; } }
export class PyModule {
  constructor(name, dict) { this.name = name; this.dict = dict || new Map(); }
}
export class PyIterator {
  // next() trả về STOP khi hết
  constructor(next, kind) { this.next = next; this.kind = kind || 'iterator'; }
}
export const STOP = Symbol('STOP');

// Kiểu (int, str, list, ValueError...)
export class PyType {
  constructor(name, opts) {
    this.name = name;
    this.base = null;
    this.isExc = false;
    this.check = null;     // (v) => boolean
    this.construct = null; // (args, kwargs, vm) => giá trị
    if (opts) Object.assign(this, opts);
  }
}

export class PyException {
  constructor(type, args, code, params) {
    this.type = type;          // PyType (isExc)
    this.args = args || [];    // các đối số Python
    this.code = code || null;  // mã để dịch thông báo thân thiện
    this.params = params || null;
    this.line = 0;
    this.traceback = null;     // [{name, line}]
  }
  get message() {
    if (this.args.length === 0) return '';
    if (this.args.length === 1) return this.type.name === 'KeyError' ? pyRepr(this.args[0]) : pyStr(this.args[0]);
    return pyRepr(new PyTuple(this.args));
  }
}

// ------------------------------------------------------------------ kiểm tra kiểu
export const isInt = (v) => typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean';
export const isNumber = (v) => typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' || v instanceof PyFloat;
export const isStr = (v) => typeof v === 'string';

export function typeName(v) {
  if (v === null || v === undefined) return 'NoneType';
  switch (typeof v) {
    case 'boolean': return 'bool';
    case 'number': case 'bigint': return 'int';
    case 'string': return 'str';
  }
  if (v instanceof PyFloat) return 'float';
  if (v.viewKind) return v.viewKind;
  if (v instanceof PyList) return 'list';
  if (v instanceof PyTuple) return 'tuple';
  if (v instanceof PyDict) return 'dict';
  if (v instanceof PySet) return v.frozen ? 'frozenset' : 'set';
  if (v instanceof PyRange) return 'range';
  if (v instanceof PyFunction) return 'function';
  if (v instanceof PyBuiltin) return 'builtin_function_or_method';
  if (v instanceof PyBoundMethod) return 'method';
  if (v instanceof PyModule) return 'module';
  if (v instanceof PyType) return 'type';
  if (v instanceof PyException) return v.type.name;
  if (v instanceof PyIterator) return v.kind;
  if (v instanceof PySlice) return 'slice';
  if (v && v.pyTypeName) return v.pyTypeName;
  return 'object';
}

// Số JS từ giá trị số Python (bool/int/float/bigint)
export function toJsNumber(v) {
  if (typeof v === 'number') return v;
  if (v instanceof PyFloat) return v.v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  return NaN;
}

export function normBig(b) {
  return (b <= 9007199254740991n && b >= -9007199254740991n) ? Number(b) : b;
}

// ------------------------------------------------------------------ dict / set
const NONE_KEY = Symbol('None');
export function hashKey(v) {
  switch (typeof v) {
    case 'string': return v.charCodeAt(0) === 1 ? '\u0001s' + v : v;
    case 'number': return v === 0 ? 0 : v;
    case 'boolean': return v ? 1 : 0;
    case 'bigint': return '\u0001b' + v.toString();
  }
  if (v === null) return NONE_KEY;
  if (v instanceof PyFloat) {
    if (Number.isInteger(v.v) && !Number.isSafeInteger(v.v)) return '\u0001b' + BigInt(v.v).toString();
    return v.v === 0 ? 0 : v.v;
  }
  if (v instanceof PyTuple) return '\u0001t(' + v.items.map(encodeKey).join(',') + ')';
  if (v instanceof PySet && v.frozen) return '\u0001f' + [...v.map.keys()].map(String).sort().join(',');
  if (v instanceof PyList || v instanceof PyDict || v instanceof PySet) return undefined; // không băm được
  return v; // hàm, module... băm theo định danh
}
function encodeKey(x) {
  switch (typeof x) {
    case 'string': return 's' + JSON.stringify(x);
    case 'number': return 'n' + x;
    case 'boolean': return 'n' + (x ? 1 : 0);
    case 'bigint': return 'n' + x.toString();
  }
  if (x === null) return 'N';
  if (x instanceof PyFloat) return Number.isInteger(x.v) && Number.isSafeInteger(x.v) ? 'n' + x.v : 'n' + x.v;
  if (x instanceof PyTuple) return 't(' + x.items.map(encodeKey).join(',') + ')';
  const h = hashKey(x);
  if (h === undefined) throw new TypeError('unhashable');
  return 'o' + objId(x);
}
const ids = new WeakMap();
let nextId = 1;
export function objId(o) {
  if (o === null || typeof o !== 'object') return 0;
  let id = ids.get(o);
  if (!id) { id = nextId++; ids.set(o, id); }
  return id;
}

export class PyDict {
  constructor() { this.map = new Map(); }
  get size() { return this.map.size; }
  getItem(k) { const e = this.map.get(hashKey(k)); return e === undefined ? undefined : e[1]; }
  setItem(k, v) {
    const h = hashKey(k);
    const e = this.map.get(h);
    if (e) e[1] = v; else this.map.set(h, [k, v]);
  }
  hasItem(k) { return this.map.has(hashKey(k)); }
  delItem(k) { return this.map.delete(hashKey(k)); }
  keys() { const r = []; for (const e of this.map.values()) r.push(e[0]); return r; }
  values() { const r = []; for (const e of this.map.values()) r.push(e[1]); return r; }
  entries() { return [...this.map.values()]; }
}

export class PySet {
  constructor(frozen) { this.map = new Map(); this.frozen = !!frozen; }
  get size() { return this.map.size; }
  add(v) { const h = hashKey(v); if (!this.map.has(h)) this.map.set(h, v); }
  has(v) { return this.map.has(hashKey(v)); }
  delete(v) { return this.map.delete(hashKey(v)); }
  values() { return [...this.map.values()]; }
}

// ------------------------------------------------------------------ chân trị
export function pyBool(v) {
  switch (typeof v) {
    case 'boolean': return v;
    case 'number': return v !== 0;
    case 'string': return v.length > 0;
    case 'bigint': return v !== 0n;
  }
  if (v === null || v === undefined) return false;
  if (v instanceof PyFloat) return v.v !== 0;
  if (v instanceof PyList || v instanceof PyTuple) return v.items.length > 0;
  if (v instanceof PyDict || v instanceof PySet) return v.size > 0;
  if (v instanceof PyRange) return v.length > 0;
  return true;
}

// ------------------------------------------------------------------ so sánh bằng
export function pyEq(a, b) {
  if (a === b) return true;
  const ta = typeof a, tb = typeof b;
  if (ta === 'string' || tb === 'string') return false;
  if (isNumber(a) && isNumber(b)) {
    if (typeof a === 'bigint' || typeof b === 'bigint') {
      if (a instanceof PyFloat || b instanceof PyFloat) return toJsNumber(a) === toJsNumber(b);
      const ba = typeof a === 'bigint' ? a : BigInt(toJsNumber(a));
      const bb = typeof b === 'bigint' ? b : BigInt(toJsNumber(b));
      return ba === bb;
    }
    return toJsNumber(a) === toJsNumber(b);
  }
  if (a === null || b === null) return false;
  if (a instanceof PyList && b instanceof PyList || a instanceof PyTuple && b instanceof PyTuple) {
    const x = a.items, y = b.items;
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i] && !pyEq(x[i], y[i])) return false;
    return true;
  }
  if (a instanceof PyDict && b instanceof PyDict) {
    if (a.size !== b.size) return false;
    for (const [h, e] of a.map) {
      const o = b.map.get(h);
      if (!o || !pyEq(e[1], o[1])) return false;
    }
    return true;
  }
  if (a instanceof PySet && b instanceof PySet) {
    if (a.size !== b.size) return false;
    for (const h of a.map.keys()) if (!b.map.has(h)) return false;
    return true;
  }
  if (a instanceof PyRange && b instanceof PyRange) {
    const la = a.length, lb = b.length;
    if (la !== lb) return false;
    if (la === 0) return true;
    if (a.start !== b.start) return false;
    return la === 1 || a.step === b.step;
  }
  if (a instanceof PyBoundMethod && b instanceof PyBoundMethod) return a.self === b.self && a.fn === b.fn;
  return false;
}

// ------------------------------------------------------------------ repr / str
export function floatRepr(x) {
  if (Number.isNaN(x)) return 'nan';
  if (x === Infinity) return 'inf';
  if (x === -Infinity) return '-inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const ax = Math.abs(x);
  if (ax >= 1e16 || ax < 1e-4) {
    const s = x.toExponential();
    const k = s.indexOf('e');
    let mant = s.slice(0, k), exp = s.slice(k + 1);
    const sign = exp[0] === '-' ? '-' : '+';
    exp = exp.replace(/^[+-]/, '');
    if (exp.length < 2) exp = '0' + exp;
    return mant + 'e' + sign + exp;
  }
  let s = String(x);
  if (s.indexOf('.') < 0 && s.indexOf('e') < 0) s += '.0';
  return s;
}

export function strRepr(s) {
  let q = "'";
  if (s.indexOf("'") >= 0 && s.indexOf('"') < 0) q = '"';
  let out = q;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const code = s.charCodeAt(i);
    if (c === q || c === '\\') out += '\\' + c;
    else if (c === '\n') out += '\\n';
    else if (c === '\t') out += '\\t';
    else if (c === '\r') out += '\\r';
    else if (code < 32 || code === 127) out += '\\x' + code.toString(16).padStart(2, '0');
    else out += c;
  }
  return out + q;
}

export function pyRepr(v, seen) {
  switch (typeof v) {
    case 'string': return strRepr(v);
    case 'number': return String(v);
    case 'bigint': return v.toString();
    case 'boolean': return v ? 'True' : 'False';
  }
  if (v === null || v === undefined) return 'None';
  if (v instanceof PyFloat) return floatRepr(v.v);
  if (v.viewKind) return v.pyRepr();
  if (v instanceof PyList || v instanceof PyTuple || v instanceof PyDict || v instanceof PySet) {
    seen = seen || new Set();
    if (seen.has(v)) return v instanceof PyList ? '[...]' : v instanceof PyDict ? '{...}' : '(...)';
    seen.add(v);
    let r;
    if (v instanceof PyList) r = '[' + v.items.map((x) => pyRepr(x, seen)).join(', ') + ']';
    else if (v instanceof PyTuple) {
      r = v.items.length === 1 ? '(' + pyRepr(v.items[0], seen) + ',)' : '(' + v.items.map((x) => pyRepr(x, seen)).join(', ') + ')';
    } else if (v instanceof PyDict) {
      r = '{' + v.entries().map(([k, x]) => pyRepr(k, seen) + ': ' + pyRepr(x, seen)).join(', ') + '}';
    } else {
      const items = v.values().map((x) => pyRepr(x, seen)).join(', ');
      if (v.frozen) r = v.size ? 'frozenset({' + items + '})' : 'frozenset()';
      else r = v.size ? '{' + items + '}' : 'set()';
    }
    seen.delete(v);
    return r;
  }
  if (v instanceof PyRange) {
    return v.step === 1 ? `range(${v.start}, ${v.stop})` : `range(${v.start}, ${v.stop}, ${v.step})`;
  }
  if (v instanceof PyFunction) return `<function ${v.name}>`;
  if (v instanceof PyBuiltin) return `<built-in function ${v.name}>`;
  if (v instanceof PyBoundMethod) return `<built-in method ${v.fn.name} of ${typeName(v.self)} object>`;
  if (v instanceof PyModule) return `<module '${v.name}'>`;
  if (v instanceof PyType) return `<class '${v.name}'>`;
  if (v instanceof PyException) {
    return v.type.name + '(' + v.args.map((x) => pyRepr(x)).join(', ') + ')';
  }
  if (v instanceof PySlice) return `slice(${pyRepr(v.start)}, ${pyRepr(v.stop)}, ${pyRepr(v.step)})`;
  if (v instanceof PyIterator) return `<${v.kind} object>`;
  if (v && v.pyRepr) return v.pyRepr();
  return '<object>';
}

export function pyStr(v) {
  if (typeof v === 'string') return v;
  if (v instanceof PyException) return v.message;
  return pyRepr(v);
}

// ------------------------------------------------------------------ định dạng số (format spec)
// [[fill]align][sign][#][0][width][,|_][.precision][type]
const SPEC_RE = /^(?:(.)?([<>=^]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/s;

export function roundHalfEvenFixed(x, digits) {
  // toFixed của JS làm tròn đúng theo giá trị nhị phân thật, chỉ khác Python khi
  // giá trị nằm ĐÚNG điểm giữa (vd 0.125 -> 2 chữ số): Python chọn chữ số chẵn.
  const s = x.toFixed(digits);
  if (!Number.isFinite(x) || Math.abs(x) >= 1e21) return s;
  const ext = x.toFixed(Math.min(100, digits + 50)); // khai triển thập phân chính xác
  const dot = ext.indexOf('.');
  if (dot < 0) return s;
  const tail = ext.slice(dot + 1 + digits);
  if (!/^50*$/.test(tail)) return s;
  const truncated = ext.slice(0, digits > 0 ? dot + 1 + digits : dot);
  const last = truncated.charCodeAt(truncated.length - 1) - 48;
  return last % 2 === 0 ? truncated : s;
}

function groupDigits(intPart, sep) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

export class FormatError extends Error {}

export function formatSpec(v, spec) {
  if (spec === '' || spec == null) return pyStr(v);
  const m = SPEC_RE.exec(spec);
  if (!m) throw new FormatError('Invalid format specifier');
  let [, fill, align, sign, alt, zero, width, grouping, precision, type] = m;
  fill = fill || (zero && !align ? '0' : ' ');
  if (zero && !align) align = '=';
  const w = width ? parseInt(width, 10) : 0;
  const prec = precision !== undefined ? parseInt(precision, 10) : undefined;
  let body;
  let isNum = isNumber(v);
  if (typeof v === 'string') {
    if (type && type !== 's') throw new FormatError(`Unknown format code '${type}' for object of type 'str'`);
    body = prec !== undefined ? v.slice(0, prec) : v;
    align = align || '<';
    isNum = false;
  } else if (isNum) {
    const isFloatVal = v instanceof PyFloat;
    let t = type;
    if (!t) t = isFloatVal ? (prec !== undefined ? 'g' : 'r') : 'd';
    if ((t === 'd' || t === 'b' || t === 'o' || t === 'x' || t === 'X' || t === 'c') && isFloatVal) {
      throw new FormatError(`Unknown format code '${t}' for object of type 'float'`);
    }
    const num = toJsNumber(v);
    const neg = num < 0 || Object.is(num, -0) || (typeof v === 'bigint' && v < 0n);
    let digits;
    const absBig = typeof v === 'bigint' ? (v < 0n ? -v : v) : null;
    const an = Math.abs(num);
    switch (t) {
      case 'd': case 'n': digits = absBig !== null ? absBig.toString() : String(Math.trunc(an)); break;
      case 'b': digits = absBig !== null ? absBig.toString(2) : an.toString(2); if (alt) digits = '0b' + digits; break;
      case 'o': digits = absBig !== null ? absBig.toString(8) : an.toString(8); if (alt) digits = '0o' + digits; break;
      case 'x': digits = absBig !== null ? absBig.toString(16) : an.toString(16); if (alt) digits = '0x' + digits; break;
      case 'X': digits = (absBig !== null ? absBig.toString(16) : an.toString(16)).toUpperCase(); if (alt) digits = '0X' + digits; break;
      case 'c': return String.fromCodePoint(num);
      case 'f': case 'F':
        digits = Number.isFinite(an) ? roundHalfEvenFixed(an, prec === undefined ? 6 : prec) : (an === Infinity ? 'inf' : 'nan');
        if (t === 'F') digits = digits.toUpperCase();
        break;
      case '%':
        digits = roundHalfEvenFixed(an * 100, prec === undefined ? 6 : prec) + '%';
        break;
      case 'e': case 'E': {
        digits = an.toExponential(prec === undefined ? 6 : prec);
        digits = digits.replace(/e([+-])(\d)$/, 'e$10$2');
        if (t === 'E') digits = digits.toUpperCase();
        break;
      }
      case 'g': case 'G': {
        const p = prec === undefined ? 6 : (prec === 0 ? 1 : prec);
        if (an === 0) digits = '0';
        else if (!Number.isFinite(an)) digits = an === Infinity ? 'inf' : 'nan';
        else {
          const e2 = parseInt(an.toExponential(p - 1).split('e')[1], 10);
          if (e2 >= -4 && e2 < p) {
            digits = an.toFixed(Math.max(0, p - 1 - e2));
            if (!alt && digits.indexOf('.') >= 0) digits = digits.replace(/\.?0+$/, '');
          } else {
            digits = an.toExponential(p - 1);
            if (!alt) digits = digits.replace(/\.?0+e/, 'e');
            digits = digits.replace(/e([+-])(\d)$/, 'e$10$2');
          }
        }
        if (t === 'G') digits = digits.toUpperCase();
        break;
      }
      case 'r': digits = floatRepr(an); break;
      case 's': throw new FormatError(`Unknown format code 's' for object of type '${typeName(v)}'`);
      default: digits = String(an);
    }
    if (grouping && /^[\d]/.test(digits)) {
      const k = digits.search(/[^\d]/);
      const ip = k < 0 ? digits : digits.slice(0, k);
      digits = groupDigits(ip, grouping) + (k < 0 ? '' : digits.slice(k));
    }
    const signStr = neg && !(digits === '0' && t !== 'r' && num === 0 && !Object.is(num, -0)) ? '-' : (sign === '+' ? '+' : sign === ' ' ? ' ' : '');
    align = align || '>';
    if (align === '=') {
      const pad = Math.max(0, w - signStr.length - digits.length);
      return signStr + fill.repeat(pad) + digits;
    }
    body = signStr + digits;
  } else {
    body = pyStr(v);
    align = align || '<';
  }
  if (body.length >= w) return body;
  const pad = w - body.length;
  if (align === '<') return body + fill.repeat(pad);
  if (align === '>' || align === '=') return fill.repeat(pad) + body;
  const left = Math.floor(pad / 2);
  return fill.repeat(left) + body + fill.repeat(pad - left);
}
