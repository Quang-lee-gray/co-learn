// Thông báo lỗi thân thiện cho học sinh (tiếng Việt / tiếng Anh).
// Đầu vào: lỗi cú pháp (PySyntaxError) hoặc ngoại lệ khi chạy (PyException).
// Đầu ra: { title, message, hint, line, col, kind }. Đoạn trong `...` được hiển thị dạng code.

const TITLES = {
  vi: {
    SyntaxError: 'Lỗi viết code (cú pháp)',
    IndentationError: 'Lỗi thụt lề',
    NameError: 'Không tìm thấy tên',
    UnboundLocalError: 'Biến chưa có giá trị',
    TypeError: 'Sai kiểu dữ liệu',
    ValueError: 'Giá trị không hợp lệ',
    ZeroDivisionError: 'Chia cho 0',
    IndexError: 'Vượt quá vị trí',
    KeyError: 'Không có khóa này',
    AttributeError: 'Không có lệnh hoặc thuộc tính này',
    RecursionError: 'Hàm gọi lại chính nó quá nhiều lần',
    ModuleNotFoundError: 'Không có thư viện này',
    ImportError: 'Không nhập được',
    OverflowError: 'Số quá lớn',
    MemoryError: 'Dữ liệu quá lớn',
    AssertionError: 'Kiểm tra (assert) không đạt',
    RuntimeError: 'Lỗi khi chạy',
    TimeoutError: 'Chạy quá lâu',
    RobotError: 'Lỗi lệnh robot',
    StopIteration: 'Hết phần tử',
    EOFError: 'Hết dữ liệu vào',
    Exception: 'Lỗi',
  },
  en: {
    SyntaxError: 'Syntax error',
    IndentationError: 'Indentation error',
    NameError: 'Unknown name',
    UnboundLocalError: 'Variable has no value yet',
    TypeError: 'Wrong type',
    ValueError: 'Invalid value',
    ZeroDivisionError: 'Division by zero',
    IndexError: 'Index out of range',
    KeyError: 'Missing key',
    AttributeError: 'Unknown attribute',
    RecursionError: 'Too much recursion',
    ModuleNotFoundError: 'Module not found',
    ImportError: 'Import failed',
    OverflowError: 'Number too large',
    MemoryError: 'Data too large',
    AssertionError: 'Assertion failed',
    RuntimeError: 'Runtime error',
    TimeoutError: 'Took too long',
    RobotError: 'Robot command error',
    StopIteration: 'No more items',
    EOFError: 'No more input',
    Exception: 'Error',
  },
};

const KIND_LABEL = {
  if: 'if', elif: 'elif', else: 'else', while: 'while', for: 'for', def: 'def', try: 'try', except: 'except', finally: 'finally',
};

const TYPE_VI = {
  int: 'số nguyên', float: 'số thực', str: 'chữ (chuỗi)', bool: 'đúng/sai', list: 'danh sách', tuple: 'bộ (tuple)',
  dict: 'từ điển', set: 'tập hợp', NoneType: 'None (không có gì)', function: 'hàm', range: 'range', module: 'thư viện',
  builtin_function_or_method: 'hàm có sẵn', method: 'phương thức', type: 'kiểu',
};
const typeVi = (t) => TYPE_VI[t] ? `${TYPE_VI[t]} (\`${t}\`)` : `\`${t}\``;

const sugg = (s, lang) => (s ? (lang === 'vi' ? `Có phải em muốn viết \`${s}\`?` : `Did you mean \`${s}\`?`) : '');

// Mỗi mục: (params, lang) => { msg, hint }
const M = {
  // ---------------------------------------------------------------- lexer
  unterminated_string: (p, l) => l === 'vi'
    ? { msg: 'Chuỗi chữ chưa được đóng dấu nháy.', hint: `Thêm dấu ${p.quote === '"' ? '`"`' : "`'`"} ở cuối chuỗi, ví dụ \`print("Xin chào")\`.` }
    : { msg: 'This string is missing its closing quote.', hint: `Add ${p.quote === '"' ? '`"`' : "`'`"} at the end, e.g. \`print("Hello")\`.` },
  unterminated_triple_string: (p, l) => l === 'vi'
    ? { msg: 'Chuỗi nhiều dòng (ba dấu nháy) chưa được đóng.', hint: 'Thêm ba dấu nháy ở cuối chuỗi.' }
    : { msg: 'The triple-quoted string is never closed.', hint: 'Add three closing quotes.' },
  smart_quote: (p, l) => l === 'vi'
    ? { msg: `Em đang dùng dấu nháy cong ${p.ch} (thường do chép từ Word).`, hint: 'Hãy gõ lại bằng dấu nháy thẳng `"` hoặc `\'` trên bàn phím.' }
    : { msg: `You used a curly quote ${p.ch} (often copied from a word processor).`, hint: 'Retype it with a straight quote `"` or `\'`.' },
  invalid_char: (p, l) => l === 'vi'
    ? { msg: `Ký tự \`${p.ch}\` không dùng được trong Python ở đây.`, hint: 'Hãy xóa ký tự này hoặc đặt nó trong dấu nháy nếu là chữ.' }
    : { msg: `The character \`${p.ch}\` can't be used here.`, hint: 'Delete it, or put it inside quotes if it is text.' },
  times_sign: (p, l) => l === 'vi' ? { msg: 'Dấu × không dùng được trong Python.', hint: 'Phép nhân viết bằng dấu `*`, ví dụ `3 * 4`.' } : { msg: 'The × sign is not valid Python.', hint: 'Use `*` to multiply, e.g. `3 * 4`.' },
  divide_sign: (p, l) => l === 'vi' ? { msg: 'Dấu ÷ không dùng được trong Python.', hint: 'Phép chia viết bằng dấu `/`, ví dụ `8 / 2`.' } : { msg: 'The ÷ sign is not valid Python.', hint: 'Use `/` to divide, e.g. `8 / 2`.' },
  fullwidth_char: (p, l) => l === 'vi' ? { msg: `Ký tự \`${p.ch}\` là ký tự "toàn chiều rộng" (bộ gõ đang bật chế độ đặc biệt).`, hint: 'Tắt bộ gõ hoặc chuyển sang chế độ gõ tiếng Anh rồi gõ lại.' } : { msg: `\`${p.ch}\` is a full-width character.`, hint: 'Switch your keyboard to normal mode and retype it.' },
  bang_not: (p, l) => l === 'vi' ? { msg: 'Python không dùng dấu `!` để phủ định.', hint: 'Dùng `not`, ví dụ `if not xong:`. Còn "khác" thì viết `!=`.' } : { msg: 'Python does not use `!` for "not".', hint: 'Use `not`, e.g. `if not done:`. For "not equal" write `!=`.' },
  stray_backslash: (p, l) => l === 'vi' ? { msg: 'Dấu `\\` đứng lẻ loi.', hint: 'Xóa dấu `\\` hoặc đặt nó trong chuỗi.' } : { msg: 'A stray backslash `\\`.', hint: 'Remove it or put it inside a string.' },
  invalid_number: (p, l) => l === 'vi' ? { msg: `\`${p.text}\` không phải là một số hợp lệ.`, hint: 'Kiểm tra lại các chữ số.' } : { msg: `\`${p.text}\` is not a valid number.`, hint: 'Check the digits.' },
  complex_unsupported: (p, l) => l === 'vi' ? { msg: 'Số phức (có chữ j) không được hỗ trợ.', hint: 'Hãy dùng số thường.' } : { msg: 'Complex numbers (with j) are not supported.', hint: 'Use regular numbers.' },
  number_then_name: (p, l) => l === 'vi'
    ? { msg: `Số \`${p.num}\` dính liền với chữ \`${p.name}\`.`, hint: `Nếu là phép nhân, viết \`${p.num} * ${p.name}\`. Tên biến không được bắt đầu bằng chữ số.` }
    : { msg: `The number \`${p.num}\` is stuck to \`${p.name}\`.`, hint: `To multiply write \`${p.num} * ${p.name}\`. Names can't start with a digit.` },
  leading_zero: (p, l) => l === 'vi' ? { msg: `Số \`${p.text}\` không được bắt đầu bằng chữ số 0.`, hint: `Viết \`${p.fixed}\`.` } : { msg: `\`${p.text}\` can't start with a zero.`, hint: `Write \`${p.fixed}\`.` },
  bad_escape: (p, l) => l === 'vi' ? { msg: `Ký tự thoát \`${p.esc}\` không hợp lệ.`, hint: 'Muốn viết dấu `\\` thì gõ `\\\\`.' } : { msg: `Invalid escape \`${p.esc}\`.`, hint: 'To write a backslash type `\\\\`.' },
  fstring_single_brace: (p, l) => l === 'vi' ? { msg: 'Trong f-string, dấu `}` phải đi cặp với `{`.', hint: 'Muốn in dấu `}` thì viết `}}`.' } : { msg: 'In an f-string, `}` must match a `{`.', hint: 'To print `}` write `}}`.' },
  fstring_expected_brace: (p, l) => l === 'vi' ? { msg: 'Trong f-string thiếu dấu `}` đóng.', hint: 'Ví dụ: `f"Điểm: {diem}"`.' } : { msg: 'An f-string is missing a closing `}`.', hint: 'Example: `f"Score: {score}"`.' },
  fstring_empty_expr: (p, l) => l === 'vi' ? { msg: 'Trong f-string có cặp `{}` rỗng.', hint: 'Đặt tên biến vào giữa, ví dụ `{ten}`.' } : { msg: 'An f-string has an empty `{}`.', hint: 'Put a name inside, e.g. `{name}`.' },
  fstring_bad_conversion: (p, l) => l === 'vi' ? { msg: 'Sau dấu `!` trong f-string chỉ được dùng r, s hoặc a.', hint: '' } : { msg: 'After `!` in an f-string only r, s or a is allowed.', hint: '' },
  unmatched_close: (p, l) => l === 'vi' ? { msg: `Dấu \`${p.ch}\` bị thừa (không có dấu mở tương ứng).`, hint: 'Xóa bớt dấu đóng, hoặc thêm dấu mở ở chỗ cần.' } : { msg: `There is an extra \`${p.ch}\`.`, hint: 'Remove it or add the matching opening bracket.' },
  mismatched_close: (p, l) => l === 'vi' ? { msg: `Dấu \`${p.ch}\` không khớp với dấu \`${p.open}\` mở ở dòng ${p.openLine}.`, hint: `Dấu \`${p.open}\` phải đóng bằng \`${{ '(': ')', '[': ']', '{': '}' }[p.open]}\`.` } : { msg: `\`${p.ch}\` does not match the \`${p.open}\` opened on line ${p.openLine}.`, hint: '' },
  unclosed_paren: (p, l) => l === 'vi' ? { msg: `Dấu \`${p.ch}\` mở ở đây nhưng chưa được đóng.`, hint: `Thêm dấu \`${p.close}\` ở cuối biểu thức.` } : { msg: `This \`${p.ch}\` is never closed.`, hint: `Add \`${p.close}\` at the end.` },
  // ---------------------------------------------------------------- thụt lề
  unexpected_indent: (p, l) => l === 'vi'
    ? { msg: 'Dòng này bị thụt vào trong mà không có lý do.', hint: 'Chỉ thụt vào sau dòng kết thúc bằng dấu `:` (như `if`, `for`, `while`, `def`). Hãy xóa khoảng trắng ở đầu dòng.' }
    : { msg: 'This line is indented when it should not be.', hint: 'Only indent after a line ending in `:` (if, for, while, def). Remove the spaces at the start.' },
  expected_indent: (p, l) => l === 'vi'
    ? { msg: `Sau dòng \`${KIND_LABEL[p.kind] || p.kind}\` (dòng ${p.headLine}) cần có các lệnh được thụt vào trong.`, hint: 'Nhấn phím Tab hoặc 4 dấu cách ở đầu các dòng thuộc khối này. Nếu chưa muốn viết gì, dùng `pass`.' }
    : { msg: `After the \`${p.kind}\` line (line ${p.headLine}) the next lines must be indented.`, hint: 'Press Tab or 4 spaces at the start of the lines inside this block. Use `pass` for an empty block.' },
  unindent_mismatch: (p, l) => l === 'vi'
    ? { msg: 'Dòng này lùi ra ngoài nhưng không thẳng hàng với khối nào phía trên.', hint: 'Hãy căn đầu dòng thẳng với dòng `if`/`for`/`def` tương ứng (thường là bội số của 4 dấu cách).' }
    : { msg: 'This line is dedented but does not line up with any outer block.', hint: 'Align it with the matching if/for/def line (usually multiples of 4 spaces).' },
  // ---------------------------------------------------------------- parser
  missing_colon: (p, l) => l === 'vi'
    ? { msg: `Em quên dấu hai chấm \`:\` ở cuối dòng \`${KIND_LABEL[p.kind] || p.kind}\`.`, hint: `Ví dụ đúng: \`${exampleFor(p.kind)}\`.` }
    : { msg: `You forgot the colon \`:\` at the end of the \`${p.kind}\` line.`, hint: `Correct example: \`${exampleFor(p.kind)}\`.` },
  assign_in_condition: (p, l) => l === 'vi'
    ? { msg: 'Trong điều kiện, em dùng `=` (gán giá trị).', hint: 'Để so sánh bằng nhau hãy dùng `==`, ví dụ `if x == 5:`.' }
    : { msg: 'You used `=` (assignment) inside a condition.', hint: 'Use `==` to compare, e.g. `if x == 5:`.' },
  missing_condition: (p, l) => l === 'vi' ? { msg: `Dòng \`${p.kind}\` cần có điều kiện trước dấu \`:\`.`, hint: `Ví dụ: \`${p.kind} x > 0:\`.` } : { msg: `The \`${p.kind}\` line needs a condition before \`:\`.`, hint: `Example: \`${p.kind} x > 0:\`.` },
  else_if: (p, l) => l === 'vi' ? { msg: 'Python không viết `else if`.', hint: 'Hãy viết `elif`, ví dụ `elif x > 3:`.' } : { msg: 'Python does not use `else if`.', hint: 'Write `elif`, e.g. `elif x > 3:`.' },
  print_needs_parens: (p, l) => l === 'vi' ? { msg: 'Lệnh `print` cần có dấu ngoặc tròn.', hint: 'Viết `print("Xin chào")` thay vì `print "Xin chào"`.' } : { msg: '`print` needs parentheses.', hint: 'Write `print("Hello")`, not `print "Hello"`.' },
  misspelled_keyword: (p, l) => l === 'vi' ? { msg: `\`${p.name}\` không phải là từ khóa của Python.`, hint: sugg(p.suggestion, l) } : { msg: `\`${p.name}\` is not a Python keyword.`, hint: sugg(p.suggestion, l) },
  missing_dot: (p, l) => l === 'vi' ? { msg: 'Giữa `robot` và tên lệnh cần có dấu chấm.', hint: `Viết \`robot.${p.name}(...)\`.` } : { msg: 'There must be a dot between `robot` and the command.', hint: `Write \`robot.${p.name}(...)\`.` },
  unexpected_keyword: (p, l) => l === 'vi' ? { msg: `Từ khóa \`${p.kw}\` không được đặt ở chỗ này.`, hint: 'Kiểm tra lại cách viết câu lệnh; có thể em quên xuống dòng hoặc thiếu dấu.' } : { msg: `The keyword \`${p.kw}\` can't be used here.`, hint: 'Check the statement; maybe a newline or symbol is missing.' },
  unexpected_colon: (p, l) => l === 'vi' ? { msg: 'Dấu `:` ở đây không đúng chỗ.', hint: 'Dấu `:` chỉ dùng ở cuối dòng `if`, `for`, `while`, `def`, `else`...' } : { msg: 'This `:` is out of place.', hint: '`:` belongs at the end of if/for/while/def/else lines.' },
  missing_operator: (p, l) => l === 'vi' ? { msg: `Có vẻ thiếu một phép toán hoặc dấu phẩy trước \`${p.found}\`.`, hint: 'Ví dụ: `a + b`, `f(a, b)`. Mỗi lệnh nên nằm trên một dòng riêng.' } : { msg: `Something seems to be missing before \`${p.found}\` (an operator or comma).`, hint: 'E.g. `a + b`, `f(a, b)`. Put each statement on its own line.' },
  unexpected_token: (p, l) => l === 'vi' ? { msg: `Python không hiểu \`${p.found}\` ở chỗ này.`, hint: 'Kiểm tra dấu ngoặc, dấu phẩy và dấu hai chấm xung quanh.' } : { msg: `Python did not expect \`${p.found}\` here.`, hint: 'Check the brackets, commas and colons around it.' },
  expected_token: (p, l) => l === 'vi' ? { msg: `Ở đây cần dấu \`${p.expected}\` nhưng lại gặp \`${p.found}\`.`, hint: '' } : { msg: `Expected \`${p.expected}\` but found \`${p.found}\`.`, hint: '' },
  expected_close_paren: (p, l) => l === 'vi' ? { msg: `Thiếu dấu ngoặc đóng \`)\` (gặp \`${p.found}\`).`, hint: 'Đếm lại số dấu `(` và `)`: chúng phải bằng nhau.' } : { msg: `Missing a closing \`)\` (found \`${p.found}\`).`, hint: 'Count the `(` and `)` — they must match.' },
  expected_close_bracket: (p, l) => l === 'vi' ? { msg: 'Thiếu dấu ngoặc vuông đóng `]`.', hint: '' } : { msg: 'Missing a closing `]`.', hint: '' },
  expected_close_brace: (p, l) => l === 'vi' ? { msg: 'Thiếu dấu ngoặc nhọn đóng `}`.', hint: '' } : { msg: 'Missing a closing `}`.', hint: '' },
  missing_comma_in_call: (p, l) => l === 'vi' ? { msg: `Thiếu dấu phẩy trước \`${p.found}\` trong lời gọi hàm.`, hint: 'Các giá trị trong ngoặc phải cách nhau bằng dấu phẩy, ví dụ `f(1, 2)`.' } : { msg: `Missing a comma before \`${p.found}\`.`, hint: 'Separate values with commas, e.g. `f(1, 2)`.' },
  missing_comma_in_list: (p, l) => l === 'vi' ? { msg: `Thiếu dấu phẩy trước \`${p.found}\` trong danh sách.`, hint: 'Ví dụ: `[1, 2, 3]`.' } : { msg: `Missing a comma before \`${p.found}\` in the list.`, hint: 'Example: `[1, 2, 3]`.' },
  unexpected_eol: (p, l) => l === 'vi' ? { msg: 'Câu lệnh kết thúc giữa chừng, còn thiếu một giá trị.', hint: 'Ví dụ `x = ` cần có giá trị phía sau: `x = 5`.' } : { msg: 'The statement ends too early; a value is missing.', hint: 'For example `x = ` needs a value: `x = 5`.' },
  missing_value_after_assign: (p, l) => l === 'vi' ? { msg: 'Sau dấu `=` cần có một giá trị.', hint: 'Ví dụ: `toc_do = 50`.' } : { msg: 'A value is needed after `=`.', hint: 'Example: `speed = 50`.' },
  missing_operand: (p, l) => l === 'vi' ? { msg: `Sau phép \`${p.op}\` còn thiếu một giá trị.`, hint: `Ví dụ: \`a ${p.op} b\`.` } : { msg: `A value is missing after \`${p.op}\`.`, hint: `Example: \`a ${p.op} b\`.` },
  bad_assign_target: (p, l) => l === 'vi' ? { msg: 'Không thể gán giá trị ở đây.', hint: 'Bên trái dấu `=` phải là tên biến, ví dụ `x = 5`.' } : { msg: 'You cannot assign here.', hint: 'The left of `=` must be a variable name, e.g. `x = 5`.' },
  assign_to_literal: (p, l) => l === 'vi' ? { msg: 'Không thể gán giá trị cho một số hoặc một chuỗi.', hint: 'Tên biến phải đứng bên trái dấu `=`: viết `x = 5` chứ không phải `5 = x`.' } : { msg: 'You cannot assign to a number or string.', hint: 'Put the variable on the left: `x = 5`, not `5 = x`.' },
  assign_to_keyword: (p, l) => l === 'vi' ? { msg: `\`${p.name}\` là từ khóa, không dùng làm tên biến được.`, hint: 'Hãy chọn tên khác.' } : { msg: `\`${p.name}\` is a keyword and can't be a variable.`, hint: 'Pick another name.' },
  assign_to_call: (p, l) => l === 'vi' ? { msg: 'Không thể gán giá trị cho một lời gọi hàm.', hint: 'Có thể em muốn so sánh? Khi đó dùng `==`.' } : { msg: 'You cannot assign to a function call.', hint: 'Did you mean to compare with `==`?' },
  assign_to_compare: (p, l) => l === 'vi' ? { msg: 'Không thể gán giá trị cho một phép so sánh.', hint: '' } : { msg: 'You cannot assign to a comparison.', hint: '' },
  assign_to_expr: (p, l) => l === 'vi' ? { msg: 'Không thể gán giá trị cho một biểu thức.', hint: 'Bên trái dấu `=` phải là tên biến, ví dụ `tong = a + b`.' } : { msg: 'You cannot assign to an expression.', hint: 'The left of `=` must be a name, e.g. `total = a + b`.' },
  bad_augassign_target: (p, l) => l === 'vi' ? { msg: `Phép \`${p.op}\` chỉ dùng với một biến.`, hint: 'Ví dụ: `diem += 1`.' } : { msg: `\`${p.op}\` only works on a variable.`, hint: 'Example: `score += 1`.' },
  keyword_as_name: (p, l) => l === 'vi' ? { msg: `\`${p.name}\` là từ khóa của Python, không dùng làm tên được.`, hint: `Hãy đặt tên khác, ví dụ \`${p.name}_1\`.` } : { msg: `\`${p.name}\` is a Python keyword and can't be used as a name.`, hint: `Try another name, e.g. \`${p.name}_1\`.` },
  expected_name: (p, l) => l === 'vi' ? { msg: 'Ở đây cần một tên (tên biến hoặc tên hàm).', hint: '' } : { msg: 'A name is expected here.', hint: '' },
  else_without_if: (p, l) => l === 'vi' ? { msg: `\`${p.kw}\` đứng một mình, không đi sau \`if\` nào.`, hint: `Dòng \`${p.kw}\` phải thẳng hàng với dòng \`if\` của nó. Kiểm tra lại thụt lề.` } : { msg: `\`${p.kw}\` has no matching \`if\`.`, hint: `\`${p.kw}\` must line up with its \`if\`. Check the indentation.` },
  except_without_try: (p, l) => l === 'vi' ? { msg: `\`${p.kw}\` phải đi sau một khối \`try:\`.`, hint: '' } : { msg: `\`${p.kw}\` must follow a \`try:\` block.`, hint: '' },
  try_without_except: (p, l) => l === 'vi' ? { msg: 'Khối `try:` cần có `except` hoặc `finally` phía sau.', hint: '' } : { msg: 'A `try:` block needs an `except` or `finally`.', hint: '' },
  for_missing_in: (p, l) => l === 'vi' ? { msg: 'Vòng lặp `for` thiếu từ `in`.', hint: 'Ví dụ: `for i in range(4):`.' } : { msg: 'The `for` loop is missing `in`.', hint: 'Example: `for i in range(4):`.' },
  def_needs_name: (p, l) => l === 'vi' ? { msg: 'Sau `def` cần có tên hàm.', hint: 'Ví dụ: `def ve_hinh_vuong():`.' } : { msg: '`def` needs a function name.', hint: 'Example: `def draw_square():`.' },
  def_needs_parens: (p, l) => l === 'vi' ? { msg: `Hàm \`${p.name}\` thiếu cặp ngoặc tròn \`()\`.`, hint: `Viết \`def ${p.name}():\`.` } : { msg: `Function \`${p.name}\` is missing \`()\`.`, hint: `Write \`def ${p.name}():\`.` },
  duplicate_param: (p, l) => l === 'vi' ? { msg: `Tham số \`${p.name}\` bị lặp lại.`, hint: 'Mỗi tham số phải có tên khác nhau.' } : { msg: `Parameter \`${p.name}\` is repeated.`, hint: '' },
  non_default_after_default: (p, l) => l === 'vi' ? { msg: `Tham số \`${p.name}\` không có giá trị mặc định nhưng đứng sau tham số có giá trị mặc định.`, hint: 'Đưa các tham số có `=` ra phía sau.' } : { msg: `Parameter \`${p.name}\` without a default follows one with a default.`, hint: 'Move parameters with `=` to the end.' },
  positional_after_keyword: (p, l) => l === 'vi' ? { msg: 'Giá trị không có tên đứng sau giá trị có tên.', hint: 'Đặt các giá trị dạng `ten=...` ở cuối.' } : { msg: 'A positional argument follows a keyword argument.', hint: 'Put `name=...` arguments last.' },
  duplicate_keyword_arg: (p, l) => l === 'vi' ? { msg: `Giá trị \`${p.name}=\` bị lặp lại.`, hint: '' } : { msg: `Keyword \`${p.name}=\` is repeated.`, hint: '' },
  ternary_needs_else: (p, l) => l === 'vi' ? { msg: 'Biểu thức `a if điều_kiện` cần có `else`.', hint: 'Ví dụ: `"lớn" if x > 5 else "nhỏ"`.' } : { msg: '`a if condition` needs an `else`.', hint: 'Example: `"big" if x > 5 else "small"`.' },
  compound_on_same_line: (p, l) => l === 'vi' ? { msg: `Lệnh \`${p.kw}\` phải bắt đầu ở một dòng mới.`, hint: '' } : { msg: `\`${p.kw}\` must start on its own line.`, hint: '' },
  class_unsupported: (p, l) => l === 'vi' ? { msg: 'Lớp (`class`) chưa được hỗ trợ trong ứng dụng này.', hint: 'Hãy dùng hàm (`def`) và danh sách/từ điển.' } : { msg: 'Classes (`class`) are not supported yet.', hint: 'Use functions, lists and dictionaries.' },
  with_unsupported: (p, l) => l === 'vi' ? { msg: 'Lệnh `with` chưa được hỗ trợ.', hint: '' } : { msg: '`with` is not supported.', hint: '' },
  feature_unsupported: (p, l) => l === 'vi' ? { msg: `\`${p.name}\` chưa được hỗ trợ trong ứng dụng này.`, hint: '' } : { msg: `\`${p.name}\` is not supported here.`, hint: '' },
  bytes_unsupported: (p, l) => l === 'vi' ? { msg: 'Chuỗi byte (`b"..."`) chưa được hỗ trợ.', hint: 'Hãy dùng chuỗi thường.' } : { msg: 'Byte strings are not supported.', hint: 'Use normal strings.' },
  return_outside_function: (p, l) => l === 'vi' ? { msg: '`return` chỉ dùng được bên trong một hàm (`def`).', hint: 'Có thể em quên thụt lề dòng này vào trong hàm.' } : { msg: '`return` only works inside a function.', hint: 'Maybe this line should be indented inside the function.' },
  break_outside_loop: (p, l) => l === 'vi' ? { msg: '`break` chỉ dùng được bên trong vòng lặp.', hint: 'Kiểm tra lại thụt lề: dòng này phải nằm trong `for` hoặc `while`.' } : { msg: '`break` only works inside a loop.', hint: 'Check the indentation.' },
  continue_outside_loop: (p, l) => l === 'vi' ? { msg: '`continue` chỉ dùng được bên trong vòng lặp.', hint: '' } : { msg: '`continue` only works inside a loop.', hint: '' },
  nonlocal_not_found: (p, l) => l === 'vi' ? { msg: `Không tìm thấy biến \`${p.name}\` ở hàm bên ngoài để dùng \`nonlocal\`.`, hint: '' } : { msg: `No outer variable \`${p.name}\` for \`nonlocal\`.`, hint: '' },
  nonlocal_at_module: (p, l) => l === 'vi' ? { msg: '`nonlocal` chỉ dùng trong hàm lồng nhau.', hint: '' } : { msg: '`nonlocal` only works in nested functions.', hint: '' },
  from_needs_import: (p, l) => l === 'vi' ? { msg: `Sau \`from ${p.module}\` cần có \`import\`.`, hint: `Ví dụ: \`from ${p.module} import *\`.` } : { msg: `\`from ${p.module}\` must be followed by \`import\`.`, hint: '' },
  // ---------------------------------------------------------------- khi chạy
  name_not_defined: (p, l) => nameNotDefined(p, l),
  unbound_local: (p, l) => l === 'vi'
    ? { msg: `Biến \`${p.name}\` được dùng trong hàm \`${p.func}\` trước khi có giá trị.`, hint: p.isGlobal ? `Nếu em muốn dùng biến \`${p.name}\` ở bên ngoài hàm, hãy thêm dòng \`global ${p.name}\` ở đầu hàm.` : `Hãy gán giá trị cho \`${p.name}\` trước khi dùng.` }
    : { msg: `Variable \`${p.name}\` is used in \`${p.func}\` before it has a value.`, hint: p.isGlobal ? `To use the outside variable, add \`global ${p.name}\` at the start of the function.` : `Give \`${p.name}\` a value first.` },
  unbound_free: (p, l) => l === 'vi' ? { msg: `Biến \`${p.name}\` chưa có giá trị.`, hint: '' } : { msg: `Variable \`${p.name}\` has no value yet.`, hint: '' },
  zero_division: (p, l) => l === 'vi' ? { msg: 'Không thể chia một số cho 0.', hint: 'Kiểm tra số chia (số đứng sau `/`, `//` hoặc `%`) trước khi chia, ví dụ `if b != 0:`.' } : { msg: 'You cannot divide by zero.', hint: 'Check the divisor first, e.g. `if b != 0:`.' },
  bad_operand: (p, l) => badOperand(p, l),
  bad_unary: (p, l) => l === 'vi' ? { msg: `Không thể dùng \`${p.op}\` với ${typeVi(p.type)}.`, hint: '' } : { msg: `Can't use \`${p.op}\` on \`${p.type}\`.`, hint: '' },
  bad_compare: (p, l) => l === 'vi'
    ? { msg: `Không thể so sánh ${typeVi(p.left)} với ${typeVi(p.right)} bằng \`${p.op}\`.`, hint: p.left === 'str' || p.right === 'str' ? 'Nếu là số ở dạng chữ (ví dụ từ `input()`), hãy đổi sang số bằng `int(...)`.' : '' }
    : { msg: `Can't compare \`${p.left}\` and \`${p.right}\` with \`${p.op}\`.`, hint: p.left === 'str' || p.right === 'str' ? 'If it is a number stored as text, convert it with `int(...)`.' : '' },
  index_out_of_range: (p, l) => indexOut(p, l),
  key_error: (p, l) => l === 'vi'
    ? { msg: `Từ điển không có khóa ${p.key}.`, hint: (p.keys && p.keys.length ? `Các khóa đang có: ${p.keys.join(', ')}. ` : '') + 'Dùng `.get(khoa, mac_dinh)` nếu không chắc khóa có tồn tại.' }
    : { msg: `The dictionary has no key ${p.key}.`, hint: (p.keys && p.keys.length ? `Existing keys: ${p.keys.join(', ')}. ` : '') + 'Use `.get(key, default)` if unsure.' },
  not_iterable: (p, l) => l === 'vi'
    ? { msg: `Không thể lặp qua ${typeVi(p.type)}.`, hint: p.type === 'int' ? 'Muốn lặp N lần, hãy dùng `range(N)`, ví dụ `for i in range(5):`.' : 'Vòng lặp `for` cần một danh sách, chuỗi hoặc `range(...)`.' }
    : { msg: `You can't loop over \`${p.type}\`.`, hint: p.type === 'int' ? 'To repeat N times use `range(N)`, e.g. `for i in range(5):`.' : '`for` needs a list, string or `range(...)`.' },
  not_callable: (p, l) => l === 'vi'
    ? { msg: `${capitalize(typeVi(p.type))} không phải là hàm nên không gọi được bằng \`()\`.`, hint: 'Có thể em đã đặt tên biến trùng với tên hàm, hoặc thừa dấu ngoặc `()`.' }
    : { msg: `A \`${p.type}\` is not a function, so it can't be called with \`()\`.`, hint: 'Maybe a variable has the same name as a function, or there are extra `()`.' },
  need_int: (p, l) => l === 'vi'
    ? { msg: `Ở đây cần một số nguyên, nhưng em đưa vào ${typeVi(p.type)}.`, hint: p.type === 'float' ? 'Đổi sang số nguyên bằng `int(...)` hoặc `round(...)`.' : p.type === 'str' ? 'Đổi chữ thành số bằng `int(...)`.' : '' }
    : { msg: `A whole number is needed here, but got \`${p.type}\`.`, hint: p.type === 'float' ? 'Convert with `int(...)` or `round(...)`.' : '' },
  range_float: (p, l) => l === 'vi' ? { msg: `\`range()\` chỉ nhận số nguyên, nhưng em đưa vào \`${p.value}\`.`, hint: 'Dùng `int(...)` hoặc `round(...)` để đổi sang số nguyên.' } : { msg: `\`range()\` only accepts whole numbers, but got \`${p.value}\`.`, hint: 'Use `int(...)` or `round(...)`.' },
  need_number: (p, l) => l === 'vi'
    ? { msg: `\`${p.func}\` cần một số${p.arg ? ` (${p.arg})` : ''}, nhưng em đưa vào ${typeVi(p.type)}${p.value ? ` \`${p.value}\`` : ''}.`, hint: p.type === 'str' ? 'Bỏ dấu nháy quanh số, hoặc đổi chữ sang số bằng `int(...)`.' : '' }
    : { msg: `\`${p.func}\` needs a number${p.arg ? ` (${p.arg})` : ''}, but got \`${p.type}\`${p.value ? ` \`${p.value}\`` : ''}.`, hint: p.type === 'str' ? 'Remove the quotes around the number, or convert it with `int(...)`.' : '' },
  need_str: (p, l) => l === 'vi' ? { msg: `Ở đây cần chữ (chuỗi), nhưng em đưa vào ${typeVi(p.type)}.`, hint: 'Đổi sang chữ bằng `str(...)`.' } : { msg: `Text (str) is needed here, but got \`${p.type}\`.`, hint: 'Convert with `str(...)`.' },
  unhashable: (p, l) => l === 'vi' ? { msg: `Không thể dùng ${typeVi(p.type)} làm khóa của từ điển hoặc phần tử của tập hợp.`, hint: 'Hãy dùng tuple thay cho danh sách, ví dụ `(1, 2)`.' } : { msg: `\`${p.type}\` can't be a dict key or set item.`, hint: 'Use a tuple instead, e.g. `(1, 2)`.' },
  bad_index_type: (p, l) => l === 'vi' ? { msg: `Vị trí trong ${typeVi(p.container)} phải là số nguyên, không phải ${typeVi(p.type)}.`, hint: p.type === 'float' ? 'Dùng `int(...)` hoặc phép chia lấy nguyên `//`.' : '' } : { msg: `Indexes must be whole numbers, not \`${p.type}\`.`, hint: p.type === 'float' ? 'Use `int(...)` or `//`.' : '' },
  not_subscriptable: (p, l) => l === 'vi' ? { msg: `Không thể dùng \`[...]\` với ${typeVi(p.type)}.`, hint: p.type === 'function' || p.type === 'builtin_function_or_method' ? 'Gọi hàm thì dùng ngoặc tròn `()`, không phải ngoặc vuông.' : '' } : { msg: `\`[...]\` can't be used on \`${p.type}\`.`, hint: p.type === 'function' ? 'Call functions with `()`, not `[]`.' : '' },
  no_item_assign: (p, l) => l === 'vi' ? { msg: `Không thể sửa từng phần tử của ${typeVi(p.type)}.`, hint: p.type === 'str' ? 'Chuỗi không thay đổi được; hãy tạo chuỗi mới, ví dụ dùng `.replace(...)`.' : p.type === 'tuple' ? 'Tuple không thay đổi được; hãy dùng danh sách `[...]`.' : '' } : { msg: `Items of \`${p.type}\` can't be changed.`, hint: p.type === 'str' ? 'Strings are immutable; build a new one, e.g. with `.replace(...)`.' : '' },
  no_len: (p, l) => l === 'vi' ? { msg: `${capitalize(typeVi(p.type))} không có độ dài (\`len\`).`, hint: '' } : { msg: `\`${p.type}\` has no length.`, hint: '' },
  module_no_attr: (p, l) => moduleNoAttr(p, l),
  no_attr: (p, l) => l === 'vi'
    ? { msg: `${capitalize(typeVi(p.type))} không có \`.${p.name}\`.`, hint: sugg(p.suggestion, l) || (p.type === 'NoneType' ? 'Biến này đang là `None`; có thể một hàm đã không `return` giá trị.' : '') }
    : { msg: `\`${p.type}\` has no \`.${p.name}\`.`, hint: sugg(p.suggestion, l) || (p.type === 'NoneType' ? 'This value is `None`; maybe a function did not return anything.' : '') },
  readonly_attr: (p, l) => l === 'vi' ? { msg: `Không thể gán giá trị cho \`${p.name}\`.`, hint: p.type && p.type.includes('robot') ? 'Hãy dùng lệnh của robot, ví dụ `robot.forward(10)`.' : '' } : { msg: `You can't set \`${p.name}\`.`, hint: '' },
  too_many_args: (p, l) => l === 'vi'
    ? { msg: `Hàm \`${p.func}\` nhận ${p.expected} giá trị, nhưng em đưa vào ${p.given}.`, hint: 'Kiểm tra lại số giá trị trong ngoặc khi gọi hàm.' }
    : { msg: `\`${p.func}\` takes ${p.expected} value(s) but got ${p.given}.`, hint: 'Check how many values you pass.' },
  missing_args: (p, l) => l === 'vi'
    ? { msg: `Hàm \`${p.func}\` còn thiếu giá trị cho: ${p.names.map((n) => '`' + n + '`').join(', ')}.`, hint: `Khi gọi hàm hãy đưa đủ ${p.count + ' '}giá trị, ví dụ \`${p.func}(...)\`.` }
    : { msg: `\`${p.func}\` is missing: ${p.names.map((n) => '`' + n + '`').join(', ')}.`, hint: 'Pass all required values.' },
  unexpected_kwarg: (p, l) => l === 'vi' ? { msg: `Hàm \`${p.func}\` không có tham số tên \`${p.name}\`.`, hint: sugg(p.suggestion, l) } : { msg: `\`${p.func}\` has no parameter \`${p.name}\`.`, hint: sugg(p.suggestion, l) },
  multiple_values: (p, l) => l === 'vi' ? { msg: `Tham số \`${p.name}\` của hàm \`${p.func}\` nhận hai giá trị.`, hint: '' } : { msg: `\`${p.func}\` got two values for \`${p.name}\`.`, hint: '' },
  builtin_arg_count: (p, l) => l === 'vi'
    ? { msg: `\`${p.func}()\` cần ${p.min === p.max ? p.min : (p.given < p.min ? 'ít nhất ' + p.min : 'nhiều nhất ' + p.max)} giá trị, nhưng em đưa vào ${p.given}.`, hint: '' }
    : { msg: `\`${p.func}()\` needs ${p.min === p.max ? p.min : (p.given < p.min ? 'at least ' + p.min : 'at most ' + p.max)} value(s) but got ${p.given}.`, hint: '' },
  recursion: (p, l) => l === 'vi' ? { msg: `Hàm${p.func ? ' `' + p.func + '`' : ''} gọi lại chính nó quá nhiều lần (không bao giờ dừng).`, hint: 'Hàm đệ quy cần một điều kiện dừng, ví dụ `if n == 0: return`.' } : { msg: `The function${p.func ? ' `' + p.func + '`' : ''} calls itself too many times.`, hint: 'A recursive function needs a stopping condition.' },
  int_parse: (p, l) => l === 'vi'
    ? { msg: `Không thể đổi \`"${p.text}"\` thành số nguyên.`, hint: p.isFloat ? 'Đây là số thập phân; hãy dùng `float(...)`.' : 'Chuỗi chỉ được chứa chữ số, ví dụ `int("42")`.' }
    : { msg: `Can't convert \`"${p.text}"\` to a whole number.`, hint: p.isFloat ? 'It is a decimal; use `float(...)`.' : 'The text must contain only digits, e.g. `int("42")`.' },
  float_parse: (p, l) => l === 'vi' ? { msg: `Không thể đổi \`"${p.text}"\` thành số thực.`, hint: 'Số thập phân dùng dấu chấm, ví dụ `"3.5"` (không phải `"3,5"`).' } : { msg: `Can't convert \`"${p.text}"\` to a number.`, hint: 'Use a dot for decimals, e.g. `"3.5"`.' },
  unpack_count: (p, l) => l === 'vi' ? { msg: `Số biến bên trái (${p.expected}) không bằng số giá trị bên phải (${p.got}).`, hint: '' } : { msg: `Number of names (${p.expected}) doesn't match number of values (${p.got}).`, hint: '' },
  empty_minmax: (p, l) => l === 'vi' ? { msg: `\`${p.func}()\` không dùng được với danh sách rỗng.`, hint: 'Kiểm tra danh sách có phần tử trước, ví dụ `if ds:`.' } : { msg: `\`${p.func}()\` of an empty list.`, hint: 'Check that the list is not empty first.' },
  pop_empty: (p, l) => l === 'vi' ? { msg: 'Không thể lấy ra phần tử từ danh sách rỗng.', hint: '' } : { msg: 'Cannot pop from an empty list.', hint: '' },
  remove_missing: (p, l) => l === 'vi' ? { msg: `\`${p.value}\` không có trong danh sách nên không xóa được.`, hint: 'Kiểm tra bằng `if x in ds:` trước khi xóa.' } : { msg: `\`${p.value}\` is not in the list.`, hint: 'Check with `if x in lst:` first.' },
  not_in_list: (p, l) => l === 'vi' ? { msg: `\`${p.value}\` không có trong danh sách.`, hint: '' } : { msg: `\`${p.value}\` is not in the list.`, hint: '' },
  no_module: (p, l) => l === 'vi' ? { msg: `Không có thư viện \`${p.name}\` trong ứng dụng.`, hint: `Các thư viện có sẵn: ${(p.available || []).map((x) => '`' + x + '`').join(', ')}.` } : { msg: `There is no module \`${p.name}\` here.`, hint: `Available: ${(p.available || []).map((x) => '`' + x + '`').join(', ')}.` },
  cannot_import_name: (p, l) => l === 'vi' ? { msg: `Thư viện \`${p.module}\` không có \`${p.name}\`.`, hint: sugg(p.suggestion, l) } : { msg: `\`${p.module}\` has no \`${p.name}\`.`, hint: sugg(p.suggestion, l) },
  eof_input: (p, l) => l === 'vi' ? { msg: 'Chương trình gọi `input()` nhiều hơn số dòng dữ liệu vào của bài.', hint: 'Đọc đúng số dòng đề bài cho; nhiều số trên một dòng thì dùng `input().split()`.' } : { msg: 'The program called `input()` more times than there are input lines.', hint: 'Read exactly the lines the task gives; for several numbers on one line use `input().split()`.' },
  turtle_color: (p, l) => l === 'vi'
    ? { msg: 'Rùa không biết màu `' + p.value + '`.', hint: 'Dùng tên màu tiếng Anh (' + p.names + ') hoặc mã màu như `"#FF8800"`.' }
    : { msg: 'Unknown turtle colour `' + p.value + '`.', hint: 'Use a colour name (' + p.names + ') or a code like `"#FF8800"`.' },
  math_domain: (p, l) => l === 'vi' ? { msg: `Giá trị không hợp lệ cho \`math.${p.func}\` (ví dụ căn bậc hai của số âm).`, hint: '' } : { msg: `Invalid value for \`math.${p.func}\`.`, hint: '' },
  join_non_str: (p, l) => l === 'vi' ? { msg: `\`.join()\` chỉ nối được chữ, nhưng phần tử thứ ${p.index} là ${typeVi(p.type)}.`, hint: 'Đổi sang chữ trước: `", ".join(str(x) for x in ds)`.' } : { msg: `\`.join()\` needs text, but item ${p.index} is \`${p.type}\`.`, hint: 'Convert first: `", ".join(str(x) for x in lst)`.' },
  in_string_needs_str: (p, l) => l === 'vi' ? { msg: `Phép \`in\` với chuỗi cần một chuỗi ở bên trái, không phải ${typeVi(p.type)}.`, hint: '' } : { msg: `\`in <string>\` needs a string on the left, not \`${p.type}\`.`, hint: '' },
  sum_strings: (p, l) => l === 'vi' ? { msg: '`sum()` không cộng được chữ.', hint: 'Dùng `"".join(...)` để nối chữ.' } : { msg: '`sum()` cannot add strings.', hint: 'Use `"".join(...)`.' },
  too_big: (p, l) => l === 'vi' ? { msg: 'Dữ liệu tạo ra quá lớn.', hint: 'Kiểm tra lại phép nhân chuỗi/danh sách hoặc vòng lặp.' } : { msg: 'The data is too large.', hint: '' },
  int_too_large: (p, l) => l === 'vi' ? { msg: 'Số quá lớn để tính.', hint: '' } : { msg: 'The number is too large.', hint: '' },
  float_overflow: (p, l) => l === 'vi' ? { msg: 'Kết quả số thực quá lớn.', hint: '' } : { msg: 'The float result is too large.', hint: '' },
  complex_result: (p, l) => l === 'vi' ? { msg: 'Lũy thừa số âm với số mũ thập phân không có kết quả là số thực.', hint: '' } : { msg: 'A negative number to a fractional power is not a real number.', hint: '' },
  suspend_in_callback: (p, l) => l === 'vi' ? { msg: 'Không thể dùng lệnh điều khiển robot hoặc lệnh chờ bên trong hàm dùng cho `sorted`, `map`, `filter`...', hint: 'Hãy dùng vòng lặp `for` bình thường.' } : { msg: "Robot or wait commands can't be used inside a function passed to sorted/map/filter.", hint: 'Use a normal `for` loop.' },
  callback_too_long: (p, l) => l === 'vi' ? { msg: 'Hàm dùng trong `sorted`/`map`/`filter` chạy quá lâu.', hint: 'Có thể có vòng lặp vô hạn bên trong.' } : { msg: 'A function used by sorted/map/filter ran too long.', hint: 'Check for an infinite loop.' },
  format_error: (p, l) => l === 'vi' ? { msg: 'Định dạng số/chữ không hợp lệ.', hint: 'Ví dụ đúng: `f"{x:.2f}"`.' } : { msg: 'Invalid format.', hint: 'Example: `f"{x:.2f}"`.' },
  format_args: (p, l) => l === 'vi' ? { msg: 'Số giá trị không khớp với số chỗ `%` trong chuỗi.', hint: '' } : { msg: 'The number of values does not match the `%` placeholders.', hint: '' },
  negative_wait: (p, l) => l === 'vi' ? { msg: 'Thời gian chờ không được là số âm.', hint: '' } : { msg: 'Wait time cannot be negative.', hint: '' },
  system_exit: (p, l) => l === 'vi' ? { msg: 'Chương trình đã dừng bằng `exit()`.', hint: '' } : { msg: 'The program stopped with `exit()`.', hint: '' },
  internal_error: (p, l) => l === 'vi' ? { msg: 'Ứng dụng gặp lỗi nội bộ khi chạy chương trình này.', hint: 'Hãy báo cho thầy cô. Chi tiết: ' + p.message } : { msg: 'Internal error while running this program.', hint: 'Please tell your teacher. Details: ' + p.message },
  // ---------------------------------------------------------------- robot
  robot_arg_count: (p, l) => l === 'vi'
    ? { msg: `\`robot.${p.func}\` cần ${p.min === p.max ? p.min : p.min + '–' + p.max} giá trị, nhưng em đưa vào ${p.given}.`, hint: p.example ? `Ví dụ: \`${p.example}\`.` : '' }
    : { msg: `\`robot.${p.func}\` needs ${p.min === p.max ? p.min : p.min + '–' + p.max} value(s) but got ${p.given}.`, hint: p.example ? `Example: \`${p.example}\`.` : '' },
  robot_need_number: (p, l) => l === 'vi'
    ? { msg: `\`robot.${p.func}\` cần một số, nhưng em đưa vào ${typeVi(p.type)}${p.value ? ' `' + p.value + '`' : ''}.`, hint: (p.type === 'str' ? 'Bỏ dấu nháy quanh số. ' : '') + (p.example ? `Ví dụ: \`${p.example}\`.` : '') }
    : { msg: `\`robot.${p.func}\` needs a number, but got \`${p.type}\`${p.value ? ' `' + p.value + '`' : ''}.`, hint: (p.type === 'str' ? 'Remove the quotes around the number. ' : '') + (p.example ? `Example: \`${p.example}\`.` : '') },
  robot_bad_number: (p, l) => l === 'vi' ? { msg: `Giá trị \`${p.value}\` không dùng được cho \`robot.${p.func}\`.`, hint: p.range ? `Hãy dùng số trong khoảng ${p.range}.` : '' } : { msg: `\`${p.value}\` can't be used for \`robot.${p.func}\`.`, hint: p.range ? `Use a number in ${p.range}.` : '' },
  robot_bad_color: (p, l) => l === 'vi' ? { msg: `Robot không biết màu \`${p.value}\`.`, hint: `Các màu có thể dùng: ${p.colors}.` } : { msg: `Unknown color \`${p.value}\`.`, hint: `Available colors: ${p.colors}.` },
  robot_no_device: (p, l) => {
    const vi = { eye: 'cảm biến màu (Eye Sensor)', bumper: 'nút đệm hay Touch LED (Bumper)', ledBumper: 'Touch LED (LED Bumper)', claw: 'động cơ tay kẹp' }[p.device] || p.device;
    const en = { eye: 'Optical (Eye) Sensor', bumper: 'Bumper Switch or Touch LED', ledBumper: 'Touch LED (LED Bumper)', claw: 'claw motor' }[p.device] || p.device;
    return l === 'vi'
      ? { msg: `Robot của em chưa có ${vi} (hoặc chưa cắm dây).`, hint: 'Vào Xưởng lắp ráp, gắn thiết bị lên robot rồi chọn cổng trên bộ não trong bảng "Kiểm tra robot" — hoặc chọn "Robot chuẩn" ở đầu sân.' }
      : { msg: `Your robot has no ${en} (or it isn't plugged in).`, hint: 'In the Robot workshop, add it to your robot and pick a Brain port in "Robot check" — or choose "Standard robot" above the field.' };
  },
  robot_need_str: (p, l) => l === 'vi' ? { msg: `\`robot.${p.func}\` cần tên màu dạng chữ, ví dụ \`"red"\`.`, hint: '' } : { msg: `\`robot.${p.func}\` needs a color name, e.g. \`"red"\`.`, hint: '' },
  // ---------------------------------------------------------------- cảnh báo khi đang gõ (lint)
  lint_not_called: (p, l) => {
    if (p.inTest) {
      return l === 'vi'
        ? { msg: `\`${p.name}\` thiếu dấu ngoặc \`()\` nên điều kiện này luôn được coi là đúng.`, hint: `Viết \`${p.name}()\` để đọc giá trị cảm biến.` }
        : { msg: `\`${p.name}\` is missing \`()\`, so this condition is always true.`, hint: `Write \`${p.name}()\` to read the sensor.` };
    }
    return l === 'vi'
      ? { msg: `\`${p.name}\` thiếu dấu ngoặc \`()\` nên robot sẽ không làm gì cả.`, hint: p.hasParams ? `Viết kèm giá trị trong ngoặc, ví dụ \`${p.name}(50)\`.` : `Viết \`${p.name}()\`.` }
      : { msg: `\`${p.name}\` is missing \`()\`, so the robot will not do anything.`, hint: p.hasParams ? `Put a value in the brackets, e.g. \`${p.name}(50)\`.` : `Write \`${p.name}()\`.` };
  },
  lint_color_name: (p, l) => l === 'vi'
    ? { msg: `\`robot.${p.func}()\` trả về tên màu tiếng Anh viết thường, nên so sánh với \`"${p.value}"\` sẽ luôn sai.`, hint: `Hãy viết \`"${p.suggestion}"\`.` }
    : { msg: `\`robot.${p.func}()\` returns a lowercase English color name, so comparing with \`"${p.value}"\` is always false.`, hint: `Write \`"${p.suggestion}"\` instead.` },
  lint_color_unknown: (p, l) => l === 'vi'
    ? { msg: `Robot không có màu \`"${p.value}"\` nên phép so sánh này luôn sai.`, hint: `Các màu cảm biến có thể trả về: ${p.colors}.` }
    : { msg: `There is no color \`"${p.value}"\`, so this comparison is always false.`, hint: `Colors the sensor can return: ${p.colors}.` },
  lint_no_robot: (p, l) => (l === 'vi'
    ? { msg: 'Ở Level 3 không có robot — đây là phòng lập trình Python thuần.', hint: 'In kết quả bằng `print()`, đọc dữ liệu bằng `input()`, muốn vẽ thì dùng `import turtle`.' }
    : { msg: 'There is no robot in Level 3 — this is a pure Python lab.', hint: 'Print with `print()`, read input with `input()`, and draw with `import turtle`.' }),
  lint_undefined: (p, l) => {
    const imp = ['math', 'random', 'time'].includes(p.name);
    if (imp) {
      return l === 'vi'
        ? { msg: `Chưa nhập thư viện \`${p.name}\`.`, hint: `Thêm dòng \`import ${p.name}\` ở đầu chương trình.` }
        : { msg: `The \`${p.name}\` module is not imported.`, hint: `Add \`import ${p.name}\` at the top of the program.` };
    }
    return l === 'vi'
      ? { msg: `Chưa thấy \`${p.name}\` được gán giá trị ở đâu cả.`, hint: sugg(p.suggestion, l) || `Nếu là biến, hãy gán giá trị trước (ví dụ \`${p.name} = 0\`). Nếu là chữ, hãy đặt trong dấu nháy.` }
      : { msg: `\`${p.name}\` is never given a value.`, hint: sugg(p.suggestion, l) || `If it is a variable, give it a value first (e.g. \`${p.name} = 0\`). If it is text, put it in quotes.` };
  },
};

function exampleFor(kind) {
  switch (kind) {
    case 'if': return 'if x > 5:';
    case 'elif': return 'elif x > 2:';
    case 'else': return 'else:';
    case 'while': return 'while x < 10:';
    case 'for': return 'for i in range(4):';
    case 'def': return 'def ve_hinh():';
    case 'try': return 'try:';
    case 'except': return 'except ValueError:';
    case 'finally': return 'finally:';
    default: return kind + ':';
  }
}

function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

const LOWER_HINTS = { true: 'True', false: 'False', none: 'None', null: 'None', TRUE: 'True', FALSE: 'False' };

function nameNotDefined(p, l) {
  const fixed = LOWER_HINTS[p.name];
  if (fixed) {
    return l === 'vi'
      ? { msg: `Python không biết \`${p.name}\`.`, hint: `Trong Python viết là \`${fixed}\` (chữ cái đầu viết hoa).` }
      : { msg: `Python does not know \`${p.name}\`.`, hint: `In Python it is written \`${fixed}\` (capital first letter).` };
  }
  if (/^(forward|backward|turn_left|turn_right|turn_to|drive|stop|set_speed|wait|pen_down|pen_up|pen_color|pen_width|say|led|beep|distance|heading|arm_up|arm_down|grab|release|is_holding|object_color|is_bumped|brightness)$/.test(p.name)) {
    return l === 'vi'
      ? { msg: `Python không biết \`${p.name}\`.`, hint: `Lệnh của robot cần viết kèm \`robot.\` ở trước, ví dụ \`robot.${p.name}(...)\`.` }
      : { msg: `Python does not know \`${p.name}\`.`, hint: `Robot commands start with \`robot.\`, e.g. \`robot.${p.name}(...)\`.` };
  }
  if (['math', 'random', 'time'].includes(p.name)) {
    return l === 'vi'
      ? { msg: `Chưa nhập thư viện \`${p.name}\`.`, hint: `Thêm dòng \`import ${p.name}\` ở đầu chương trình.` }
      : { msg: `The \`${p.name}\` module is not imported.`, hint: `Add \`import ${p.name}\` at the top of the program.` };
  }
  if (p.suggestion) {
    return l === 'vi'
      ? { msg: `Python không biết \`${p.name}\` là gì.`, hint: sugg(p.suggestion, l) }
      : { msg: `Python does not know what \`${p.name}\` is.`, hint: sugg(p.suggestion, l) };
  }
  return l === 'vi'
    ? { msg: `Python không biết \`${p.name}\` là gì.`, hint: 'Nếu đây là biến, hãy gán giá trị cho nó trước khi dùng (ví dụ `' + p.name + ' = 0`). Nếu là chữ, hãy đặt trong dấu nháy: `"' + p.name + '"`.' }
    : { msg: `Python does not know what \`${p.name}\` is.`, hint: `If it is a variable, give it a value first (e.g. \`${p.name} = 0\`). If it is text, put it in quotes: \`"${p.name}"\`.` };
}

function badOperand(p, l) {
  const strInt = (p.left === 'str' && (p.right === 'int' || p.right === 'float')) || ((p.left === 'int' || p.left === 'float') && p.right === 'str');
  if (p.op === '+' && strInt) {
    return l === 'vi'
      ? { msg: 'Không thể cộng chữ với số.', hint: 'Đổi số thành chữ bằng `str(...)`, ví dụ `"Điểm: " + str(diem)`, hoặc dùng f-string: `f"Điểm: {diem}"`.' }
      : { msg: "You can't add text and a number.", hint: 'Convert the number with `str(...)`, e.g. `"Score: " + str(score)`, or use `f"Score: {score}"`.' };
  }
  if (p.left === 'NoneType' || p.right === 'NoneType') {
    return l === 'vi'
      ? { msg: `Không thể dùng \`${p.op}\` với \`None\`.`, hint: 'Có thể một hàm đã quên `return` giá trị.' }
      : { msg: `Can't use \`${p.op}\` with \`None\`.`, hint: 'Maybe a function forgot to `return` a value.' };
  }
  return l === 'vi'
    ? { msg: `Không thể dùng phép \`${p.op}\` giữa ${typeVi(p.left)} và ${typeVi(p.right)}.`, hint: '' }
    : { msg: `Can't use \`${p.op}\` between \`${p.left}\` and \`${p.right}\`.`, hint: '' };
}

function indexOut(p, l) {
  const kindVi = { list: 'Danh sách', tuple: 'Bộ (tuple)', string: 'Chuỗi', range: 'Dãy range' }[p.kind] || 'Danh sách';
  const kindEn = { list: 'The list', tuple: 'The tuple', string: 'The string', range: 'The range' }[p.kind] || 'The list';
  if (p.length === 0) {
    return l === 'vi'
      ? { msg: `${kindVi} đang rỗng (không có phần tử nào) nên không lấy được vị trí ${p.index}.`, hint: '' }
      : { msg: `${kindEn} is empty, so position ${p.index} does not exist.`, hint: '' };
  }
  return l === 'vi'
    ? { msg: `${kindVi} chỉ có ${p.length} phần tử (vị trí từ 0 đến ${p.length - 1}), nhưng em dùng vị trí ${p.index}.`, hint: 'Nhớ rằng vị trí đầu tiên là 0, vị trí cuối là `len(...) - 1`.' }
    : { msg: `${kindEn} has ${p.length} item(s) (positions 0 to ${p.length - 1}), but you used ${p.index}.`, hint: 'Remember: the first position is 0, the last is `len(...) - 1`.' };
}

function moduleNoAttr(p, l) {
  if (p.module === 'robot') {
    return l === 'vi'
      ? { msg: `Robot không có lệnh \`${p.name}\`.`, hint: sugg(p.suggestion ? 'robot.' + p.suggestion : null, l) || 'Xem danh sách lệnh trong trang Trợ giúp.' }
      : { msg: `The robot has no command \`${p.name}\`.`, hint: sugg(p.suggestion ? 'robot.' + p.suggestion : null, l) || 'See the Help page for all commands.' };
  }
  return l === 'vi'
    ? { msg: `Thư viện \`${p.module}\` không có \`${p.name}\`.`, hint: sugg(p.suggestion ? p.module + '.' + p.suggestion : null, l) }
    : { msg: `Module \`${p.module}\` has no \`${p.name}\`.`, hint: sugg(p.suggestion ? p.module + '.' + p.suggestion : null, l) };
}

// Kết quả kiểm tra khi đang gõ (lint.js) -> { title, message, hint }
export function friendlyDiagnostic(diag, lang = 'vi') {
  const l = lang === 'en' ? 'en' : 'vi';
  const e = diag.err;
  const fe = friendlyError(e.isPySyntaxError ? e : { type: { name: e.kind }, code: e.code, params: e.params, message: '', line: diag.line }, l);
  if (diag.severity === 'warning') fe.title = l === 'vi' ? 'Lưu ý' : 'Note';
  return fe;
}

// Ngữ cảnh khi lỗi xảy ra bên trong hàm: "trong hàm ve_hinh (được gọi ở dòng 12)"
export function tracebackContext(err, lang = 'vi') {
  const tb = err && err.traceback;
  if (!tb || tb.length < 2) return '';
  const inner = tb[tb.length - 1];
  const caller = tb[tb.length - 2];
  if (!inner || inner.name.startsWith('<')) return '';
  return lang === 'en'
    ? `This happened inside the function \`${inner.name}\` (called on line ${caller.line}).`
    : `Lỗi xảy ra bên trong hàm \`${inner.name}\` (được gọi ở dòng ${caller.line}).`;
}

// err: PySyntaxError | PyException ; lang: 'vi' | 'en'
export function friendlyError(err, lang = 'vi') {
  const l = lang === 'en' ? 'en' : 'vi';
  const kind = err.isPySyntaxError ? err.kind : (err.type ? err.type.name : 'Exception');
  const titles = TITLES[l];
  const title = titles[kind] || kind;
  const fn = err.code && M[err.code];
  let msg = '', hint = '';
  if (fn) {
    try {
      const r = fn(err.params || {}, l);
      msg = r.msg; hint = r.hint || '';
    } catch (_) { msg = ''; }
  }
  if (!msg) {
    const text = err.isPySyntaxError ? '' : err.message;
    if (err.isPySyntaxError) msg = l === 'vi' ? 'Python không hiểu dòng code này.' : 'Python could not understand this line.';
    else {
      // lỗi do chính chương trình tạo ra bằng "raise" (không có mã riêng)
      msg = text ? `${kind}: ${text}` : kind;
      hint = l === 'vi' ? 'Lỗi này được tạo ra bởi lệnh `raise` trong chương trình của em.' : 'This error was raised by a `raise` statement in your program.';
    }
  }
  return {
    kind,
    title,
    message: msg,
    hint,
    line: err.line || 0,
    col: err.col || 0,
    raw: err.isPySyntaxError ? `${kind}` : `${kind}${err.message ? ': ' + err.message : ''}`,
  };
}
