// Sinh các file Python có lỗi (mỗi file một lỗi) để so loại lỗi + số dòng với CPython.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'py-errors');
mkdirSync(dir, { recursive: true });

const cases = {
  name_misspelled: 'so_buoc = 5\nprint("bắt đầu")\nprint(so_buco)\n',
  str_plus_int: 'diem = 10\nprint("Điểm: " + diem)\n',
  zero_div: 'a = 5\nb = 0\nprint(a / b)\n',
  index_error: 'ds = [1, 2, 3]\nprint(ds[3])\n',
  key_error: 'd = {"a": 1}\nprint(d["b"])\n',
  int_parse: 'x = int("mười")\n',
  list_push: 'ds = []\nds.push(5)\n',
  unbound_local: 'dem = 0\ndef tang():\n    dem = dem + 1\ntang()\n',
  recursion: 'def f(n):\n    return f(n + 1)\nf(0)\n',
  missing_arg: 'def ve(canh, so_canh):\n    pass\nve(10)\n',
  too_many_args: 'def ve(canh):\n    pass\nve(10, 20)\n',
  not_iterable: 'for i in 5:\n    print(i)\n',
  not_callable: 'x = 5\nx()\n',
  range_float: 'for i in range(2.5):\n    pass\n',
  none_attr: 'x = None\nx.append(1)\n',
  str_assign: 's = "abc"\ns[0] = "x"\n',
  unpack: 'a, b = [1, 2, 3]\n',
  raise_custom: 'raise ValueError("lỗi do em tạo")\n',
  nested_call_error: 'def a():\n    return 1 / 0\ndef b():\n    return a()\nb()\n',
  syn_missing_colon: 'x = 5\nif x == 5\n    print(x)\n',
  syn_missing_colon_for: 'for i in range(3)\n    print(i)\n',
  syn_unclosed_paren: 'print("hi"\nx = 1\n',
  syn_assign_in_if: 'x = 1\nif x = 1:\n    pass\n',
  syn_unterminated: 'print("chào)\n',
  syn_print2: 'print "hello"\n',
  syn_bad_assign: '5 = x\n',
  indent_unexpected: 'x = 1\n    y = 2\n',
  indent_expected: 'def f():\nreturn 1\n',
  indent_mismatch: 'if True:\n        a = 1\n    b = 2\n',
  syn_else_alone: 'x = 1\nelse:\n    pass\n',
  syn_return_outside: 'return 5\n',
  syn_break_outside: 'x = 1\nbreak\n',
  syn_whlie: 'whlie True:\n    pass\n',
  syn_def_noparen: 'def ve:\n    pass\n',
  syn_extra_close: 'x = (1 + 2))\n',
  syn_missing_comma: 'ds = [1 2 3]\n',
  syn_keyword_name: 'for = 5\n',
};

for (const [name, src] of Object.entries(cases)) writeFileSync(join(dir, name + '.py'), src);
console.log(`Đã tạo ${Object.keys(cases).length} ca lỗi trong ${dir}`);
