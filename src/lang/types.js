// Các kiểu dựng sẵn (int, str, list...) và cây ngoại lệ Python.
import {
  PyType, PyException, PyFloat, PyList, PyTuple, PyDict, PySet, PyRange, PyFunction, PyBuiltin,
  PyBoundMethod, PyModule, PyIterator, PySlice,
} from './objects.js';

function excType(name, base) {
  return new PyType(name, { base, isExc: true });
}

export const BaseException = excType('BaseException', null);
export const Exception = excType('Exception', BaseException);
export const KeyboardInterrupt = excType('KeyboardInterrupt', BaseException);
export const SystemExit = excType('SystemExit', BaseException);
export const ArithmeticError = excType('ArithmeticError', Exception);
export const ZeroDivisionError = excType('ZeroDivisionError', ArithmeticError);
export const OverflowError = excType('OverflowError', ArithmeticError);
export const LookupError = excType('LookupError', Exception);
export const IndexError = excType('IndexError', LookupError);
export const KeyError = excType('KeyError', LookupError);
export const ValueError = excType('ValueError', Exception);
export const TypeError_ = excType('TypeError', Exception);
export const NameError = excType('NameError', Exception);
export const UnboundLocalError = excType('UnboundLocalError', NameError);
export const AttributeError = excType('AttributeError', Exception);
export const RuntimeError = excType('RuntimeError', Exception);
export const RecursionError = excType('RecursionError', RuntimeError);
export const NotImplementedError = excType('NotImplementedError', RuntimeError);
export const AssertionError = excType('AssertionError', Exception);
export const ImportError = excType('ImportError', Exception);
export const ModuleNotFoundError = excType('ModuleNotFoundError', ImportError);
export const StopIteration = excType('StopIteration', Exception);
export const MemoryError = excType('MemoryError', Exception);
export const SyntaxError_ = excType('SyntaxError', Exception);
export const IndentationError = excType('IndentationError', SyntaxError_);
export const TimeoutError = excType('TimeoutError', Exception);
export const RobotError = excType('RobotError', Exception);
// input() khi không còn dòng dữ liệu vào (chấm bài bằng bộ test)
export const EOFError = excType('EOFError', Exception);

export const EXCEPTION_TYPES = [
  BaseException, Exception, KeyboardInterrupt, SystemExit, ArithmeticError, ZeroDivisionError,
  OverflowError, LookupError, IndexError, KeyError, ValueError, TypeError_, NameError,
  UnboundLocalError, AttributeError, RuntimeError, RecursionError, NotImplementedError,
  AssertionError, ImportError, ModuleNotFoundError, StopIteration, MemoryError, SyntaxError_,
  IndentationError, TimeoutError, EOFError,
];

export function isSubtype(t, base) {
  for (let x = t; x; x = x.base) if (x === base) return true;
  return false;
}

// Tạo ngoại lệ Python (để throw). code/params dùng cho thông báo thân thiện.
export function pyErr(type, message, code, params) {
  return new PyException(type, message === undefined || message === null ? [] : [message], code, params);
}

// ---- các kiểu thường (hàm construct được gán trong builtins.js)
export const T = {
  object: new PyType('object', { check: () => true }),
  int: new PyType('int', { check: (v) => typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean' }),
  float: new PyType('float', { check: (v) => v instanceof PyFloat }),
  bool: new PyType('bool', { check: (v) => typeof v === 'boolean' }),
  str: new PyType('str', { check: (v) => typeof v === 'string' }),
  list: new PyType('list', { check: (v) => v instanceof PyList }),
  tuple: new PyType('tuple', { check: (v) => v instanceof PyTuple }),
  dict: new PyType('dict', { check: (v) => v instanceof PyDict }),
  set: new PyType('set', { check: (v) => v instanceof PySet && !v.frozen }),
  frozenset: new PyType('frozenset', { check: (v) => v instanceof PySet && v.frozen }),
  range: new PyType('range', { check: (v) => v instanceof PyRange }),
  NoneType: new PyType('NoneType', { check: (v) => v === null }),
  function: new PyType('function', { check: (v) => v instanceof PyFunction }),
  builtin_function_or_method: new PyType('builtin_function_or_method', { check: (v) => v instanceof PyBuiltin || v instanceof PyBoundMethod }),
  module: new PyType('module', { check: (v) => v instanceof PyModule }),
  type: new PyType('type', { check: (v) => v instanceof PyType }),
  iterator: new PyType('iterator', { check: (v) => v instanceof PyIterator }),
  slice: new PyType('slice', { check: (v) => v instanceof PySlice }),
};
T.bool.base = T.int;

export function typeOf(v) {
  if (v === null || v === undefined) return T.NoneType;
  switch (typeof v) {
    case 'boolean': return T.bool;
    case 'number': case 'bigint': return T.int;
    case 'string': return T.str;
  }
  if (v instanceof PyFloat) return T.float;
  if (v instanceof PyList) return T.list;
  if (v instanceof PyTuple) return T.tuple;
  if (v instanceof PyDict) return T.dict;
  if (v instanceof PySet) return v.frozen ? T.frozenset : T.set;
  if (v instanceof PyRange) return T.range;
  if (v instanceof PyFunction) return T.function;
  if (v instanceof PyBuiltin || v instanceof PyBoundMethod) return T.builtin_function_or_method;
  if (v instanceof PyModule) return T.module;
  if (v instanceof PyType) return T.type;
  if (v instanceof PyException) return v.type;
  if (v instanceof PyIterator) return T.iterator;
  if (v instanceof PySlice) return T.slice;
  return T.object;
}

export function isInstance(v, t) {
  if (t.isExc) return v instanceof PyException && isSubtype(v.type, t);
  if (t === T.object) return true;
  return t.check ? t.check(v) : false;
}
