// So sánh kết quả chạy của trình thông dịch ứng dụng với CPython thật.
// Kết quả của CPython được lưu vào file .expected để chạy lại không cần Python.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { runPython, describeError } from './lib/runpy.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const casesDir = join(here, 'py-cases');
const errorsDir = join(here, 'py-errors');
const refresh = process.argv.includes('--refresh');

function cpython(file) {
  try {
    const out = execFileSync('py', ['-3', '-X', 'utf8', file], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, stdio: ['ignore', 'pipe', 'pipe'] });
    return { out, err: '' };
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    return { out: e.stdout || '', err: e.stderr || '' };
  }
}

function expectedFor(file) {
  const cache = file + '.expected.json';
  if (!refresh && existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
  const r = cpython(file);
  if (!r) {
    if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
    return null;
  }
  let error = null;
  if (r.err) {
    const lines = r.err.trim().split(/\r?\n/);
    const last = lines[lines.length - 1];
    const lineNos = [...r.err.matchAll(/File "[^"]*", line (\d+)/g)].map((m) => parseInt(m[1], 10));
    const m = /^(\w+)(?::\s?(.*))?$/.exec(last);
    error = { kind: m ? m[1] : last, message: m ? (m[2] || '') : '', line: lineNos.length ? lineNos[lineNos.length - 1] : 0 };
  }
  const exp = { out: r.out.replace(/\r\n/g, '\n'), error };
  writeFileSync(cache, JSON.stringify(exp, null, 1));
  return exp;
}

let pass = 0, fail = 0;
const report = [];

for (const dir of [casesDir, errorsDir]) {
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.py')).sort()) {
    const file = join(dir, name);
    const exp = expectedFor(file);
    if (!exp) { report.push(`SKIP ${name} (không có CPython và chưa có .expected)`); continue; }
    const src = readFileSync(file, 'utf8');
    let got;
    try {
      got = runPython(src);
    } catch (e) {
      fail++;
      report.push(`FAIL ${name}: lỗi nội bộ ${e && e.stack}`);
      continue;
    }
    const expLines = exp.out.split('\n');
    const gotLines = got.out.split('\n');
    let ok = true;
    const diffs = [];
    for (let i = 0; i < Math.max(expLines.length, gotLines.length); i++) {
      if (expLines[i] !== gotLines[i]) {
        ok = false;
        diffs.push(`  dòng ${i + 1}:\n    CPython: ${expLines[i]}\n    App    : ${gotLines[i]}`);
      }
    }
    if (exp.error || got.error) {
      const ek = exp.error && exp.error.kind;
      const gk = got.error && got.error.kind;
      if (ek !== gk || (exp.error && got.error && exp.error.line !== got.error.line)) {
        ok = false;
        diffs.push(`  lỗi: CPython=${ek} dòng ${exp.error && exp.error.line} (${exp.error && exp.error.message}) | App=${describeError(got.error)}`);
      }
    }
    if (ok) pass++; else { fail++; report.push(`FAIL ${name}\n${diffs.slice(0, 12).join('\n')}`); }
  }
}

console.log(report.join('\n'));
console.log(`\nPython so với CPython: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exitCode = 1;
