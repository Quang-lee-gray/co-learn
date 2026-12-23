// Hàm dựng sẵn, phương thức của str/list/dict/set và các module math, random, time.
import {
  PyFloat, PyList, PyTuple, PyDict, PySet, PyRange, PySlice, PyFunction, PyBuiltin, PyBoundMethod,
  PyModule, PyType, PyIterator, STOP, PyException,
  pyBool, pyEq, pyRepr, pyStr, typeName, toJsNumber, isInt, isNumber, normBig, hashKey, objId,
  roundHalfEvenFixed, floatRepr,
} from './objects.js';
import {
  METHODS, binaryOp, compareOrder, contains, getIter, iterToArray, pyLen, getAttr, formatValue,
  checkHashable, getItem, sliceIndices,
} from './ops.js';
import {
  T, pyErr, typeOf, isInstance, isSubtype, EXCEPTION_TYPES, TypeError_, ValueError, KeyError,
  IndexError, StopIteration, OverflowError, SystemExit, AttributeError, ZeroDivisionError,
} from './types.js';
import { Suspension } from './vm.js';

const ADD = 0;

// ------------------------------------------------------------------ trợ giúp đối số
function argErr(func, msg, code, params) {
  return pyErr(TypeError_, msg, code, Object.assign({ func }, params));
}

export function checkCount(func, args, min, max) {
  const n = args.length;
  if (n < min || n > max) {
    let msg;
    if (min === max) msg = `${func}() takes exactly ${min} argument${min === 1 ? '' : 's'} (${n} given)`;
    else if (n < min) msg = `${func}() takes at least ${min} argument${min === 1 ? '' : 's'} (${n} given)`;
    else msg = `${func}() takes at most ${max} argument${max === 1 ? '' : 's'} (${n} given)`;
    throw argErr(func, msg, 'builtin_arg_count', { min, max, given: n });
  }
}

function noKw(func, kwargs) {
  if (kwargs && kwargs.size) {
    const k = [...kwargs.keys()][0];
    throw argErr(func, `${func}() got an unexpected keyword argument '${k}'`, 'unexpected_kwarg', { name: k, suggestion: null });
  }
}

function kwGet(kwargs, name, def, func, allowed) {
  if (!kwargs) return def;
  if (allowed) {
    for (const k of kwargs.keys()) {
      if (!allowed.includes(k)) throw argErr(func, `${func}() got an unexpected keyword argument '${k}'`, 'unexpected_kwarg', { name: k, suggestion: null });
    }
  }
  return kwargs.has(name) ? kwargs.get(name) : def;
}

export function needInt(v, func) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  throw pyErr(TypeError_, `'${typeName(v)}' object cannot be interpreted as an integer`, 'need_int', { type: typeName(v), func });
}

export function needNumber(v, func, argName) {
  if (typeof v === 'number') return v;
  if (v instanceof PyFloat) return v.v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return Number(v);
  throw pyErr(TypeError_, `${func}() argument must be a number, not '${typeName(v)}'`, 'need_number',
    { func, type: typeName(v), value: shortRepr(v), arg: argName || '' });
}

function shortRepr(v) {
  const s = pyRepr(v);
  return s.length > 30 ? s.slice(0, 27) + '...' : s;
}

function bi(name, fn, opts) { return new PyBuiltin(name, fn, opts); }

function makeFloat(x) { return new PyFloat(x); }

// trả về int (JS number/bigint) từ số thực, có kiểm tra
function floatToInt(x, func) {
  if (Number.isNaN(x)) throw pyErr(ValueError, 'cannot convert float NaN to integer', 'float_nan_int', { func });
  if (!Number.isFinite(x)) throw pyErr(OverflowError, 'cannot convert float infinity to integer', 'float_inf_int', { func });
  const t = Math.trunc(x);
  return Number.isSafeInteger(t) ? (t === 0 ? 0 : t) : normBig(BigInt(t));
}

// ------------------------------------------------------------------ chuyển kiểu
function parseIntStr(s, base) {
  let t = s.trim().replace(/_/g, (m, i, str) => (i > 0 && /[0-9a-z]/i.test(str[i - 1]) && /[0-9a-z]/i.test(str[i + 1] || '') ? '' : '#'));
  let neg = false;
  if (t[0] === '+' || t[0] === '-') { neg = t[0] === '-'; t = t.slice(1); }
  let b = base;
  if (b === 0 || b === 16 || b === 8 || b === 2) {
    const p = t.slice(0, 2).toLowerCase();
    if ((b === 0 || b === 16) && p === '0x') { b = 16; t = t.slice(2); }
    else if ((b === 0 || b === 8) && p === '0o') { b = 8; t = t.slice(2); }
    else if ((b === 0 || b === 2) && p === '0b') { b = 2; t = t.slice(2); }
    else if (b === 0) b = 10;
  }
  if (!t) return null;
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, b);
  for (const c of t.toLowerCase()) if (!digits.includes(c)) return null;
  let r;
  if (b === 10) r = BigInt(t);
  else {
    r = 0n;
    const B = BigInt(b);
    for (const c of t.toLowerCase()) r = r * B + BigInt(digits.indexOf(c));
  }
  return normBig(neg ? -r : r);
}

T.int.construct = (args, kwargs) => {
  const base = kwGet(kwargs, 'base', args.length > 1 ? args[1] : null, 'int', ['base']);
  if (args.length === 0) return 0;
  const v = args[0];
  if (base !== null) {
    if (typeof v !== 'string') throw pyErr(TypeError_, "int() can't convert non-string with explicit base", 'int_base_nonstr', {});
    const b = needInt(base, 'int');
    const r = parseIntStr(v, b);
    if (r === null) throw pyErr(ValueError, `invalid literal for int() with base ${b}: ${pyRepr(v)}`, 'int_parse', { text: v });
    return r;
  }
  if (typeof v === 'number' || typeof v === 'bigint') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof PyFloat) return floatToInt(v.v, 'int');
  if (typeof v === 'string') {
    const r = parseIntStr(v, 10);
    if (r === null) {
      const f = parseFloatStr(v);
      throw pyErr(ValueError, `invalid literal for int() with base 10: ${pyRepr(v)}`, 'int_parse', { text: v, isFloat: f !== null });
    }
    return r;
  }
  throw pyErr(TypeError_, `int() argument must be a string, a bytes-like object or a real number, not '${typeName(v)}'`, 'int_bad_type', { type: typeName(v) });
};

function parseFloatStr(s) {
  const t = s.trim().toLowerCase().replace(/_/g, '');
  if (/^[+-]?(inf|infinity)$/.test(t)) return t[0] === '-' ? -Infinity : Infinity;
  if (/^[+-]?nan$/.test(t)) return NaN;
  if (!/^[+-]?((\d+\.?\d*)|(\.\d+))(e[+-]?\d+)?$/.test(t)) return null;
  return parseFloat(t);
}

T.float.construct = (args, kwargs) => {
  noKw('float', kwargs);
  checkCount('float', args, 0, 1);
  if (args.length === 0) return makeFloat(0);
  const v = args[0];
  if (v instanceof PyFloat) return v;
  if (isInt(v)) return makeFloat(toJsNumber(v));
  if (typeof v === 'string') {
    const r = parseFloatStr(v);
    if (r === null) throw pyErr(ValueError, `could not convert string to float: ${pyRepr(v)}`, 'float_parse', { text: v });
    return makeFloat(r);
  }
  throw pyErr(TypeError_, `float() argument must be a string or a real number, not '${typeName(v)}'`, 'float_bad_type', { type: typeName(v) });
};

T.str.construct = (args, kwargs) => {
  noKw('str', kwargs);
  checkCount('str', args, 0, 1);
  return args.length ? pyStr(args[0]) : '';
};
T.bool.construct = (args) => { checkCount('bool', args, 0, 1); return args.length ? pyBool(args[0]) : false; };
T.list.construct = (args, kwargs) => { noKw('list', kwargs); checkCount('list', args, 0, 1); return new PyList(args.length ? iterToArray(args[0]) : []); };
T.tuple.construct = (args, kwargs) => { noKw('tuple', kwargs); checkCount('tuple', args, 0, 1); return new PyTuple(args.length ? iterToArray(args[0]) : []); };
T.set.construct = (args) => {
  checkCount('set', args, 0, 1);
  const s = new PySet();
  if (args.length) for (const x of iterToArray(args[0])) { checkHashable(x); s.add(x); }
  return s;
};
T.frozenset.construct = (args) => {
  checkCount('frozenset', args, 0, 1);
  const s = new PySet(true);
  if (args.length) for (const x of iterToArray(args[0])) { checkHashable(x); s.add(x); }
  return s;
};
T.dict.construct = (args, kwargs) => {
  checkCount('dict', args, 0, 1);
  const d = new PyDict();
  if (args.length) dictUpdate(d, args[0]);
  if (kwargs) for (const [k, v] of kwargs) d.setItem(k, v);
  return d;
};
function dictUpdate(d, src) {
  if (src instanceof PyDict) { for (const [k, v] of src.entries()) d.setItem(k, v); return; }
  for (const item of iterToArray(src)) {
    const pair = iterToArray(item);
    if (pair.length !== 2) {
      throw pyErr(ValueError, `dictionary update sequence element has length ${pair.length}; 2 is required`, 'dict_pair', {});
    }
    checkHashable(pair[0]);
    d.setItem(pair[0], pair[1]);
  }
}
T.range.construct = (args, kwargs) => {
  noKw('range', kwargs);
  checkCount('range', args, 1, 3);
  const nums = args.map((a) => {
    if (a instanceof PyFloat) throw pyErr(TypeError_, "'float' object cannot be interpreted as an integer", 'range_float', { value: floatRepr(a.v) });
    return needInt(a, 'range');
  });
  let start = 0, stop, step = 1;
  if (nums.length === 1) stop = nums[0];
  else { start = nums[0]; stop = nums[1]; if (nums.length === 3) step = nums[2]; }
  if (step === 0) throw pyErr(ValueError, 'range() arg 3 must not be zero', 'range_step_zero', {});
  return new PyRange(start, stop, step);
};
T.type.construct = (args) => {
  checkCount('type', args, 1, 1);
  return typeOf(args[0]);
};
T.slice.construct = (args) => {
  checkCount('slice', args, 1, 3);
  if (args.length === 1) return new PySlice(null, args[0], null);
  return new PySlice(args[0], args[1], args.length > 2 ? args[2] : null);
};
T.object.construct = () => ({ pyTypeName: 'object', pyRepr: () => '<object object>' });

// ------------------------------------------------------------------ sắp xếp
function lt(a, b) { return compareOrder(0, a, b); }

function sortItems(vm, items, key, reverse) {
  let keyed;
  if (key !== null && key !== undefined) keyed = items.map((x) => [vm.callSync(key, [x]), x]);
  else keyed = items.map((x) => [x, x]);
  const cmp = reverse
    ? (p, q) => (lt(q[0], p[0]) ? -1 : lt(p[0], q[0]) ? 1 : 0)
    : (p, q) => (lt(p[0], q[0]) ? -1 : lt(q[0], p[0]) ? 1 : 0);
  keyed.sort(cmp);
  return keyed.map((p) => p[1]);
}

function minmax(name, args, kwargs, vm, wantMax) {
  const key = kwGet(kwargs, 'key', null, name, ['key', 'default']);
  const hasDefault = kwargs && kwargs.has('default');
  if (args.length === 0) throw argErr(name, `${name} expected at least 1 argument, got 0`, 'builtin_arg_count', { min: 1, max: 99, given: 0 });
  const items = args.length === 1 ? iterToArray(args[0]) : args;
  if (!items.length) {
    if (hasDefault) return kwargs.get('default');
    throw pyErr(ValueError, `${name}() arg is an empty sequence`, 'empty_minmax', { func: name });
  }
  let best = items[0];
  let bestKey = key !== null ? vm.callSync(key, [best]) : best;
  for (let i = 1; i < items.length; i++) {
    const k = key !== null ? vm.callSync(key, [items[i]]) : items[i];
    if (wantMax ? lt(bestKey, k) : lt(k, bestKey)) { best = items[i]; bestKey = k; }
  }
  return best;
}

function pyRound(args) {
  const x = args[0];
  const nd = args.length > 1 ? args[1] : null;
  if (isInt(x)) {
    const v = typeof x === 'boolean' ? (x ? 1 : 0) : x;
    if (nd === null) return v;
    const n = needInt(nd, 'round');
    if (n >= 0) return v;
    const p = Math.pow(10, -n);
    const q = toJsNumber(v) / p;
    const f = Math.floor(q);
    const diff = q - f;
    const r = diff < 0.5 ? f : diff > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1);
    return r * p;
  }
  if (!(x instanceof PyFloat)) throw pyErr(TypeError_, `type ${typeName(x)} doesn't define __round__ method`, 'round_bad_type', { type: typeName(x) });
  const v = x.v;
  if (nd === null) {
    if (!Number.isFinite(v)) {
      throw pyErr(Number.isNaN(v) ? ValueError : OverflowError, 'cannot convert float to integer', 'float_inf_int', { func: 'round' });
    }
    const f = Math.floor(v);
    const diff = v - f;
    const r = diff < 0.5 ? f : diff > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1);
    return Number.isSafeInteger(r) ? (r === 0 ? 0 : r) : normBig(BigInt(r));
  }
  const n = needInt(nd, 'round');
  if (!Number.isFinite(v)) return x;
  if (n >= 0) {
    if (n > 15) return x;
    return makeFloat(parseFloat(roundHalfEvenFixed(v, n)));
  }
  const p = Math.pow(10, -n);
  const q = v / p;
  const f = Math.floor(q);
  const diff = q - f;
  const r = diff < 0.5 ? f : diff > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1);
  return makeFloat(r * p);
}

function pyAbs(v) {
  if (typeof v === 'number') return Math.abs(v);
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'bigint') return v < 0n ? -v : v;
  if (v instanceof PyFloat) return makeFloat(Math.abs(v.v));
  throw pyErr(TypeError_, `bad operand type for abs(): '${typeName(v)}'`, 'bad_unary', { op: 'abs', type: typeName(v) });
}

function pySum(args, kwargs) {
  checkCount('sum', args, 1, 2);
  let total = args.length > 1 ? args[1] : kwGet(kwargs, 'start', 0, 'sum', ['start']);
  if (typeof total === 'string') throw pyErr(TypeError_, "sum() can't sum strings [use ''.join(seq) instead]", 'sum_strings', {});
  const items = iterToArray(args[0]);
  let i = 0;
  // Giống CPython 3.12+: cộng số nguyên bình thường; khi gặp số thực thì chuyển sang
  // phép cộng bù sai số Neumaier (sum([0.1] * 10) == 1.0).
  for (; i < items.length; i++) {
    const x = items[i];
    if (typeof x === 'string') throw pyErr(TypeError_, "unsupported operand type(s) for +: 'int' and 'str'", 'sum_strings', {});
    total = binaryOp(ADD, total, x);
    if (total instanceof PyFloat) { i++; break; }
  }
  if (total instanceof PyFloat) {
    let f = total.v, c = 0;
    for (; i < items.length; i++) {
      const x = items[i];
      if (x instanceof PyFloat) {
        const t = f + x.v;
        if (Math.abs(f) >= Math.abs(x.v)) c += (f - t) + x.v; else c += (x.v - t) + f;
        f = t;
      } else if (typeof x === 'number' || typeof x === 'boolean') {
        f += toJsNumber(x);
      } else {
        if (c && Number.isFinite(c)) f += c;
        let r = new PyFloat(f);
        for (; i < items.length; i++) r = binaryOp(ADD, r, items[i]);
        return r;
      }
    }
    if (c && Number.isFinite(c)) f += c;
    return new PyFloat(f);
  }
  return total;
}

function chainIter(arr) {
  let i = 0;
  return () => (i < arr.length ? arr[i++] : STOP);
}

// ------------------------------------------------------------------ hàm dựng sẵn
export function makeBuiltins() {
  const B = new Map();
  const def = (name, fn) => B.set(name, bi(name, fn));

  def('print', (args, kwargs, vm) => {
    let sep = ' ', end = '\n';
    if (kwargs) {
      for (const k of kwargs.keys()) {
        if (!['sep', 'end', 'file', 'flush'].includes(k)) {
          throw argErr('print', `'${k}' is an invalid keyword argument for print()`, 'unexpected_kwarg', { name: k, suggestion: null });
        }
      }
      if (kwargs.has('sep') && kwargs.get('sep') !== null) sep = needStr(kwargs.get('sep'), 'sep');
      if (kwargs.has('end') && kwargs.get('end') !== null) end = needStr(kwargs.get('end'), 'end');
    }
    const text = args.map(pyStr).join(sep) + end;
    vm.steps += 20 + (text.length >> 4);
    vm.write(text);
    return null;
  });
  def('input', (args, kwargs, vm) => {
    checkCount('input', args, 0, 1);
    const prompt = args.length ? pyStr(args[0]) : '';
    if (vm.host.input) return vm.host.input(prompt);
    vm.write(prompt);
    return '';
  });
  def('len', (args, kwargs) => { noKw('len', kwargs); checkCount('len', args, 1, 1); return pyLen(args[0]); });
  def('abs', (args) => { checkCount('abs', args, 1, 1); return pyAbs(args[0]); });
  def('round', (args, kwargs) => {
    if (kwargs && kwargs.has('ndigits')) args = [args[0], kwargs.get('ndigits')];
    checkCount('round', args, 1, 2);
    return pyRound(args);
  });
  def('min', (args, kwargs, vm) => minmax('min', args, kwargs, vm, false));
  def('max', (args, kwargs, vm) => minmax('max', args, kwargs, vm, true));
  def('sum', (args, kwargs) => pySum(args, kwargs));
  def('sorted', (args, kwargs, vm) => {
    checkCount('sorted', args, 1, 1);
    const key = kwGet(kwargs, 'key', null, 'sorted', ['key', 'reverse']);
    const reverse = pyBool(kwGet(kwargs, 'reverse', false));
    return new PyList(sortItems(vm, iterToArray(args[0]), key, reverse));
  });
  def('reversed', (args) => {
    checkCount('reversed', args, 1, 1);
    const v = args[0];
    if (v instanceof PyDict || v instanceof PySet || v instanceof PyIterator) {
      if (!(v instanceof PyDict)) throw pyErr(TypeError_, `'${typeName(v)}' object is not reversible`, 'not_reversible', { type: typeName(v) });
    }
    const arr = iterToArray(v).reverse();
    return new PyIterator(chainIter(arr), 'reversed');
  });
  def('enumerate', (args, kwargs) => {
    checkCount('enumerate', args, 1, 2);
    let n = needInt(args.length > 1 ? args[1] : kwGet(kwargs, 'start', 0, 'enumerate', ['start']), 'enumerate');
    const it = getIter(args[0]);
    return new PyIterator(() => { const v = it.next(); if (v === STOP) return STOP; return new PyTuple([n++, v]); }, 'enumerate');
  });
  def('zip', (args) => {
    const its = args.map(getIter);
    return new PyIterator(() => {
      if (!its.length) return STOP;
      const out = [];
      for (const it of its) { const v = it.next(); if (v === STOP) return STOP; out.push(v); }
      return new PyTuple(out);
    }, 'zip');
  });
  def('map', (args, kwargs, vm) => {
    if (args.length < 2) throw argErr('map', 'map() must have at least two arguments.', 'builtin_arg_count', { min: 2, max: 99, given: args.length });
    const fn = args[0];
    const its = args.slice(1).map(getIter);
    return new PyIterator(() => {
      const vals = [];
      for (const it of its) { const v = it.next(); if (v === STOP) return STOP; vals.push(v); }
      return vm.callSync(fn, vals);
    }, 'map');
  });
  def('filter', (args, kwargs, vm) => {
    checkCount('filter', args, 2, 2);
    const fn = args[0];
    const it = getIter(args[1]);
    return new PyIterator(() => {
      for (;;) {
        const v = it.next();
        if (v === STOP) return STOP;
        if (pyBool(fn === null ? v : vm.callSync(fn, [v]))) return v;
      }
    }, 'filter');
  });
  def('any', (args) => { checkCount('any', args, 1, 1); const it = getIter(args[0]); for (;;) { const v = it.next(); if (v === STOP) return false; if (pyBool(v)) return true; } });
  def('all', (args) => { checkCount('all', args, 1, 1); const it = getIter(args[0]); for (;;) { const v = it.next(); if (v === STOP) return true; if (!pyBool(v)) return false; } });
  def('isinstance', (args) => {
    checkCount('isinstance', args, 2, 2);
    const check = (t) => {
      if (t instanceof PyTuple) return t.items.some(check);
      if (!(t instanceof PyType)) throw pyErr(TypeError_, 'isinstance() arg 2 must be a type or tuple of types', 'isinstance_type', {});
      return isInstance(args[0], t);
    };
    return check(args[1]);
  });
  def('issubclass', (args) => {
    checkCount('issubclass', args, 2, 2);
    const [a, b] = args;
    if (!(a instanceof PyType)) throw pyErr(TypeError_, 'issubclass() arg 1 must be a class', 'isinstance_type', {});
    const check = (t) => (t instanceof PyTuple ? t.items.some(check) : a === t || (a.isExc && t.isExc && isSubtype(a, t)) || (a === T.bool && t === T.int) || t === T.object);
    return check(b);
  });
  def('callable', (args) => {
    checkCount('callable', args, 1, 1);
    const v = args[0];
    return v instanceof PyFunction || v instanceof PyBuiltin || v instanceof PyBoundMethod || v instanceof PyType;
  });
  def('chr', (args) => {
    checkCount('chr', args, 1, 1);
    const n = needInt(args[0], 'chr');
    if (n < 0 || n > 0x10ffff) throw pyErr(ValueError, 'chr() arg not in range(0x110000)', 'chr_range', {});
    return String.fromCodePoint(n);
  });
  def('ord', (args) => {
    checkCount('ord', args, 1, 1);
    const s = args[0];
    if (typeof s !== 'string') throw pyErr(TypeError_, `ord() expected string of length 1, but ${typeName(s)} found`, 'ord_type', { type: typeName(s) });
    const cps = Array.from(s);
    if (cps.length !== 1) throw pyErr(TypeError_, `ord() expected a character, but string of length ${cps.length} found`, 'ord_len', { length: cps.length });
    return cps[0].codePointAt(0);
  });
  def('hex', (args) => { checkCount('hex', args, 1, 1); return intToBase(args[0], 16, '0x', 'hex'); });
  def('oct', (args) => { checkCount('oct', args, 1, 1); return intToBase(args[0], 8, '0o', 'oct'); });
  def('bin', (args) => { checkCount('bin', args, 1, 1); return intToBase(args[0], 2, '0b', 'bin'); });
  def('divmod', (args) => {
    checkCount('divmod', args, 2, 2);
    return new PyTuple([binaryOp(4, args[0], args[1]), binaryOp(5, args[0], args[1])]);
  });
  def('pow', (args, kwargs) => {
    checkCount('pow', args, 2, 3);
    if (args.length === 3 && args[2] !== null) {
      const [b, e, m] = args.map((a) => BigInt(needInt(a, 'pow')));
      if (m === 0n) throw pyErr(ValueError, 'pow() 3rd argument cannot be 0', 'pow_mod_zero', {});
      if (e < 0n) throw pyErr(ValueError, 'pow() negative exponent not supported here', 'pow_neg_exp', {});
      let result = 1n, base = ((b % m) + m) % m, exp = e;
      while (exp > 0n) { if (exp & 1n) result = (result * base) % m; base = (base * base) % m; exp >>= 1n; }
      if (m < 0n && result > 0n) result += m;
      return normBig(result);
    }
    return binaryOp(6, args[0], args[1]);
  });
  def('hash', (args) => {
    checkCount('hash', args, 1, 1);
    const v = args[0];
    checkHashable(v);
    if (isInt(v)) return toJsNumber(v);
    if (v instanceof PyFloat && Number.isInteger(v.v)) return v.v;
    const s = String(hashKey(v) === v ? objId(v) : pyRepr(v));
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
    return h;
  });
  def('id', (args) => { checkCount('id', args, 1, 1); const v = args[0]; return typeof v === 'object' && v !== null ? 140000000 + objId(v) * 16 : (typeof v === 'number' ? 9000 + v : 1); });
  def('repr', (args) => { checkCount('repr', args, 1, 1); return pyRepr(args[0]); });
  def('ascii', (args) => { checkCount('ascii', args, 1, 1); return pyRepr(args[0]).replace(/[^\x00-\x7f]/g, (c) => { const n = c.charCodeAt(0); return n < 256 ? '\\x' + n.toString(16).padStart(2, '0') : '\\u' + n.toString(16).padStart(4, '0'); }); });
  def('format', (args) => { checkCount('format', args, 1, 2); return formatValue(args[0], args.length > 1 ? needStr(args[1], 'format_spec') : ''); });
  def('iter', (args) => { checkCount('iter', args, 1, 1); return getIter(args[0]); });
  def('next', (args) => {
    checkCount('next', args, 1, 2);
    const it = args[0];
    if (!(it instanceof PyIterator)) throw pyErr(TypeError_, `'${typeName(it)}' object is not an iterator`, 'not_iterator', { type: typeName(it) });
    const v = it.next();
    if (v === STOP) {
      if (args.length > 1) return args[1];
      throw pyErr(StopIteration, null, 'stop_iteration', {});
    }
    return v;
  });
  def('getattr', (args) => {
    checkCount('getattr', args, 2, 3);
    try { return getAttr(args[0], needStr(args[1], 'name')); } catch (e) {
      if (args.length > 2 && e instanceof PyException && e.type === AttributeError) return args[2];
      throw e;
    }
  });
  def('hasattr', (args) => {
    checkCount('hasattr', args, 2, 2);
    try { getAttr(args[0], needStr(args[1], 'name')); return true; } catch (e) {
      if (e instanceof PyException && e.type === AttributeError) return false;
      throw e;
    }
  });
  def('dir', (args) => {
    checkCount('dir', args, 0, 1);
    const v = args[0];
    let names;
    if (v instanceof PyModule) names = [...v.dict.keys()];
    else if (args.length === 0) names = [];
    else {
      const tbl = typeof v === 'string' ? METHODS.str : v instanceof PyList ? METHODS.list : v instanceof PyDict ? METHODS.dict
        : v instanceof PySet ? METHODS.set : v instanceof PyTuple ? METHODS.tuple : v instanceof PyFloat ? METHODS.float : isInt(v) ? METHODS.int : {};
      names = Object.keys(tbl);
    }
    return new PyList(names.sort());
  });
  def('help', (args, kwargs, vm) => {
    vm.write((vm.host.helpText ? vm.host.helpText(args[0]) : 'Help') + '\n');
    return null;
  });
  def('exit', () => { throw pyErr(SystemExit, null, 'system_exit', {}); });
  def('quit', () => { throw pyErr(SystemExit, null, 'system_exit', {}); });

  // các kiểu
  for (const name of ['int', 'float', 'str', 'bool', 'list', 'tuple', 'dict', 'set', 'frozenset', 'range', 'type', 'object', 'slice']) {
    B.set(name, T[name]);
  }
  for (const e of EXCEPTION_TYPES) B.set(e.name, e);
  B.set('None', null);
  B.set('True', true);
  B.set('False', false);
  return B;
}

function needStr(v, what) {
  if (typeof v === 'string') return v;
  throw pyErr(TypeError_, `${what} must be str, not ${typeName(v)}`, 'need_str', { what, type: typeName(v) });
}

function intToBase(v, base, prefix, func) {
  if (!isInt(v)) throw pyErr(TypeError_, `'${typeName(v)}' object cannot be interpreted as an integer`, 'need_int', { type: typeName(v), func });
  const n = typeof v === 'boolean' ? (v ? 1 : 0) : v;
  const neg = typeof n === 'bigint' ? n < 0n : n < 0;
  const abs = typeof n === 'bigint' ? (neg ? -n : n) : Math.abs(n);
  return (neg ? '-' : '') + prefix + abs.toString(base);
}

// ------------------------------------------------------------------ phương thức
function m(table, name, fn) { METHODS[table][name] = bi(name, fn); }

// --- str
function strArg(v, func) {
  if (typeof v !== 'string') {
    throw pyErr(TypeError_, `${func}() argument must be str, not ${typeName(v)}`, 'need_str', { what: func, type: typeName(v) });
  }
  return v;
}
function stripChars(s, chars, left, right) {
  const set = chars === null || chars === undefined ? null : strArg(chars, 'strip');
  const isStripped = (c) => (set === null ? /\s/.test(c) : set.includes(c));
  let a = 0, b = s.length;
  if (left) while (a < b && isStripped(s[a])) a++;
  if (right) while (b > a && isStripped(s[b - 1])) b--;
  return s.slice(a, b);
}

m('str', 'upper', ([s]) => s.toUpperCase());
m('str', 'lower', ([s]) => s.toLowerCase());
m('str', 'casefold', ([s]) => s.toLowerCase());
m('str', 'capitalize', ([s]) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s));
m('str', 'title', ([s]) => s.toLowerCase().replace(/(^|[^\p{L}\p{N}'])(\p{L})/gu, (x, p, c) => p + c.toUpperCase()));
m('str', 'swapcase', ([s]) => [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(''));
m('str', 'strip', ([s, chars]) => stripChars(s, chars, true, true));
m('str', 'lstrip', ([s, chars]) => stripChars(s, chars, true, false));
m('str', 'rstrip', ([s, chars]) => stripChars(s, chars, false, true));
m('str', 'split', (args, kwargs) => {
  const s = args[0];
  let sep = args.length > 1 ? args[1] : kwGet(kwargs, 'sep', null);
  let maxsplit = args.length > 2 ? needInt(args[2], 'split') : needInt(kwGet(kwargs, 'maxsplit', -1), 'split');
  if (sep === null) {
    const parts = [];
    let rest = s.replace(/^\s+/, '');
    while (rest.length) {
      if (maxsplit >= 0 && parts.length === maxsplit) { parts.push(rest); rest = ''; break; }
      const mm = /\s+/.exec(rest);
      if (!mm) { parts.push(rest); rest = ''; break; }
      parts.push(rest.slice(0, mm.index));
      rest = rest.slice(mm.index + mm[0].length);
    }
    return new PyList(parts);
  }
  strArg(sep, 'split');
  if (sep === '') throw pyErr(ValueError, 'empty separator', 'empty_separator', {});
  const out = [];
  let rest = s;
  for (;;) {
    if (maxsplit >= 0 && out.length === maxsplit) { out.push(rest); break; }
    const i = rest.indexOf(sep);
    if (i < 0) { out.push(rest); break; }
    out.push(rest.slice(0, i));
    rest = rest.slice(i + sep.length);
  }
  return new PyList(out);
});
m('str', 'rsplit', (args, kwargs) => {
  const s = args[0];
  const sep = args.length > 1 ? args[1] : kwGet(kwargs, 'sep', null);
  const maxsplit = args.length > 2 ? needInt(args[2], 'rsplit') : needInt(kwGet(kwargs, 'maxsplit', -1), 'rsplit');
  if (maxsplit < 0) return METHODS.str.split.fn([s, sep], null);
  if (sep === null) {
    const words = s.trim().split(/\s+/).filter((w) => w);
    if (words.length <= maxsplit + 1) return new PyList(words);
    const head = s.trim();
    const parts = [];
    let rest = head;
    for (let k = 0; k < maxsplit; k++) {
      const mm = /\s+(\S+)$/.exec(rest);
      if (!mm) break;
      parts.unshift(mm[1]);
      rest = rest.slice(0, mm.index);
    }
    parts.unshift(rest);
    return new PyList(parts);
  }
  const parts = s.split(sep);
  if (parts.length <= maxsplit + 1) return new PyList(parts);
  const keep = parts.length - maxsplit;
  return new PyList([parts.slice(0, keep).join(sep), ...parts.slice(keep)]);
});
m('str', 'splitlines', ([s, keep]) => {
  const parts = s.split(/(\r\n|\r|\n)/);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    const line = parts[i] + (keep && pyBool(keep) && parts[i + 1] ? parts[i + 1] : '');
    if (i === parts.length - 1 && parts[i] === '') break;
    out.push(line);
  }
  return new PyList(out);
});
m('str', 'join', ([s, it]) => {
  const items = iterToArray(it);
  for (let i = 0; i < items.length; i++) {
    if (typeof items[i] !== 'string') {
      throw pyErr(TypeError_, `sequence item ${i}: expected str instance, ${typeName(items[i])} found`, 'join_non_str', { index: i, type: typeName(items[i]) });
    }
  }
  return items.join(s);
});
m('str', 'replace', ([s, a, b, count]) => {
  strArg(a, 'replace'); strArg(b, 'replace');
  let n = count === undefined ? -1 : needInt(count, 'replace');
  if (n < 0) return a === '' ? s.split('').join(b).replace(/^/, b) + (s ? b : '') : s.split(a).join(b);
  let out = '', rest = s;
  while (n-- > 0) {
    const i = rest.indexOf(a);
    if (i < 0) break;
    out += rest.slice(0, i) + b;
    rest = rest.slice(i + a.length);
    if (a === '') { out += rest[0] || ''; rest = rest.slice(1); }
  }
  return out + rest;
});
function subRange(s, start, end) {
  const len = s.length;
  const norm = (v, d) => {
    if (v === undefined || v === null) return d;
    let x = needInt(v, 'find');
    if (x < 0) x = Math.max(0, x + len);
    return Math.min(x, len);
  };
  return [norm(start, 0), norm(end, len)];
}
m('str', 'find', ([s, sub, start, end]) => {
  strArg(sub, 'find');
  const [a, b] = subRange(s, start, end);
  const i = s.slice(0, b).indexOf(sub, a);
  return i;
});
m('str', 'rfind', ([s, sub, start, end]) => {
  strArg(sub, 'rfind');
  const [a, b] = subRange(s, start, end);
  const i = s.slice(0, b).lastIndexOf(sub);
  return i >= a ? i : -1;
});
m('str', 'index', ([s, sub, start, end]) => {
  const i = METHODS.str.find.fn([s, sub, start, end]);
  if (i < 0) throw pyErr(ValueError, 'substring not found', 'substring_not_found', { sub });
  return i;
});
m('str', 'rindex', ([s, sub, start, end]) => {
  const i = METHODS.str.rfind.fn([s, sub, start, end]);
  if (i < 0) throw pyErr(ValueError, 'substring not found', 'substring_not_found', { sub });
  return i;
});
m('str', 'count', ([s, sub, start, end]) => {
  strArg(sub, 'count');
  const [a, b] = subRange(s, start, end);
  const t = s.slice(a, b);
  if (sub === '') return t.length + 1;
  return t.split(sub).length - 1;
});
m('str', 'startswith', ([s, p, start]) => {
  const st = start === undefined ? 0 : needInt(start, 'startswith');
  if (p instanceof PyTuple) return p.items.some((x) => s.startsWith(strArg(x, 'startswith'), st));
  return s.startsWith(strArg(p, 'startswith'), st);
});
m('str', 'endswith', ([s, p]) => {
  if (p instanceof PyTuple) return p.items.some((x) => s.endsWith(strArg(x, 'endswith')));
  return s.endsWith(strArg(p, 'endswith'));
});
m('str', 'isdigit', ([s]) => s.length > 0 && /^\p{Nd}+$/u.test(s));
m('str', 'isdecimal', ([s]) => s.length > 0 && /^\p{Nd}+$/u.test(s));
m('str', 'isnumeric', ([s]) => s.length > 0 && /^\p{N}+$/u.test(s));
m('str', 'isalpha', ([s]) => s.length > 0 && /^[\p{L}\p{M}]+$/u.test(s));
m('str', 'isalnum', ([s]) => s.length > 0 && /^[\p{L}\p{M}\p{N}]+$/u.test(s));
m('str', 'isspace', ([s]) => s.length > 0 && /^\s+$/.test(s));
m('str', 'islower', ([s]) => /\p{Ll}/u.test(s) && !/\p{Lu}/u.test(s));
m('str', 'isupper', ([s]) => /\p{Lu}/u.test(s) && !/\p{Ll}/u.test(s));
m('str', 'istitle', ([s]) => s.length > 0 && s === METHODS.str.title.fn([s]) && /\p{L}/u.test(s));
m('str', 'center', ([s, w, fill]) => {
  const width = needInt(w, 'center'); const f = fill === undefined ? ' ' : strArg(fill, 'center');
  if (s.length >= width) return s;
  const total = width - s.length;
  const left = Math.floor(total / 2) + (total % 2 && width % 2 ? 1 : 0);
  return f.repeat(left) + s + f.repeat(total - left);
});
m('str', 'ljust', ([s, w, fill]) => { const width = needInt(w, 'ljust'); const f = fill === undefined ? ' ' : fill; return s.length >= width ? s : s + f.repeat(width - s.length); });
m('str', 'rjust', ([s, w, fill]) => { const width = needInt(w, 'rjust'); const f = fill === undefined ? ' ' : fill; return s.length >= width ? s : f.repeat(width - s.length) + s; });
m('str', 'zfill', ([s, w]) => {
  const width = needInt(w, 'zfill');
  if (s.length >= width) return s;
  const sign = s[0] === '-' || s[0] === '+' ? s[0] : '';
  return sign + '0'.repeat(width - s.length) + s.slice(sign.length);
});
m('str', 'partition', ([s, sep]) => {
  strArg(sep, 'partition');
  const i = s.indexOf(sep);
  return i < 0 ? new PyTuple([s, '', '']) : new PyTuple([s.slice(0, i), sep, s.slice(i + sep.length)]);
});
m('str', 'rpartition', ([s, sep]) => {
  strArg(sep, 'rpartition');
  const i = s.lastIndexOf(sep);
  return i < 0 ? new PyTuple(['', '', s]) : new PyTuple([s.slice(0, i), sep, s.slice(i + sep.length)]);
});
m('str', 'removeprefix', ([s, p]) => (s.startsWith(strArg(p, 'removeprefix')) ? s.slice(p.length) : s));
m('str', 'removesuffix', ([s, p]) => (p && s.endsWith(strArg(p, 'removesuffix')) ? s.slice(0, s.length - p.length) : s));
m('str', 'format', (args, kwargs) => strFormat(args[0], args.slice(1), kwargs));

export function strFormat(fmt, args, kwargs) {
  let auto = 0;
  let out = '';
  let i = 0;
  while (i < fmt.length) {
    const c = fmt[i];
    if (c === '{') {
      if (fmt[i + 1] === '{') { out += '{'; i += 2; continue; }
      let depth = 1, j = i + 1;
      while (j < fmt.length && depth) { if (fmt[j] === '{') depth++; else if (fmt[j] === '}') depth--; if (depth) j++; }
      if (depth) throw pyErr(ValueError, "Single '{' encountered in format string", 'format_error', {});
      const field = fmt.slice(i + 1, j);
      i = j + 1;
      let conv = null, spec = '';
      let name = field;
      const ci = field.search(/[!:]/);
      if (ci >= 0) {
        name = field.slice(0, ci);
        let rest = field.slice(ci);
        if (rest[0] === '!') { conv = rest[1]; rest = rest.slice(2); }
        if (rest[0] === ':') spec = rest.slice(1);
      }
      spec = spec.replace(/\{([^{}]*)\}/g, (mm, inner) => pyStr(lookupField(inner)));
      let v = lookupField(name);
      if (conv === 'r') v = pyRepr(v); else if (conv === 's') v = pyStr(v);
      out += formatValue(v, spec);
      continue;
    }
    if (c === '}') {
      if (fmt[i + 1] === '}') { out += '}'; i += 2; continue; }
      throw pyErr(ValueError, "Single '}' encountered in format string", 'format_error', {});
    }
    out += c;
    i++;
  }
  return out;

  function lookupField(name) {
    const mm = /^([^.[]*)(.*)$/.exec(name);
    let base = mm[1];
    let v;
    if (base === '') {
      if (auto >= args.length) throw pyErr(IndexError, 'Replacement index out of range for positional args tuple', 'format_index', { index: auto });
      v = args[auto++];
    } else if (/^\d+$/.test(base)) {
      const k = parseInt(base, 10);
      if (k >= args.length) throw pyErr(IndexError, `Replacement index ${k} out of range for positional args tuple`, 'format_index', { index: k });
      v = args[k];
    } else {
      if (!kwargs || !kwargs.has(base)) throw pyErr(KeyError, base, 'key_error', { key: pyRepr(base), keys: [] });
      v = kwargs.get(base);
    }
    let rest = mm[2];
    while (rest) {
      let r;
      if ((r = /^\.([A-Za-z_]\w*)/.exec(rest))) { v = getAttr(v, r[1]); rest = rest.slice(r[0].length); }
      else if ((r = /^\[([^\]]*)\]/.exec(rest))) { v = getItem(v, /^\d+$/.test(r[1]) ? parseInt(r[1], 10) : r[1]); rest = rest.slice(r[0].length); }
      else break;
    }
    return v;
  }
}

// --- list
m('list', 'append', (args, kwargs) => { checkCount('append', args, 2, 2); args[0].items.push(args[1]); return null; });
m('list', 'extend', ([l, it]) => { for (const x of iterToArray(it)) l.items.push(x); return null; });
m('list', 'insert', (args) => {
  checkCount('insert', args, 3, 3);
  const [l, i, x] = args;
  let idx = needInt(i, 'insert');
  const len = l.items.length;
  if (idx < 0) idx = Math.max(0, idx + len);
  if (idx > len) idx = len;
  l.items.splice(idx, 0, x);
  return null;
});
m('list', 'pop', (args) => {
  checkCount('pop', args, 1, 2);
  const l = args[0];
  if (!l.items.length) throw pyErr(IndexError, 'pop from empty list', 'pop_empty', { kind: 'list' });
  let idx = args.length > 1 ? needInt(args[1], 'pop') : l.items.length - 1;
  if (idx < 0) idx += l.items.length;
  if (idx < 0 || idx >= l.items.length) throw pyErr(IndexError, 'pop index out of range', 'index_out_of_range', { index: args[1], length: l.items.length, kind: 'list' });
  return l.items.splice(idx, 1)[0];
});
m('list', 'remove', ([l, x]) => {
  const i = l.items.findIndex((y) => pyEq(y, x));
  if (i < 0) throw pyErr(ValueError, 'list.remove(x): x not in list', 'remove_missing', { value: shortRepr(x) });
  l.items.splice(i, 1);
  return null;
});
m('list', 'index', ([l, x, start, end]) => {
  const a = start === undefined ? 0 : needInt(start, 'index');
  const b = end === undefined ? l.items.length : needInt(end, 'index');
  for (let i = Math.max(0, a < 0 ? a + l.items.length : a); i < Math.min(b < 0 ? b + l.items.length : b, l.items.length); i++) {
    if (pyEq(l.items[i], x)) return i;
  }
  throw pyErr(ValueError, `${shortRepr(x)} is not in list`, 'not_in_list', { value: shortRepr(x) });
});
m('list', 'count', ([l, x]) => l.items.filter((y) => pyEq(y, x)).length);
m('list', 'reverse', ([l]) => { l.items.reverse(); return null; });
m('list', 'clear', ([l]) => { l.items.length = 0; return null; });
m('list', 'copy', ([l]) => new PyList(l.items.slice()));
m('list', 'sort', (args, kwargs, vm) => {
  checkCount('sort', args, 1, 1);
  const l = args[0];
  const key = kwGet(kwargs, 'key', null, 'sort', ['key', 'reverse']);
  const reverse = pyBool(kwGet(kwargs, 'reverse', false));
  const sorted = sortItems(vm, l.items, key, reverse);
  l.items.length = 0;
  for (const x of sorted) l.items.push(x);
  return null;
});

// --- tuple
m('tuple', 'count', ([t, x]) => t.items.filter((y) => pyEq(y, x)).length);
m('tuple', 'index', ([t, x]) => {
  const i = t.items.findIndex((y) => pyEq(y, x));
  if (i < 0) throw pyErr(ValueError, 'tuple.index(x): x not in tuple', 'not_in_list', { value: shortRepr(x) });
  return i;
});

// --- dict
class DictView extends PyList {
  constructor(items, kind) { super(items); this.viewKind = kind; this.pyTypeName = kind; }
  pyRepr() { return this.viewKind + '(' + pyRepr(new PyList(this.items)) + ')'; }
}
m('dict', 'keys', ([d]) => new DictView(d.keys(), 'dict_keys'));
m('dict', 'values', ([d]) => new DictView(d.values(), 'dict_values'));
m('dict', 'items', ([d]) => new DictView(d.entries().map(([k, v]) => new PyTuple([k, v])), 'dict_items'));
m('dict', 'get', (args) => {
  checkCount('get', args, 2, 3);
  checkHashable(args[1]);
  const v = args[0].getItem(args[1]);
  return v === undefined ? (args.length > 2 ? args[2] : null) : v;
});
m('dict', 'pop', (args) => {
  checkCount('pop', args, 2, 3);
  const [d, k] = args;
  checkHashable(k);
  const v = d.getItem(k);
  if (v === undefined) {
    if (args.length > 2) return args[2];
    throw pyErr(KeyError, k, 'key_error', { key: pyRepr(k), keys: d.keys().slice(0, 20).map((x) => pyRepr(x)) });
  }
  d.delItem(k);
  return v;
});
m('dict', 'popitem', ([d]) => {
  const e = d.entries();
  if (!e.length) throw pyErr(KeyError, 'popitem(): dictionary is empty', 'dict_empty', {});
  const [k, v] = e[e.length - 1];
  d.delItem(k);
  return new PyTuple([k, v]);
});
m('dict', 'setdefault', (args) => {
  const [d, k] = args;
  checkHashable(k);
  const v = d.getItem(k);
  if (v !== undefined) return v;
  const dv = args.length > 2 ? args[2] : null;
  d.setItem(k, dv);
  return dv;
});
m('dict', 'update', (args, kwargs) => {
  const d = args[0];
  if (args.length > 1) dictUpdate(d, args[1]);
  if (kwargs) for (const [k, v] of kwargs) d.setItem(k, v);
  return null;
});
m('dict', 'clear', ([d]) => { d.map.clear(); return null; });
m('dict', 'copy', ([d]) => { const n = new PyDict(); for (const [k, v] of d.entries()) n.setItem(k, v); return n; });

// --- set
m('set', 'add', ([s, x]) => { checkHashable(x); s.add(x); return null; });
m('set', 'remove', ([s, x]) => {
  checkHashable(x);
  if (!s.delete(x)) throw pyErr(KeyError, x, 'key_error', { key: pyRepr(x), keys: [] });
  return null;
});
m('set', 'discard', ([s, x]) => { checkHashable(x); s.delete(x); return null; });
m('set', 'pop', ([s]) => {
  const vals = s.values();
  if (!vals.length) throw pyErr(KeyError, 'pop from an empty set', 'pop_empty', { kind: 'set' });
  s.delete(vals[0]);
  return vals[0];
});
m('set', 'clear', ([s]) => { s.map.clear(); return null; });
m('set', 'copy', ([s]) => { const n = new PySet(s.frozen); for (const v of s.values()) n.add(v); return n; });
const toSet = (v) => { if (v instanceof PySet) return v; const s = new PySet(); for (const x of iterToArray(v)) { checkHashable(x); s.add(x); } return s; };
m('set', 'union', ([s, ...others]) => { let r = s; for (const o of others) r = binaryOp(10, r, toSet(o)); return others.length ? r : METHODS.set.copy.fn([s]); });
m('set', 'intersection', ([s, ...others]) => { let r = s; for (const o of others) r = binaryOp(9, r, toSet(o)); return others.length ? r : METHODS.set.copy.fn([s]); });
m('set', 'difference', ([s, ...others]) => { let r = s; for (const o of others) r = binaryOp(1, r, toSet(o)); return others.length ? r : METHODS.set.copy.fn([s]); });
m('set', 'symmetric_difference', ([s, o]) => binaryOp(11, s, toSet(o)));
m('set', 'update', ([s, ...others]) => { for (const o of others) for (const x of iterToArray(o)) { checkHashable(x); s.add(x); } return null; });
m('set', 'issubset', ([s, o]) => compareOrder(1, s, toSet(o)));
m('set', 'issuperset', ([s, o]) => compareOrder(5, s, toSet(o)));
m('set', 'isdisjoint', ([s, o]) => { const t = toSet(o); for (const v of s.values()) if (t.has(v)) return false; return true; });

// --- int / float
m('int', 'bit_length', ([n]) => {
  const v = typeof n === 'boolean' ? (n ? 1 : 0) : n;
  if (typeof v === 'bigint') return (v < 0n ? -v : v).toString(2).length;
  return v === 0 ? 0 : Math.abs(v).toString(2).length;
});
m('int', 'is_integer', () => true);
m('float', 'is_integer', ([x]) => Number.isInteger(x.v));
m('float', 'as_integer_ratio', ([x]) => {
  let v = x.v;
  if (!Number.isFinite(v)) throw pyErr(ValueError, 'cannot convert to integer ratio', 'float_inf_int', { func: 'as_integer_ratio' });
  let den = 1n;
  while (!Number.isInteger(v)) { v *= 2; den *= 2n; }
  let num = BigInt(v);
  const g = (a, b) => { a = a < 0n ? -a : a; while (b) { [a, b] = [b, a % b]; } return a; };
  const d = g(num, den);
  return new PyTuple([normBig(num / d), normBig(den / d)]);
});

// ------------------------------------------------------------------ module math
export function makeMathModule() {
  const d = new Map();
  const num = (v, f) => needNumber(v, 'math.' + f);
  const domain = (f) => pyErr(ValueError, 'math domain error', 'math_domain', { func: f });
  const f1 = (name, fn, check) => d.set(name, bi(name, (args) => {
    checkCount(name, args, 1, 1);
    const x = num(args[0], name);
    if (check && !check(x)) throw domain(name);
    return makeFloat(fn(x));
  }));
  d.set('pi', makeFloat(Math.PI));
  d.set('e', makeFloat(Math.E));
  d.set('tau', makeFloat(2 * Math.PI));
  d.set('inf', makeFloat(Infinity));
  d.set('nan', makeFloat(NaN));
  f1('sqrt', Math.sqrt, (x) => x >= 0);
  f1('exp', Math.exp);
  f1('sin', Math.sin); f1('cos', Math.cos); f1('tan', Math.tan);
  f1('asin', Math.asin, (x) => x >= -1 && x <= 1);
  f1('acos', Math.acos, (x) => x >= -1 && x <= 1);
  f1('atan', Math.atan);
  f1('sinh', Math.sinh); f1('cosh', Math.cosh); f1('tanh', Math.tanh);
  f1('degrees', (x) => x * 180 / Math.PI);
  f1('radians', (x) => x * Math.PI / 180);
  f1('fabs', Math.abs);
  f1('log2', Math.log2, (x) => x > 0);
  f1('log10', Math.log10, (x) => x > 0);
  d.set('log', bi('log', (args) => {
    checkCount('log', args, 1, 2);
    const x = num(args[0], 'log');
    if (x <= 0) throw domain('log');
    if (args.length === 1) return makeFloat(Math.log(x));
    const b = num(args[1], 'log');
    if (b <= 0 || b === 1) throw domain('log');
    return makeFloat(Math.log(x) / Math.log(b));
  }));
  d.set('pow', bi('pow', (args) => {
    checkCount('pow', args, 2, 2);
    const x = num(args[0], 'pow'), y = num(args[1], 'pow');
    if (x < 0 && !Number.isInteger(y)) throw domain('pow');
    if (x === 0 && y < 0) throw domain('pow');
    return makeFloat(Math.pow(x, y));
  }));
  d.set('atan2', bi('atan2', (args) => { checkCount('atan2', args, 2, 2); return makeFloat(Math.atan2(num(args[0], 'atan2'), num(args[1], 'atan2'))); }));
  d.set('hypot', bi('hypot', (args) => makeFloat(Math.hypot(...args.map((a) => num(a, 'hypot'))))));
  d.set('copysign', bi('copysign', (args) => { checkCount('copysign', args, 2, 2); const x = Math.abs(num(args[0], 'copysign')); const y = num(args[1], 'copysign'); return makeFloat(y < 0 || Object.is(y, -0) ? -x : x); }));
  d.set('fmod', bi('fmod', (args) => { checkCount('fmod', args, 2, 2); const y = num(args[1], 'fmod'); if (y === 0) throw domain('fmod'); return makeFloat(num(args[0], 'fmod') % y); }));
  const toIntRes = (name, fn) => d.set(name, bi(name, (args) => {
    checkCount(name, args, 1, 1);
    if (isInt(args[0])) return typeof args[0] === 'boolean' ? (args[0] ? 1 : 0) : args[0];
    return floatToInt(fn(num(args[0], name)), name);
  }));
  toIntRes('floor', Math.floor);
  toIntRes('ceil', Math.ceil);
  toIntRes('trunc', Math.trunc);
  d.set('factorial', bi('factorial', (args) => {
    checkCount('factorial', args, 1, 1);
    if (args[0] instanceof PyFloat) throw pyErr(TypeError_, "'float' object cannot be interpreted as an integer", 'need_int', { type: 'float', func: 'factorial' });
    const n = needInt(args[0], 'factorial');
    if (n < 0) throw pyErr(ValueError, 'factorial() not defined for negative values', 'factorial_negative', {});
    if (n > 5000) throw pyErr(OverflowError, 'factorial() argument should not exceed 5000 here', 'int_too_large', {});
    let r = 1n;
    for (let i = 2n; i <= BigInt(n); i++) r *= i;
    return normBig(r);
  }));
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };
  d.set('gcd', bi('gcd', (args) => normBig(args.map((a) => BigInt(needInt(a, 'gcd'))).reduce((a, b) => gcd(a, b), 0n))));
  d.set('lcm', bi('lcm', (args) => normBig(args.map((a) => BigInt(needInt(a, 'lcm'))).reduce((a, b) => (a === 0n || b === 0n ? 0n : (a * b < 0n ? -(a * b) : a * b) / gcd(a, b)), 1n))));
  d.set('comb', bi('comb', (args) => {
    checkCount('comb', args, 2, 2);
    const n = BigInt(needInt(args[0], 'comb')), k = BigInt(needInt(args[1], 'comb'));
    if (n < 0n || k < 0n) throw pyErr(ValueError, 'must be non-negative', 'math_domain', { func: 'comb' });
    if (k > n) return 0;
    let r = 1n;
    for (let i = 1n; i <= k; i++) r = r * (n - k + i) / i;
    return normBig(r);
  }));
  d.set('perm', bi('perm', (args) => {
    checkCount('perm', args, 1, 2);
    const n = BigInt(needInt(args[0], 'perm'));
    const k = args.length > 1 && args[1] !== null ? BigInt(needInt(args[1], 'perm')) : n;
    if (n < 0n || k < 0n) throw pyErr(ValueError, 'must be non-negative', 'math_domain', { func: 'perm' });
    if (k > n) return 0;
    let r = 1n;
    for (let i = 0n; i < k; i++) r *= (n - i);
    return normBig(r);
  }));
  d.set('isclose', bi('isclose', (args, kwargs) => {
    checkCount('isclose', args, 2, 2);
    const a = num(args[0], 'isclose'), b = num(args[1], 'isclose');
    const rel = kwargs && kwargs.has('rel_tol') ? num(kwargs.get('rel_tol'), 'isclose') : 1e-9;
    const abs = kwargs && kwargs.has('abs_tol') ? num(kwargs.get('abs_tol'), 'isclose') : 0;
    if (a === b) return true;
    return Math.abs(a - b) <= Math.max(rel * Math.max(Math.abs(a), Math.abs(b)), abs);
  }));
  d.set('isfinite', bi('isfinite', (args) => Number.isFinite(num(args[0], 'isfinite'))));
  d.set('isinf', bi('isinf', (args) => { const x = num(args[0], 'isinf'); return x === Infinity || x === -Infinity; }));
  d.set('isnan', bi('isnan', (args) => Number.isNaN(num(args[0], 'isnan'))));
  d.set('fsum', bi('fsum', (args) => makeFloat(iterToArray(args[0]).reduce((s, x) => s + num(x, 'fsum'), 0))));
  d.set('prod', bi('prod', (args) => { let r = 1; for (const x of iterToArray(args[0])) r = binaryOp(2, r, x); return r; }));
  d.set('dist', bi('dist', (args) => {
    checkCount('dist', args, 2, 2);
    const p = iterToArray(args[0]).map((x) => num(x, 'dist')), q = iterToArray(args[1]).map((x) => num(x, 'dist'));
    if (p.length !== q.length) throw pyErr(ValueError, 'both points must have the same number of dimensions', 'math_domain', { func: 'dist' });
    return makeFloat(Math.hypot(...p.map((x, i) => x - q[i])));
  }));
  return new PyModule('math', d);
}

// ------------------------------------------------------------------ module random (có hạt giống)
export class SeededRandom {
  constructor(seed) { this.seed(seed); }
  seed(s) {
    let h = 1779033703 ^ String(s).length;
    const str = String(s);
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    const next = () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
    this.a = next(); this.b = next(); this.c = next(); this.d = next();
    for (let i = 0; i < 12; i++) this.next32();
  }
  next32() { // sfc32
    let { a, b, c, d } = this;
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    this.a = a; this.b = b; this.c = c; this.d = d;
    return t >>> 0;
  }
  random() { // 53 bit
    const hi = this.next32() >>> 5, lo = this.next32() >>> 6;
    return (hi * 67108864 + lo) / 9007199254740992;
  }
  below(n) { return Math.floor(this.random() * n); }
}

export function makeRandomModule(rng) {
  const d = new Map();
  d.set('seed', bi('seed', (args) => { rng.seed(args.length && args[0] !== null ? pyRepr(args[0]) : 'robot'); return null; }));
  d.set('random', bi('random', (args) => { checkCount('random', args, 0, 0); return makeFloat(rng.random()); }));
  d.set('uniform', bi('uniform', (args) => {
    checkCount('uniform', args, 2, 2);
    const a = needNumber(args[0], 'uniform'), b = needNumber(args[1], 'uniform');
    return makeFloat(a + (b - a) * rng.random());
  }));
  d.set('randint', bi('randint', (args) => {
    checkCount('randint', args, 2, 2);
    for (const a of args) if (a instanceof PyFloat) throw pyErr(TypeError_, "'float' object cannot be interpreted as an integer", 'need_int', { type: 'float', func: 'randint' });
    const a = needInt(args[0], 'randint'), b = needInt(args[1], 'randint');
    if (b < a) throw pyErr(ValueError, `empty range in randrange(${a}, ${b + 1})`, 'randint_range', { a, b });
    return a + rng.below(b - a + 1);
  }));
  d.set('randrange', bi('randrange', (args) => {
    checkCount('randrange', args, 1, 3);
    const n = args.map((a) => needInt(a, 'randrange'));
    let start = 0, stop, step = 1;
    if (n.length === 1) stop = n[0]; else { start = n[0]; stop = n[1]; if (n.length > 2) step = n[2]; }
    const r = new PyRange(start, stop, step);
    if (step === 0 || r.length === 0) throw pyErr(ValueError, 'empty range for randrange()', 'randint_range', { a: start, b: stop });
    return r.at(rng.below(r.length));
  }));
  d.set('choice', bi('choice', (args) => {
    checkCount('choice', args, 1, 1);
    const items = iterToArray(args[0]);
    if (!items.length) throw pyErr(IndexError, 'Cannot choose from an empty sequence', 'choice_empty', {});
    return items[rng.below(items.length)];
  }));
  d.set('shuffle', bi('shuffle', (args) => {
    checkCount('shuffle', args, 1, 1);
    const l = args[0];
    if (!(l instanceof PyList)) throw pyErr(TypeError_, `'${typeName(l)}' object does not support item assignment`, 'no_item_assign', { type: typeName(l) });
    const a = l.items;
    for (let i = a.length - 1; i > 0; i--) { const j = rng.below(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return null;
  }));
  d.set('sample', bi('sample', (args) => {
    checkCount('sample', args, 2, 2);
    const pool = iterToArray(args[0]);
    const k = needInt(args[1], 'sample');
    if (k < 0 || k > pool.length) throw pyErr(ValueError, 'Sample larger than population or is negative', 'sample_size', {});
    const out = [];
    for (let i = 0; i < k; i++) out.push(pool.splice(rng.below(pool.length), 1)[0]);
    return new PyList(out);
  }));
  d.set('choices', bi('choices', (args, kwargs) => {
    const pool = iterToArray(args[0]);
    const k = needInt(kwGet(kwargs, 'k', 1), 'choices');
    if (!pool.length) throw pyErr(IndexError, 'Cannot choose from an empty sequence', 'choice_empty', {});
    const out = [];
    for (let i = 0; i < k; i++) out.push(pool[rng.below(pool.length)]);
    return new PyList(out);
  }));
  return new PyModule('random', d);
}

// ------------------------------------------------------------------ module time (thời gian mô phỏng)
export function makeTimeModule(getTime, waitFn) {
  const d = new Map();
  d.set('time', bi('time', () => makeFloat(getTime())));
  d.set('monotonic', bi('monotonic', () => makeFloat(getTime())));
  d.set('perf_counter', bi('perf_counter', () => makeFloat(getTime())));
  d.set('sleep', bi('sleep', (args, kwargs, vm) => {
    checkCount('sleep', args, 1, 1);
    const s = needNumber(args[0], 'time.sleep');
    if (s < 0) throw pyErr(ValueError, 'sleep length must be non-negative', 'negative_wait', {});
    return waitFn(s, vm);
  }));
  return new PyModule('time', d);
}

export { Suspension, makeFloat };
