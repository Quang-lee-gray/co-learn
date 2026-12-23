// Phép toán, chỉ số, lặp và thuộc tính cho các giá trị Python.
import {
  PyFloat, PyList, PyTuple, PyDict, PySet, PyRange, PySlice, PyIterator, STOP, PyModule,
  PyBuiltin, PyBoundMethod, PyFunction, PyType, PyException,
  pyEq, pyRepr, pyStr, pyBool, typeName, toJsNumber, normBig, isNumber, isInt, hashKey,
  formatSpec, FormatError, floatRepr,
} from './objects.js';
import {
  pyErr, TypeError_, ValueError, ZeroDivisionError, OverflowError, IndexError, KeyError,
  AttributeError, MemoryError,
} from './types.js';
import { suggest } from './errors.js';

const ADD = 0, SUB = 1, MUL = 2, TDIV = 3, FDIV = 4, MOD = 5, POW = 6, LSH = 7, RSH = 8, AND = 9, OR = 10, XOR = 11, MATMUL = 12;
const OP_SYMBOLS = ['+', '-', '*', '/', '//', '%', '**', '<<', '>>', '&', '|', '^', '@'];
const MAX_SEQ = 10_000_000;

function zeroDiv(msg) { return pyErr(ZeroDivisionError, msg, 'zero_division', {}); }

function badOperand(op, a, b) {
  return pyErr(TypeError_, `unsupported operand type(s) for ${OP_SYMBOLS[op]}: '${typeName(a)}' and '${typeName(b)}'`,
    'bad_operand', { op: OP_SYMBOLS[op], left: typeName(a), right: typeName(b) });
}

function checkBigSize(bits) {
  if (bits > 200000) throw pyErr(OverflowError, 'integer too large', 'int_too_large', {});
}

function intBinary(op, a, b) {
  if (typeof a === 'boolean') a = a ? 1 : 0;
  if (typeof b === 'boolean') b = b ? 1 : 0;
  if (typeof a === 'number' && typeof b === 'number') {
    let r;
    switch (op) {
      case ADD: r = a + b; return Number.isSafeInteger(r) ? r : normBig(BigInt(a) + BigInt(b));
      case SUB: r = a - b; return Number.isSafeInteger(r) ? r : normBig(BigInt(a) - BigInt(b));
      case MUL: r = a * b; return Number.isSafeInteger(r) ? (r === 0 ? 0 : r) : normBig(BigInt(a) * BigInt(b));
      case TDIV: if (b === 0) throw zeroDiv('division by zero'); return new PyFloat(a / b);
      case FDIV: if (b === 0) throw zeroDiv('integer division or modulo by zero'); r = Math.floor(a / b); return r === 0 ? 0 : r;
      case MOD:
        if (b === 0) throw zeroDiv('integer division or modulo by zero');
        r = a % b;
        if (r !== 0 && (r < 0) !== (b < 0)) r += b;
        return r === 0 ? 0 : r;
      case POW:
        if (b < 0) {
          if (a === 0) throw zeroDiv('0.0 cannot be raised to a negative power');
          return new PyFloat(Math.pow(a, b));
        }
        r = Math.pow(a, b);
        if (Number.isSafeInteger(r)) return r;
        checkBigSize(b * Math.log2(Math.abs(a) || 1));
        return normBig(BigInt(a) ** BigInt(b));
      case LSH:
        if (b < 0) throw pyErr(ValueError, 'negative shift count', 'negative_shift', {});
        checkBigSize(b);
        return normBig(BigInt(a) << BigInt(b));
      case RSH:
        if (b < 0) throw pyErr(ValueError, 'negative shift count', 'negative_shift', {});
        return normBig(BigInt(a) >> BigInt(b));
      case AND: case OR: case XOR:
        if (a >= -2147483648 && a <= 2147483647 && b >= -2147483648 && b <= 2147483647) {
          return op === AND ? (a & b) : op === OR ? (a | b) : (a ^ b);
        }
        break;
      case MATMUL: return undefined;
    }
  }
  const A = BigInt(a), B = BigInt(b);
  switch (op) {
    case ADD: return normBig(A + B);
    case SUB: return normBig(A - B);
    case MUL: return normBig(A * B);
    case TDIV: if (B === 0n) throw zeroDiv('division by zero'); return new PyFloat(Number(A) / Number(B));
    case FDIV: {
      if (B === 0n) throw zeroDiv('integer division or modulo by zero');
      let q = A / B;
      if (A % B !== 0n && ((A < 0n) !== (B < 0n))) q -= 1n;
      return normBig(q);
    }
    case MOD: {
      if (B === 0n) throw zeroDiv('integer division or modulo by zero');
      let r = A % B;
      if (r !== 0n && ((r < 0n) !== (B < 0n))) r += B;
      return normBig(r);
    }
    case POW:
      if (B < 0n) return new PyFloat(Math.pow(Number(A), Number(B)));
      checkBigSize(Number(B) * Math.max(1, A.toString(2).length));
      return normBig(A ** B);
    case LSH:
      if (B < 0n) throw pyErr(ValueError, 'negative shift count', 'negative_shift', {});
      checkBigSize(Number(B));
      return normBig(A << B);
    case RSH:
      if (B < 0n) throw pyErr(ValueError, 'negative shift count', 'negative_shift', {});
      return normBig(A >> B);
    case AND: return normBig(A & B);
    case OR: return normBig(A | B);
    case XOR: return normBig(A ^ B);
  }
  return undefined;
}

function floatBinary(op, x, y) {
  let r;
  switch (op) {
    case ADD: return new PyFloat(x + y);
    case SUB: return new PyFloat(x - y);
    case MUL: return new PyFloat(x * y);
    case TDIV: if (y === 0) throw zeroDiv('float division by zero'); return new PyFloat(x / y);
    case FDIV: if (y === 0) throw zeroDiv('float floor division by zero'); return new PyFloat(Math.floor(x / y));
    case MOD:
      if (y === 0) throw zeroDiv('float modulo');
      r = x % y;
      if (r !== 0 && (r < 0) !== (y < 0)) r += y;
      else if (r === 0) r = y < 0 ? -0 : 0;
      return new PyFloat(r);
    case POW:
      if (x === 0 && y < 0) throw zeroDiv('0.0 cannot be raised to a negative power');
      if (x < 0 && !Number.isInteger(y)) throw pyErr(ValueError, 'math domain error', 'complex_result', {});
      r = Math.pow(x, y);
      if (!Number.isFinite(r) && Number.isFinite(x) && Number.isFinite(y)) {
        throw pyErr(OverflowError, '(34, \'Numerical result out of range\')', 'float_overflow', {});
      }
      return new PyFloat(r);
  }
  return undefined;
}

export function binaryOp(op, a, b) {
  // đường nhanh: số nguyên nhỏ
  if (typeof a === 'number' && typeof b === 'number') {
    if (op === ADD) { const r = a + b; if (Number.isSafeInteger(r)) return r; }
    else if (op === SUB) { const r = a - b; if (Number.isSafeInteger(r)) return r; }
    const r = intBinary(op, a, b);
    if (r !== undefined) return r;
    throw badOperand(op, a, b);
  }
  if (isNumber(a) && isNumber(b)) {
    if (a instanceof PyFloat || b instanceof PyFloat) {
      const r = floatBinary(op, toJsNumber(a), toJsNumber(b));
      if (r !== undefined) return r;
      throw badOperand(op, a, b);
    }
    const r = intBinary(op, a, b);
    if (r !== undefined) return r;
    throw badOperand(op, a, b);
  }
  const ta = typeof a;
  if (ta === 'string') {
    if (op === ADD && typeof b === 'string') {
      if (a.length + b.length > MAX_SEQ) throw pyErr(MemoryError, '', 'too_big', {});
      return a + b;
    }
    if (op === MUL && isInt(b)) return repeatStr(a, b);
    if (op === MOD) return percentFormat(a, b);
    throw badOperand(op, a, b);
  }
  if (op === MUL && typeof b === 'string' && isInt(a)) return repeatStr(b, a);
  if (a instanceof PyList) {
    if (op === ADD && b instanceof PyList) return new PyList(a.items.concat(b.items));
    if (op === MUL && isInt(b)) return new PyList(repeatArr(a.items, b));
    throw badOperand(op, a, b);
  }
  if (a instanceof PyTuple) {
    if (op === ADD && b instanceof PyTuple) return new PyTuple(a.items.concat(b.items));
    if (op === MUL && isInt(b)) return new PyTuple(repeatArr(a.items, b));
    throw badOperand(op, a, b);
  }
  if (op === MUL && isInt(a) && (b instanceof PyList || b instanceof PyTuple)) {
    const items = repeatArr(b.items, a);
    return b instanceof PyList ? new PyList(items) : new PyTuple(items);
  }
  if (a instanceof PySet && b instanceof PySet) {
    const out = new PySet(a.frozen);
    switch (op) {
      case OR: for (const v of a.values()) out.add(v); for (const v of b.values()) out.add(v); return out;
      case AND: for (const v of a.values()) if (b.has(v)) out.add(v); return out;
      case SUB: for (const v of a.values()) if (!b.has(v)) out.add(v); return out;
      case XOR:
        for (const v of a.values()) if (!b.has(v)) out.add(v);
        for (const v of b.values()) if (!a.has(v)) out.add(v);
        return out;
    }
  }
  if (a instanceof PyDict && b instanceof PyDict && op === OR) {
    const out = new PyDict();
    for (const [k, v] of a.entries()) out.setItem(k, v);
    for (const [k, v] of b.entries()) out.setItem(k, v);
    return out;
  }
  throw badOperand(op, a, b);
}

export function inplaceOp(op, a, b) {
  if (a instanceof PyList) {
    if (op === ADD) {
      const items = iterToArray(b);
      for (const x of items) a.items.push(x);
      return a;
    }
    if (op === MUL && isInt(b)) {
      const r = repeatArr(a.items, b);
      a.items.length = 0;
      for (const x of r) a.items.push(x);
      return a;
    }
  }
  if (a instanceof PySet && b instanceof PySet && !a.frozen) {
    switch (op) {
      case OR: for (const v of b.values()) a.add(v); return a;
      case AND: for (const v of a.values()) if (!b.has(v)) a.delete(v); return a;
      case SUB: for (const v of b.values()) a.delete(v); return a;
    }
  }
  if (a instanceof PyDict && b instanceof PyDict && op === OR) {
    for (const [k, v] of b.entries()) a.setItem(k, v);
    return a;
  }
  return binaryOp(op, a, b);
}

function repeatStr(s, n) {
  n = toJsNumber(n);
  if (n <= 0) return '';
  if (s.length * n > MAX_SEQ) throw pyErr(MemoryError, '', 'too_big', {});
  return s.repeat(n);
}
function repeatArr(arr, n) {
  n = toJsNumber(n);
  if (n <= 0) return [];
  if (arr.length * n > MAX_SEQ) throw pyErr(MemoryError, '', 'too_big', {});
  const out = [];
  for (let i = 0; i < n; i++) for (const x of arr) out.push(x);
  return out;
}

export function unaryOp(op, v) {
  switch (op) {
    case 0: // -
      if (typeof v === 'number') return v === 0 ? 0 : -v;
      if (typeof v === 'boolean') return v ? -1 : 0;
      if (typeof v === 'bigint') return normBig(-v);
      if (v instanceof PyFloat) return new PyFloat(-v.v);
      break;
    case 1: // +
      if (typeof v === 'number' || typeof v === 'bigint') return v;
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (v instanceof PyFloat) return v;
      break;
    case 2: // ~
      if (typeof v === 'number') return Number.isSafeInteger(-v - 1) ? -v - 1 : normBig(~BigInt(v));
      if (typeof v === 'boolean') return v ? -2 : -1;
      if (typeof v === 'bigint') return normBig(~v);
      break;
    case 3: return !pyBool(v);
  }
  const sym = ['-', '+', '~'][op];
  throw pyErr(TypeError_, `bad operand type for unary ${sym}: '${typeName(v)}'`, 'bad_unary', { op: sym, type: typeName(v) });
}

// ------------------------------------------------------------------ so sánh
function orderErr(opSym, a, b) {
  return pyErr(TypeError_, `'${opSym}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`,
    'bad_compare', { op: opSym, left: typeName(a), right: typeName(b) });
}

// op: 0 <, 1 <=, 4 >, 5 >=
export function compareOrder(op, a, b) {
  if (typeof a === 'number' && typeof b === 'number') {
    return op === 0 ? a < b : op === 1 ? a <= b : op === 4 ? a > b : a >= b;
  }
  if (isNumber(a) && isNumber(b)) {
    if ((typeof a === 'bigint' || typeof b === 'bigint') && !(a instanceof PyFloat) && !(b instanceof PyFloat)) {
      const A = BigInt(typeof a === 'bigint' ? a : toJsNumber(a)), B = BigInt(typeof b === 'bigint' ? b : toJsNumber(b));
      return op === 0 ? A < B : op === 1 ? A <= B : op === 4 ? A > B : A >= B;
    }
    const x = toJsNumber(a), y = toJsNumber(b);
    return op === 0 ? x < y : op === 1 ? x <= y : op === 4 ? x > y : x >= y;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return op === 0 ? a < b : op === 1 ? a <= b : op === 4 ? a > b : a >= b;
  }
  if ((a instanceof PyList && b instanceof PyList) || (a instanceof PyTuple && b instanceof PyTuple)) {
    const x = a.items, y = b.items;
    const n = Math.min(x.length, y.length);
    for (let i = 0; i < n; i++) {
      if (!pyEq(x[i], y[i])) return compareOrder(op, x[i], y[i]);
    }
    const lx = x.length, ly = y.length;
    return op === 0 ? lx < ly : op === 1 ? lx <= ly : op === 4 ? lx > ly : lx >= ly;
  }
  if (a instanceof PySet && b instanceof PySet) {
    const sub = (p, q) => { for (const h of p.map.keys()) if (!q.map.has(h)) return false; return true; };
    switch (op) {
      case 0: return a.size < b.size && sub(a, b);
      case 1: return sub(a, b);
      case 4: return a.size > b.size && sub(b, a);
      case 5: return sub(b, a);
    }
  }
  throw orderErr(['<', '<=', '', '', '>', '>='][op], a, b);
}

export function compareOp(op, a, b) {
  switch (op) {
    case 2: return a === b || pyEq(a, b);
    case 3: return !(a === b || pyEq(a, b));
    case 6: return contains(b, a);
    case 7: return !contains(b, a);
    case 8: return isSame(a, b);
    case 9: return !isSame(a, b);
    default: return compareOrder(op, a, b);
  }
}

function isSame(a, b) {
  if (a === b) return true;
  if (a instanceof PyFloat && b instanceof PyFloat) return false;
  return false;
}

export function contains(c, item) {
  if (typeof c === 'string') {
    if (typeof item !== 'string') {
      throw pyErr(TypeError_, `'in <string>' requires string as left operand, not ${typeName(item)}`, 'in_string_needs_str', { type: typeName(item) });
    }
    return c.indexOf(item) >= 0;
  }
  if (c instanceof PyList || c instanceof PyTuple) {
    for (const x of c.items) if (x === item || pyEq(x, item)) return true;
    return false;
  }
  if (c instanceof PyDict) { checkHashable(item); return c.hasItem(item); }
  if (c instanceof PySet) { checkHashable(item); return c.has(item); }
  if (c instanceof PyRange) {
    if (isInt(item)) {
      const v = toJsNumber(item);
      const { start, stop, step } = c;
      if (step > 0 ? (v < start || v >= stop) : (v > start || v <= stop)) return false;
      return (v - start) % step === 0;
    }
    if (item instanceof PyFloat) return Number.isInteger(item.v) && contains(c, item.v);
    return false;
  }
  if (c instanceof PyIterator) {
    for (;;) { const v = c.next(); if (v === STOP) return false; if (pyEq(v, item)) return true; }
  }
  throw pyErr(TypeError_, `argument of type '${typeName(c)}' is not iterable`, 'not_iterable', { type: typeName(c) });
}

export function checkHashable(k) {
  if (hashKey(k) === undefined) {
    throw pyErr(TypeError_, `unhashable type: '${typeName(k)}'`, 'unhashable', { type: typeName(k) });
  }
}

// ------------------------------------------------------------------ chỉ số / cắt lát
export function toIndex(v, what) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  throw pyErr(TypeError_, `${what || 'list'} indices must be integers or slices, not ${typeName(v)}`,
    'bad_index_type', { container: what || 'list', type: typeName(v) });
}

function intArg(v, fname) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  throw pyErr(TypeError_, `'${typeName(v)}' object cannot be interpreted as an integer`, 'need_int', { type: typeName(v), func: fname });
}

export function sliceIndices(sl, length) {
  let step = sl.step === null ? 1 : intArg(sl.step, 'slice');
  if (step === 0) throw pyErr(ValueError, 'slice step cannot be zero', 'slice_step_zero', {});
  let start, stop;
  if (sl.start === null) start = step < 0 ? length - 1 : 0;
  else {
    start = intArg(sl.start, 'slice');
    if (start < 0) { start += length; if (start < 0) start = step < 0 ? -1 : 0; }
    else if (start >= length) start = step < 0 ? length - 1 : length;
  }
  if (sl.stop === null) stop = step < 0 ? -1 : length;
  else {
    stop = intArg(sl.stop, 'slice');
    if (stop < 0) { stop += length; if (stop < 0) stop = step < 0 ? -1 : 0; }
    else if (stop >= length) stop = step < 0 ? length - 1 : length;
  }
  return [start, stop, step];
}

function sliceArr(arr, sl) {
  const [start, stop, step] = sliceIndices(sl, arr.length);
  if (step === 1) return arr.slice(start, Math.max(start, stop));
  const out = [];
  if (step > 0) for (let i = start; i < stop; i += step) out.push(arr[i]);
  else for (let i = start; i > stop; i += step) out.push(arr[i]);
  return out;
}

function normIndex(i, len, kind, obj) {
  const idx = i < 0 ? i + len : i;
  if (idx < 0 || idx >= len) {
    throw pyErr(IndexError, `${kind} index out of range`, 'index_out_of_range', { index: i, length: len, kind });
  }
  return idx;
}

export function getItem(obj, key) {
  if (obj instanceof PyList || obj instanceof PyTuple) {
    if (typeof key === 'number') {
      const items = obj.items;
      const idx = key < 0 ? key + items.length : key;
      if (idx >= 0 && idx < items.length) return items[idx];
      throw pyErr(IndexError, `${obj instanceof PyList ? 'list' : 'tuple'} index out of range`, 'index_out_of_range',
        { index: key, length: items.length, kind: obj instanceof PyList ? 'list' : 'tuple' });
    }
    if (key instanceof PySlice) {
      const r = sliceArr(obj.items, key);
      return obj instanceof PyList ? new PyList(r) : new PyTuple(r);
    }
    const kind = obj instanceof PyList ? 'list' : 'tuple';
    return obj.items[normIndex(toIndex(key, kind), obj.items.length, kind)];
  }
  if (obj instanceof PyDict) {
    checkHashable(key);
    const v = obj.getItem(key);
    if (v === undefined) throw pyErr(KeyError, key, 'key_error', { key: pyRepr(key), keys: obj.keys().slice(0, 20).map((k) => pyRepr(k)) });
    return v;
  }
  if (typeof obj === 'string') {
    if (key instanceof PySlice) {
      const [start, stop, step] = sliceIndices(key, obj.length);
      if (step === 1) return obj.slice(start, Math.max(start, stop));
      let out = '';
      if (step > 0) for (let i = start; i < stop; i += step) out += obj[i];
      else for (let i = start; i > stop; i += step) out += obj[i];
      return out;
    }
    return obj[normIndex(toIndex(key, 'string'), obj.length, 'string')];
  }
  if (obj instanceof PyRange) {
    const len = obj.length;
    if (key instanceof PySlice) {
      const [start, stop, step] = sliceIndices(key, len);
      return new PyRange(obj.at(start), obj.at(stop), obj.step * step);
    }
    return obj.at(normIndex(toIndex(key, 'range'), len, 'range'));
  }
  if (obj instanceof PyType && obj.name === 'list') return obj; // list[int] (gợi ý kiểu)
  throw pyErr(TypeError_, `'${typeName(obj)}' object is not subscriptable`, 'not_subscriptable', { type: typeName(obj) });
}

export function setItem(obj, key, value) {
  if (obj instanceof PyList) {
    if (key instanceof PySlice) {
      const items = obj.items;
      const vals = iterToArray(value);
      const [start, stop, step] = sliceIndices(key, items.length);
      if (step === 1) {
        items.splice(start, Math.max(0, stop - start), ...vals);
        return;
      }
      const idxs = [];
      if (step > 0) for (let i = start; i < stop; i += step) idxs.push(i);
      else for (let i = start; i > stop; i += step) idxs.push(i);
      if (idxs.length !== vals.length) {
        throw pyErr(ValueError, `attempt to assign sequence of size ${vals.length} to extended slice of size ${idxs.length}`, 'slice_size', {});
      }
      idxs.forEach((ix, k) => { items[ix] = vals[k]; });
      return;
    }
    const i = toIndex(key, 'list');
    const len = obj.items.length;
    const idx = i < 0 ? i + len : i;
    if (idx < 0 || idx >= len) {
      throw pyErr(IndexError, 'list assignment index out of range', 'index_out_of_range', { index: i, length: len, kind: 'list', assign: true });
    }
    obj.items[idx] = value;
    return;
  }
  if (obj instanceof PyDict) { checkHashable(key); obj.setItem(key, value); return; }
  throw pyErr(TypeError_, `'${typeName(obj)}' object does not support item assignment`, 'no_item_assign', { type: typeName(obj) });
}

export function delItem(obj, key) {
  if (obj instanceof PyList) {
    if (key instanceof PySlice) {
      const [start, stop, step] = sliceIndices(key, obj.items.length);
      if (step === 1) { obj.items.splice(start, Math.max(0, stop - start)); return; }
      const idxs = [];
      if (step > 0) for (let i = start; i < stop; i += step) idxs.push(i);
      else for (let i = start; i > stop; i += step) idxs.push(i);
      idxs.sort((x, y) => y - x).forEach((ix) => obj.items.splice(ix, 1));
      return;
    }
    const idx = normIndex(toIndex(key, 'list'), obj.items.length, 'list');
    obj.items.splice(idx, 1);
    return;
  }
  if (obj instanceof PyDict) {
    checkHashable(key);
    if (!obj.delItem(key)) throw pyErr(KeyError, key, 'key_error', { key: pyRepr(key), keys: [] });
    return;
  }
  throw pyErr(TypeError_, `'${typeName(obj)}' object doesn't support item deletion`, 'no_item_delete', { type: typeName(obj) });
}

// ------------------------------------------------------------------ lặp
export function getIter(v) {
  if (v instanceof PyList || v instanceof PyTuple) {
    let i = 0;
    return new PyIterator(() => (i < v.items.length ? v.items[i++] : STOP), v instanceof PyList ? 'list_iterator' : 'tuple_iterator');
  }
  if (v instanceof PyRange) {
    let cur = v.start;
    const { stop, step } = v;
    if (step > 0) return new PyIterator(() => { if (cur < stop) { const r = cur; cur += step; return r; } return STOP; }, 'range_iterator');
    return new PyIterator(() => { if (cur > stop) { const r = cur; cur += step; return r; } return STOP; }, 'range_iterator');
  }
  if (typeof v === 'string') {
    let i = 0;
    return new PyIterator(() => (i < v.length ? v[i++] : STOP), 'str_iterator');
  }
  if (v instanceof PyDict) {
    const keys = v.keys();
    let i = 0;
    return new PyIterator(() => (i < keys.length ? keys[i++] : STOP), 'dict_keyiterator');
  }
  if (v instanceof PySet) {
    const vals = v.values();
    let i = 0;
    return new PyIterator(() => (i < vals.length ? vals[i++] : STOP), 'set_iterator');
  }
  if (v instanceof PyIterator) return v;
  throw pyErr(TypeError_, `'${typeName(v)}' object is not iterable`, 'not_iterable', { type: typeName(v) });
}

export function iterToArray(v) {
  if (v instanceof PyList || v instanceof PyTuple) return v.items.slice();
  if (typeof v === 'string') return v.split('');
  if (v instanceof PyDict) return v.keys();
  if (v instanceof PySet) return v.values();
  if (v instanceof PyRange) {
    const n = v.length;
    if (n > MAX_SEQ) throw pyErr(MemoryError, '', 'too_big', {});
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = v.start + i * v.step;
    return out;
  }
  const it = getIter(v);
  const out = [];
  for (;;) {
    const x = it.next();
    if (x === STOP) return out;
    out.push(x);
    if (out.length > MAX_SEQ) throw pyErr(MemoryError, '', 'too_big', {});
  }
}

export function pyLen(v) {
  if (typeof v === 'string') return v.length;
  if (v instanceof PyList || v instanceof PyTuple) return v.items.length;
  if (v instanceof PyDict || v instanceof PySet) return v.size;
  if (v instanceof PyRange) return v.length;
  throw pyErr(TypeError_, `object of type '${typeName(v)}' has no len()`, 'no_len', { type: typeName(v) });
}

// ------------------------------------------------------------------ định dạng %
export function percentFormat(fmt, args) {
  let list;
  let dict = null;
  if (args instanceof PyTuple) list = args.items.slice();
  else if (args instanceof PyDict) { dict = args; list = []; }
  else list = [args];
  let ai = 0;
  const re = /%(\([^)]*\))?([-+ #0]*)(\*|\d+)?(?:\.(\*|\d+))?([diouxXeEfFgGcrsa%])/g;
  const out = fmt.replace(re, (m, key, flags, width, prec, type) => {
    if (type === '%') return '%';
    let v;
    if (key) {
      if (!dict) throw pyErr(TypeError_, 'format requires a mapping', 'format_error', {});
      v = dict.getItem(key.slice(1, -1));
      if (v === undefined) throw pyErr(KeyError, key.slice(1, -1), 'key_error', { key: pyRepr(key.slice(1, -1)), keys: [] });
    } else {
      if (width === '*') width = String(toJsNumber(list[ai++]));
      if (prec === '*') prec = String(toJsNumber(list[ai++]));
      if (ai >= list.length) throw pyErr(TypeError_, 'not enough arguments for format string', 'format_args', {});
      v = list[ai++];
    }
    let spec = '';
    if (flags.includes('-')) spec += '<';
    else if (flags.includes('0') && type !== 's' && type !== 'r') spec += '0';
    if (flags.includes('+')) spec = (spec.startsWith('<') ? '<' : '') + '+' + spec.replace('<', '');
    let s;
    if (type === 's') s = pyStr(v);
    else if (type === 'r' || type === 'a') s = pyRepr(v);
    else if (type === 'c') s = typeof v === 'string' ? v : String.fromCodePoint(toJsNumber(v));
    else {
      if (!isNumber(v)) {
        throw pyErr(TypeError_, `%${type} format: a real number is required, not ${typeName(v)}`, 'format_number', { type: typeName(v) });
      }
      let t = type === 'i' || type === 'u' ? 'd' : type;
      let val = v;
      if (t === 'd' || t === 'x' || t === 'X' || t === 'o') val = v instanceof PyFloat ? Math.trunc(v.v) : v;
      else if (!(v instanceof PyFloat)) val = new PyFloat(toJsNumber(v));
      const sign = flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';
      s = formatSpec(val, sign + (prec !== undefined && 'eEfFgG'.includes(t) ? '.' + prec : '') + t);
    }
    if (width) {
      const w = parseInt(width, 10);
      if (s.length < w) {
        if (flags.includes('-')) s = s + ' '.repeat(w - s.length);
        else if (flags.includes('0') && type !== 's' && type !== 'r' && type !== 'c') {
          const neg = s[0] === '-' || s[0] === '+';
          s = (neg ? s[0] : '') + '0'.repeat(w - s.length) + (neg ? s.slice(1) : s);
        } else s = ' '.repeat(w - s.length) + s;
      }
    }
    return s;
  });
  if (!dict && ai < list.length) throw pyErr(TypeError_, 'not all arguments converted during string formatting', 'format_args', {});
  return out;
}

export function formatValue(v, spec) {
  try {
    return formatSpec(v, spec);
  } catch (e) {
    if (e instanceof FormatError) throw pyErr(ValueError, e.message, 'format_error', { spec });
    throw e;
  }
}

// ------------------------------------------------------------------ thuộc tính
// Bảng phương thức được điền trong builtins.js
export const METHODS = { str: {}, list: {}, tuple: {}, dict: {}, set: {}, int: {}, float: {} };

function methodTable(obj) {
  switch (typeof obj) {
    case 'string': return METHODS.str;
    case 'number': case 'bigint': case 'boolean': return METHODS.int;
  }
  if (obj instanceof PyList) return METHODS.list;
  if (obj instanceof PyTuple) return METHODS.tuple;
  if (obj instanceof PyDict) return METHODS.dict;
  if (obj instanceof PySet) return METHODS.set;
  if (obj instanceof PyFloat) return METHODS.float;
  return null;
}

export function getAttr(obj, name) {
  if (obj instanceof PyModule) {
    const v = obj.dict.get(name);
    if (v !== undefined) return v;
    if (name === '__name__') return obj.name;
    const names = [...obj.dict.keys()].filter((k) => !k.startsWith('_'));
    throw pyErr(AttributeError, `module '${obj.name}' has no attribute '${name}'`, 'module_no_attr',
      { module: obj.name, name, suggestion: suggest(name, names) });
  }
  const table = methodTable(obj);
  if (table) {
    const m = table[name];
    if (m) return new PyBoundMethod(obj, m);
    if (obj instanceof PyFloat) {
      if (name === 'real') return obj;
      if (name === 'imag') return new PyFloat(0);
    }
    if (isInt(obj)) {
      if (name === 'real' || name === 'numerator') return typeof obj === 'boolean' ? (obj ? 1 : 0) : obj;
      if (name === 'imag') return 0;
      if (name === 'denominator') return 1;
    }
  }
  if (name === '__name__' && (obj instanceof PyFunction || obj instanceof PyBuiltin || obj instanceof PyType)) return obj.name;
  if (obj instanceof PyType && METHODS[obj.name] && METHODS[obj.name][name]) return METHODS[obj.name][name];
  if (obj instanceof PyException && name === 'args') return new PyTuple(obj.args);
  if (obj && obj.pyGetAttr) {
    const v = obj.pyGetAttr(name);
    if (v !== undefined) return v;
  }
  const candidates = table ? Object.keys(table) : [];
  throw pyErr(AttributeError, `'${typeName(obj)}' object has no attribute '${name}'`, 'no_attr',
    { type: typeName(obj), name, suggestion: suggest(name, candidates) });
}

export function setAttr(obj, name, value) {
  if (obj && obj.pySetAttr && obj.pySetAttr(name, value)) return;
  if (obj instanceof PyModule) {
    throw pyErr(AttributeError, `cannot set attribute '${name}' of module '${obj.name}'`, 'readonly_attr', { type: 'module ' + obj.name, name });
  }
  throw pyErr(AttributeError, `'${typeName(obj)}' object has no attribute '${name}'`, 'readonly_attr', { type: typeName(obj), name });
}

export { floatRepr, pyStr, pyRepr };
