// Chạy mã Python bằng trình thông dịch của ứng dụng (không có robot), trả về output.
import { compile, createVM } from '../../src/lang/index.js';
import { pyRepr } from '../../src/lang/objects.js';

export function runPython(source, { budget = 50_000_000, seed } = {}) {
  let out = '';
  let code;
  try {
    code = compile(source);
  } catch (e) {
    if (e && e.isPySyntaxError) return { out, error: { kind: e.kind, code: e.code, line: e.line, col: e.col, params: e.params } };
    throw e;
  }
  const vm = createVM(code, { host: { write: (t) => { out += t; } }, seed });
  const status = vm.run(budget);
  if (status === 'error') {
    const e = vm.error;
    if (e.internal) throw e.internal;
    return { out, error: { kind: e.type.name, message: e.message, code: e.code, line: e.line, params: e.params, traceback: e.traceback } };
  }
  if (status !== 'done') return { out, error: { kind: 'Timeout', status } };
  return { out, error: null, vm };
}

export function describeError(err) {
  if (!err) return '';
  return `${err.kind}${err.message !== undefined ? ': ' + err.message : ''} [code=${err.code}] line ${err.line}`;
}

export { pyRepr };
