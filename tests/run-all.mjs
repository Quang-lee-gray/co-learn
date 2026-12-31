// Chạy toàn bộ kiểm thử: Python so với CPython, mô phỏng, khối ↔ Python, bài học, sân khấu Level 2, máy chủ + tài khoản, và (sau khi build) trình duyệt.
// Dùng: npm test            (đầy đủ, cần Edge hoặc Chrome trên máy)
//       npm test -- --quick (bỏ qua kiểm thử trình duyệt)
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const quick = process.argv.includes('--quick');
const steps = [
  ['Python so với CPython', ['tests/python-diff.test.mjs']],
  ['Mô phỏng + bộ thực thi', ['tests/sim.test.mjs']],
  ['Khối lệnh ↔ Python', ['tests/blocks.test.mjs']],
  ['Sân + lời giải mẫu', ['tests/fields.test.mjs']],
  ['Báo lỗi thân thiện + kiểm tra khi gõ', ['tests/lint.test.mjs']],
  ['Bài học + chấm tự động (lời giải mẫu đạt 3 sao)', ['tests/lessons.test.mjs']],
  ['Sân khấu Level 2: bộ chạy, bài học, chấm sao', ['tests/studio.test.mjs']],
  ['Khối VEXcode GO (Level 1)', ['tests/go.test.mjs']],
  ['Khối Scratch 3 + Bút vẽ + Âm nhạc (Level 2)', ['tests/scratch3.test.mjs']],
  ['Level 3: Python thuần, rùa vẽ, chấm bằng bộ test', ['tests/pylab.test.mjs']],
  ['Giáo viên: gói bài học, bài tự soạn', ['tests/teacher.test.mjs']],
  ['Góc nhìn 3D: dựng cảnh', ['tests/view3d.test.mjs']],
  ['Máy chủ: tài khoản, phân quyền, quản trị', ['tests/server.test.mjs']],
  ['Góc sức khỏe: nhắc nghỉ, động tác, kiểm tra mắt', ['tests/health.test.mjs']],
  ['Bảng tính + nhập danh sách học sinh', ['tests/accounts.test.mjs']],
  ['Học tiếng Anh: từ vựng theo buổi', ['tests/english.test.mjs']],
  ['Xưởng lắp ráp robot', ['tests/build.test.mjs']],
  ['Xưởng VEX IQ: linh kiện + lắp ghép', ['tests/assembly.test.mjs']],
  ['Xưởng VEX IQ: kho robot', ['tests/garage.test.mjs']],
  ['Xưởng VEX IQ: phân tích cấu tạo', ['tests/analysis.test.mjs']],
  ['Xưởng VEX IQ: hồ sơ chạy thử', ['tests/profile.test.mjs']],
  ['Xưởng VEX IQ: mẫu robot', ['tests/templates.test.mjs']],
  ['Xưởng VEX IQ: đủ loại linh kiện', ['tests/parts.test.mjs']],
  ['Xưởng VEX IQ: sân chạy theo cấu tạo', ['tests/world-build.test.mjs']],
  ['Game vượt ải: trận đấu, câu hỏi', ['tests/arena.test.mjs']],
  ['Game vượt ải: câu hỏi cả 3 môn', ['tests/arena-questions.test.mjs']],
  ['Game vượt ải: bản đồ ải', ['tests/arena-map.test.mjs']],
  ['Game vượt ải: rương, thẻ, bộ bài', ['tests/arena-rewards.test.mjs']],
  ['Game vượt ải: âm thanh', ['tests/arena-sfx.test.mjs']],
  ['Thời tiết + dịp lễ: âm lịch, hiệu ứng, logo', ['tests/fx.test.mjs']],
  ['Bộ triển khai VPS (Docker, kịch bản cài đặt)', ['tests/deploy.test.mjs']],
];
if (!quick) {
  steps.push(['Đóng gói (build)', ['build.mjs']]);
  steps.push(['Trình duyệt (đầu-cuối)', ['tests/e2e.test.mjs']]);
}

let failed = 0;
for (const [name, args] of steps) {
  console.log(`\n=== ${name} ===`);
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) { failed++; console.log(`✗ ${name} có lỗi`); }
}
console.log(failed ? `\n✗ ${failed} nhóm kiểm thử có lỗi` : '\n✓ Tất cả kiểm thử đều đạt');
process.exitCode = failed ? 1 : 0;
