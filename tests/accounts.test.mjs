// Kiểm thử phần chạy trên máy của trang quản trị: đọc / ghi bảng tính (CSV, Excel .xlsx) và nhập danh sách học sinh.
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { test, eq, ok, run } from './lib/assert.mjs';
import { parseCsv, toCsv, decodeText, readXlsx, writeXlsx, unzip } from '../src/accounts/sheet.js';
import { detectColumns, rowsToAccounts, checkAccounts, TEMPLATE_HEADER } from '../src/accounts/importRows.js';
import { maskProfanity } from '../src/accounts/profanity.js';

const inflateRaw = async (b) => new Uint8Array(inflateRawSync(b));

// Dựng file ZIP nén "deflate" như Excel lưu (để thử đường giải nén)
function zipDeflate(files) {
  const te = new TextEncoder();
  const parts = [], central = [];
  let off = 0;
  for (const [name, text] of files) {
    const raw = te.encode(text);
    const data = new Uint8Array(deflateRawSync(raw));
    const nm = te.encode(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, data);
    central.push(Buffer.concat([ch, nm]));
    off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, cd, end]));
}

test('CSV: tự nhận dấu ; , tab, ô có dấu nháy và xuống dòng, BOM; ghi lại đúng, chặn chèn công thức', () => {
  eq(parseCsv('﻿Họ và tên;Lớp\r\n"Lê Văn Đức";R1\r\n"Trần ""Bin""";P1\n\n'), [['Họ và tên', 'Lớp'], ['Lê Văn Đức', 'R1'], ['Trần "Bin"', 'P1']]);
  eq(parseCsv('a,b\n"x\ny",2'), [['a', 'b'], ['x\ny', '2']]);
  eq(parseCsv('a\tb\nc\td'), [['a', 'b'], ['c', 'd']]);
  const csv = toCsv([['Tên', 'Ghi chú'], ['An, Bình', '=1+1'], ['-5', ' cách ']]);
  ok(csv.startsWith('﻿'));
  eq(csv.slice(1), 'Tên,Ghi chú\r\n"An, Bình",\'=1+1\r\n-5," cách "\r\n');
  eq(parseCsv(csv), [['Tên', 'Ghi chú'], ['An, Bình', "'=1+1"], ['-5', ' cách ']]);
});

test('đọc file chữ: UTF-8 (có / không BOM) và bảng mã Windows tiếng Việt (Excel "CSV" trên Windows)', () => {
  eq(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, 0x4c, 0xc3, 0xaa])), 'Lê');
  eq(decodeText(new TextEncoder().encode('Đỗ Thị Ánh')), 'Đỗ Thị Ánh');
  eq(decodeText(new Uint8Array([0x4c, 0xea, 0x20, 0x56, 0xe3, 0x6e, 0x20, 0xd0])), 'Lê Văn Đ');
});

test('Excel: ghi .xlsx rồi đọc lại giống hệt (tiếng Việt, số, ô trống, ký tự đặc biệt)', async () => {
  const rows = [TEMPLATE_HEADER, ['Nguyễn Minh Anh', '', '', 'Robotics 1A', 1, ''], ['A & B <c> "d"', 'ab.c', 123456, '', 'Python', 'x']];
  const bytes = writeXlsx(rows, { sheetName: 'Học sinh', widths: [28] });
  const files = await unzip(bytes);
  ok(files.has('xl/worksheets/sheet1.xml') && files.has('[Content_Types].xml'));
  const back = await readXlsx(bytes, { inflateRaw });
  eq(back, [TEMPLATE_HEADER, ['Nguyễn Minh Anh', '', '', 'Robotics 1A', '1'], ['A & B <c> "d"', 'ab.c', '123456', '', 'Python', 'x']]);
});

test('Excel: đọc file nén như Excel lưu (chuỗi dùng chung, chữ nhiều định dạng, ô bỏ trống, trang tính theo workbook)', async () => {
  const xlsx = zipDeflate([
    ['[Content_Types].xml', '<Types/>'],
    ['xl/workbook.xml', '<workbook><sheets><sheet name="DS" sheetId="1" r:id="rId7"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId7" Target="worksheets/ds.xml" Type="x"/></Relationships>'],
    ['xl/sharedStrings.xml', '<sst><si><t>Họ và tên</t></si><si><t>Lớp</t></si><si><r><t>Phạm </t></r><r><rPr><b/></rPr><t>Gia Huy</t></r><rPh><t>x</t></rPh></si><si><t xml:space="preserve">R1 &amp; R2</t></si></sst>'],
    ['xl/worksheets/ds.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3"><v>654321</v></c><c r="C3" t="s"><v>3</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>Võ Hà My</t></is></c><c r="B4" t="b"><v>1</v></c></row></sheetData></worksheet>'],
  ]);
  const rows = await readXlsx(xlsx, { inflateRaw });
  eq(rows, [['Họ và tên', '', 'Lớp'], [], ['Phạm Gia Huy', '654321', 'R1 & R2'], ['Võ Hà My', 'TRUE']]);
});

test('nhập danh sách: nhận tiêu đề (có dấu / không dấu / tiếng Anh, không ở dòng đầu), không có tiêu đề thì cột A là họ tên', () => {
  eq(detectColumns([['DANH SÁCH LỚP R1'], ['STT', 'Ho va ten', 'Ten dang nhap', 'MAT KHAU', 'Lớp', 'Level']]), { headerRow: 1, cols: { displayName: 1, username: 2, password: 3, className: 4, level: 5 } });
  eq(detectColumns([['Full name', 'Username', 'Class']]).cols, { displayName: 0, username: 1, className: 2 });
  const r = rowsToAccounts([['Nguyễn Minh Anh'], ['  Lê   Văn Đức '], [''], ['Võ Hà My']]);
  eq([r.headerRow, r.items.map((x) => x.displayName)], [-1, ['Nguyễn Minh Anh', 'Lê Văn Đức', 'Võ Hà My']]);
  const r2 = rowsToAccounts([['Họ và tên', 'Tên đăng nhập', 'Mật khẩu'], ['An', ' AnNguyen ', 123456], ['', '', '']]);
  eq(r2.items, [{ line: 2, displayName: 'An', username: 'annguyen', password: '123456', className: '', level: '', note: '' }]);
});

test('nhập danh sách: kiểm tra từng dòng (tên, tên đăng nhập, trùng trong file, lớp, level theo lớp / theo hộp thoại / theo dòng)', () => {
  const classes = [{ id: 1, name: 'Robotics 1A', level: 1 }, { id: 2, name: 'Python 3B', level: 3 }];
  const items = rowsToAccounts([
    ['Họ và tên', 'Tên đăng nhập', 'Mật khẩu', 'Lớp', 'Level'],
    ['An', '', '', '', ''],
    ['Bình', 'binh', '', 'python 3b', ''],
    ['Châu', 'binh', '12', '', 'scratch'],
    ['', 'x y', '', 'Lớp lạ', 'cấp 9'],
    ['Dũng', '', '', '', 'L3'],
  ]).items;
  const res = checkAccounts(items, { classes, defaultClassId: 1, defaultLevel: 2 });
  eq(res.map((r) => [r.classId, r.resolvedLevel]), [[1, 2], [2, 3], [1, 2], [null, null], [1, 3]]);
  eq(res.map((r) => r.errors.map((e) => `${e.field}:${e.code}`)), [[], [], ['username:dupInFile', 'password:passwordShort'], ['displayName:nameEmpty', 'username:usernameChars', 'className:classNotFound', 'level:badLevel'], []]);
  const noClass = checkAccounts([{ displayName: 'Em', username: '', password: '', className: '', level: '' }], { classes, requireClass: true });
  eq(noClass[0].errors.map((e) => e.code), ['classRequired']);
  eq(checkAccounts([{ displayName: 'Em', username: '', password: '', className: '', level: '' }], { classes })[0].errors.map((e) => e.code), ['needClassOrLevel']);
});

test('bình luận: che từ tục tĩu / khiếm nhã bằng dấu *, không che nhầm từ thường', () => {
  const m = (s) => maskProfanity(s).text;
  // che: có dấu, không dấu / viết tắt, viết hoa, kéo dài chữ, chèn dấu chấm / sao, tiếng Anh có đuôi
  eq(m('Bài này khó vcl'), 'Bài này khó ***');
  eq(m('Đ.M bài khó'), '*** bài khó');
  eq(m('ĐỊT'), '***');
  eq(m('đụuuu má'), '***** **');
  eq(m('thằng ngu này'), '***** *** này');
  eq(m('mày ngu.'), 'mày ***.');
  eq(m('đồ mất dạy'), 'đồ *** ***');
  eq(m('f*ck this, so fucking hard'), '**** this, so ******* hard');
  eq(m('dit me may'), '*** ** may');
  eq(m('lồn cặc'), '*** ***');
  eq(m('vai lon that, con cac'), '*** *** that, *** ***');
  eq(m('l0n c4c kặc'), '*** *** ***');
  ok(maskProfanity('óc chó').masked && !maskProfanity('Bài này dễ quá!').masked);
  // không che nhầm: từ thường trùng chữ khi bỏ dấu, từ chứa chuỗi bị cấm
  for (const s of ['đi ngủ thôi', 'du lịch', 'đeo huy hiệu', 'các bạn ơi', 'buổi học vui', 'lon nước ngọt', 'cac ban oi', 'so lon nhat', 'cai lon nhat', 'mat lon qua', 'con chó của mình', 'Ngũ Hành', 'người', 'class assignment', 'đi tiến 130 cm', 'Dùng khối nói', 'ngụ ý', 'đừng'])
    eq(m(s), s, s);
  eq(maskProfanity('').text, '');
});

await run('Bảng tính + nhập danh sách học sinh');
