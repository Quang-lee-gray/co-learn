// Điểm vào của bộ thực thi Python: biên dịch mã nguồn và tạo máy ảo.
import { parse } from './parser.js';
import { Compiler } from './compiler.js';
import { PyFloat, PyModule } from './objects.js';
import { VM, Suspension } from './vm.js';
import { makeBuiltins, makeMathModule, makeRandomModule, makeTimeModule, SeededRandom } from './builtins.js';

let sharedBuiltins = null;
let sharedMath = null;

// Biên dịch mã nguồn -> Code. Ném PySyntaxError nếu sai cú pháp.
export function compile(source) {
  const ast = parse(source);
  return new Compiler({ makeFloat: (v) => new PyFloat(v) }).compileModule(ast);
}

// Tạo máy ảo cho một lần chạy.
//   host.write(text)    : nhận nội dung print()
//   host.input(prompt)  : (tùy chọn) trả về Suspension chờ nhập
//   seed                : hạt giống cho module random (để mỗi lần chạy giống nhau)
//   modules             : Map tên -> PyModule (vd 'robot')
//   getTime() / wait(s) : thời gian mô phỏng cho module time
export function createVM(code, opts = {}) {
  if (!sharedBuiltins) sharedBuiltins = makeBuiltins();
  if (!sharedMath) sharedMath = makeMathModule();
  const rng = new SeededRandom(opts.seed === undefined ? 'robot' : opts.seed);
  const modules = new Map();
  modules.set('math', sharedMath);
  modules.set('random', () => makeRandomModule(rng));
  const getTime = opts.getTime || (() => 0);
  const wait = opts.wait || (() => null);
  modules.set('time', () => makeTimeModule(getTime, wait));
  if (opts.modules) for (const [k, v] of opts.modules) modules.set(k, v);
  const globals = new Map();
  if (opts.globals) for (const [k, v] of opts.globals) globals.set(k, v);
  const vm = new VM(code, { builtins: sharedBuiltins, modules, host: opts.host || {}, globals, maxDepth: opts.maxDepth });
  vm.rng = rng;
  return vm;
}

// Máy ảo phụ chạy một hàm Python của chương trình (mỗi kịch bản sự kiện của robot VEX GO là một máy ảo riêng,
// dùng chung biến toàn cục, module, đầu ra với máy ảo chính).
let callCode = null;
export function createCallVM(fn, base) {
  if (!callCode) callCode = compile('__rn_task()');
  const vm = new VM(callCode, { builtins: base.builtins, modules: base.modules, host: base.host, globals: new Map([['__rn_task', fn]]), maxDepth: base.maxDepth });
  vm.rng = base.rng;
  return vm;
}

export { Suspension, PyModule };
