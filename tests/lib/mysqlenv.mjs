// Kiểm thử máy chủ cần một máy MySQL: lấy chuỗi kết nối từ TEST_DATABASE_URL, nếu chưa đặt thì từ data/mysql.env của
// máy chạy thử. Mỗi lần kiểm thử tạo cơ sở dữ liệu tạm robonhi_t_... rồi xóa (server/db.mjs, openDatabase({ memory: true })),
// nên tài khoản MySQL cần quyền tạo / xóa cơ sở dữ liệu có tên bắt đầu bằng "robonhi".
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readMysqlEnv } from '../../server/config.mjs';

if (!process.env.TEST_DATABASE_URL) {
  const url = readMysqlEnv(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data'));
  if (url) process.env.TEST_DATABASE_URL = url;
}
if (!process.env.TEST_DATABASE_URL) {
  console.error('Kiểm thử máy chủ cần MySQL: đặt TEST_DATABASE_URL=mysql://user:matkhau@127.0.0.1:3306/robonhi (hoặc tạo data/mysql.env).');
  process.exit(1);
}
