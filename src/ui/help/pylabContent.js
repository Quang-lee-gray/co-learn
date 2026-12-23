// Trợ giúp của Level 3 (Python thuần — không robot): bắt đầu, Python cơ bản, rùa vẽ, lỗi thường gặp, phím tắt.
const T = (vi, en) => ({ vi, en });

export const PYLAB_START = [
  { id: 'pl-start-how', title: T('Làm một bài như thế nào?', 'How do I do a lesson?'),
    desc: T('Đọc **Đề bài** và các **ví dụ** ở cột bên trái. Viết code ở giữa. Bấm **Chạy** để thử: chọn "Chạy với ví dụ 1" thì chương trình tự nhận dữ liệu vào của ví dụ và so luôn với kết quả đúng. Khi thấy ổn, bấm **Nộp bài** — máy chấm với cả các **bộ test ẩn** và cho sao.',
      'Read the **Task** and the **examples** on the left. Write code in the middle. Press **Run** to try it: "Run with example 1" feeds the example input to your program and compares the output. When it looks right press **Submit** — it is checked against **hidden tests** too and you get stars.') },
  { id: 'pl-start-input', title: T('Dữ liệu vào và kết quả', 'Input and output'),
    desc: T('Mỗi lần gọi `input()` đọc **một dòng** dữ liệu vào. Kết quả là những gì em `print()` ra — phải giống kết quả đúng từng ký tự (khoảng trắng cuối dòng thì không sao). Khi chấm, câu hỏi trong `input("...")` không được tính nên em có thể để hoặc bỏ.',
      'Each `input()` reads **one line** of input. The output is what you `print()` — it must match the correct output character by character (trailing spaces are fine). When grading, the question inside `input("...")` is ignored, so you may keep or drop it.'),
    code: T('a = int(input())    # dòng 1\nb = int(input())    # dòng 2\nprint(a + b)', 'a = int(input())    # line 1\nb = int(input())    # line 2\nprint(a + b)') },
  { id: 'pl-start-stars', title: T('Cách được 3 sao', 'Getting 3 stars'),
    desc: T('1 sao: đúng mọi bộ test (bài vẽ: vẽ đúng hình mẫu). 2 và 3 sao: theo yêu cầu riêng của từng bài, ví dụ "có dùng vòng lặp `for`" hay "viết gọn trong 4 dòng" — xem mục **Cách tính sao** trong đề bài.',
      '1 star: pass every test (drawing lessons: match the target picture). 2 and 3 stars: extra goals of each lesson, e.g. "use a `for` loop" or "keep it within 4 lines" — see **How stars are earned** in the task.') },
  { id: 'pl-start-free', title: T('Lập trình tự do', 'Free coding'),
    desc: T('Ở trang chủ bấm **Lập trình tự do** để viết chương trình bất kỳ: hỏi – đáp với `input()`, tính toán, vẽ tranh bằng rùa… Chương trình được lưu trong **Dự án của em**.',
      'On the home page press **Free coding** to write any program: questions with `input()`, maths, turtle pictures… Your programs are saved in **Your projects**.') },
];

export const PYLAB_BASICS = [
  { id: 'plb-print', title: T('In ra: print', 'Printing: print'), desc: T('`print()` in chữ hoặc số; nhiều thứ cách nhau dấu phẩy thì tự thêm dấu cách. `end=""` để không xuống dòng.', '`print()` shows text or numbers; several items separated by commas get spaces between them. `end=""` stays on the same line.'),
    code: T('print("Xin chào!")\nprint("Tổng:", 3 + 4)\nprint("A", end="")\nprint("B")   # AB', 'print("Hello!")\nprint("Total:", 3 + 4)\nprint("A", end="")\nprint("B")   # AB') },
  { id: 'plb-vars', title: T('Biến', 'Variables'), desc: T('Biến là cái hộp có tên để cất giá trị. Dấu `=` là **gán** (cất vào hộp).', 'A variable is a named box for a value. `=` means **assign** (put into the box).'),
    code: T('ten = "Lan"\ntuoi = 10\ntuoi = tuoi + 1\nprint(ten, tuoi)   # Lan 11', 'name = "Lan"\nage = 10\nage = age + 1\nprint(name, age)   # Lan 11') },
  { id: 'plb-input', title: T('Nhập: input, int, float', 'Input: input, int, float'), desc: T('`input()` luôn trả về **chữ**. Đổi sang số nguyên bằng `int(...)`, số thực bằng `float(...)`. Nhiều số trên một dòng: `.split()`.', '`input()` always returns **text**. Turn it into a whole number with `int(...)`, a decimal with `float(...)`. Several numbers on one line: `.split()`.'),
    code: T('n = int(input())\na, b = map(int, input().split())\nds = list(map(int, input().split()))', 'n = int(input())\na, b = map(int, input().split())\nnums = list(map(int, input().split()))') },
  { id: 'plb-math', title: T('Phép tính', 'Arithmetic'), desc: T('`+ - * /`, lũy thừa `**`, chia lấy phần nguyên `//`, chia lấy dư `%`. Phép `/` luôn ra số thực.', '`+ - * /`, power `**`, whole division `//`, remainder `%`. `/` always gives a decimal.'),
    code: T('print(17 // 5, 17 % 5)   # 3 2\nprint(2 ** 10)           # 1024\nprint(7 / 2)             # 3.5\nprint(round(3.14159, 2)) # 3.14', 'print(17 // 5, 17 % 5)   # 3 2\nprint(2 ** 10)           # 1024\nprint(7 / 2)             # 3.5\nprint(round(3.14159, 2)) # 3.14') },
  { id: 'plb-if', title: T('Điều kiện: if / elif / else', 'Conditions: if / elif / else'), desc: T('So sánh: `== != < > <= >=`. Ghép điều kiện: `and`, `or`, `not`. Nhớ dấu `:` và thụt lề 4 dấu cách.', 'Compare with `== != < > <= >=`. Combine with `and`, `or`, `not`. Remember `:` and indent 4 spaces.'),
    code: T('d = 7\nif d >= 8:\n    print("Giỏi")\nelif d >= 5:\n    print("Đạt")\nelse:\n    print("Cố lên!")', 'd = 7\nif d >= 8:\n    print("Great")\nelif d >= 5:\n    print("Pass")\nelse:\n    print("Keep going!")') },
  { id: 'plb-for', title: T('Vòng lặp for', 'for loops'), desc: T('`range(5)` là 0, 1, 2, 3, 4; `range(1, 6)` là 1…5; `range(0, 10, 2)` đi từng bước 2. `for` cũng đi qua từng phần tử của danh sách hay từng chữ của chuỗi.', '`range(5)` is 0, 1, 2, 3, 4; `range(1, 6)` is 1…5; `range(0, 10, 2)` steps by 2. `for` also walks through a list or the letters of a string.'),
    code: T('tong = 0\nfor i in range(1, 11):\n    tong += i\nprint(tong)   # 55', 'total = 0\nfor i in range(1, 11):\n    total += i\nprint(total)   # 55') },
  { id: 'plb-while', title: T('Vòng lặp while', 'while loops'), desc: T('Lặp **chừng nào** điều kiện còn đúng. Nhớ thay đổi biến trong vòng lặp, nếu không sẽ lặp mãi. `break` thoát vòng lặp ngay.', 'Repeat **as long as** the condition is true. Change something inside the loop or it never stops. `break` leaves the loop at once.'),
    code: T('n = 2024\nwhile n > 0:\n    print(n % 10)   # in từng chữ số từ cuối\n    n //= 10', 'n = 2024\nwhile n > 0:\n    print(n % 10)   # digits from the end\n    n //= 10') },
  { id: 'plb-lists', title: T('Danh sách (list)', 'Lists'), desc: T('Danh sách chứa nhiều giá trị: `ds[0]` là phần tử đầu, `ds[-1]` là phần tử cuối, `len(ds)` là số phần tử. Thêm bằng `.append()`, sắp xếp bằng `.sort()`.', 'A list holds many values: `ds[0]` is the first, `ds[-1]` the last, `len(ds)` the count. Add with `.append()`, sort with `.sort()`.'),
    code: T('ds = [5, 2, 9]\nds.append(1)\nds.sort()\nprint(ds, len(ds), max(ds))   # [1, 2, 5, 9] 4 9\nprint(*ds)                    # 1 2 5 9', 'nums = [5, 2, 9]\nnums.append(1)\nnums.sort()\nprint(nums, len(nums), max(nums))   # [1, 2, 5, 9] 4 9\nprint(*nums)                        # 1 2 5 9') },
  { id: 'plb-strings', title: T('Chuỗi (chữ)', 'Strings'), desc: T('Chuỗi giống danh sách các chữ: `s[0]`, `len(s)`, `s[::-1]` (đảo ngược). `.upper()`, `.lower()`, `.split()`, `"-".join(...)`. f-string: `f"{x:.2f}"` in số với 2 chữ số thập phân.', 'A string is like a list of letters: `s[0]`, `len(s)`, `s[::-1]` (reversed). `.upper()`, `.lower()`, `.split()`, `"-".join(...)`. f-strings: `f"{x:.2f}"` prints 2 decimals.'),
    code: T('s = "Python"\nprint(s[0], s[::-1], s.upper())   # P nohtyP PYTHON\ntb = 22 / 3\nprint(f"Trung bình: {tb:.1f}")    # 7.3', 's = "Python"\nprint(s[0], s[::-1], s.upper())   # P nohtyP PYTHON\navg = 22 / 3\nprint(f"Average: {avg:.1f}")      # 7.3') },
  { id: 'plb-def', title: T('Hàm: def', 'Functions: def'), desc: T('Hàm gom một đoạn code có tên để dùng lại; `return` trả kết quả về chỗ gọi.', 'A function names a piece of code to reuse; `return` sends a result back.'),
    code: T('def binh_phuong(x):\n    return x * x\n\nprint(binh_phuong(7))   # 49', 'def square(x):\n    return x * x\n\nprint(square(7))   # 49') },
  { id: 'plb-modules', title: T('Thư viện: math, random, turtle', 'Libraries: math, random, turtle'), desc: T('`import math` để dùng `math.sqrt`, `math.pi`, `math.gcd`… `import random` để có số ngẫu nhiên. `import turtle` để vẽ bằng rùa (xem mục **Rùa vẽ**).', '`import math` for `math.sqrt`, `math.pi`, `math.gcd`… `import random` for random numbers. `import turtle` to draw with the turtle (see **Turtle**).'),
    code: T('import math, random\nprint(math.sqrt(16))         # 4.0\nprint(random.randint(1, 6))  # xúc xắc', 'import math, random\nprint(math.sqrt(16))         # 4.0\nprint(random.randint(1, 6))  # a dice') },
];

export const PYLAB_ERRORS = [
  { id: 'ple-indent', title: T('Quên thụt lề', 'Missing indentation'), desc: T('Dòng bên dưới `if`, `for`, `while`, `def` phải thụt vào 4 dấu cách.', 'Lines under `if`, `for`, `while`, `def` must be indented 4 spaces.'), wrong: 'for i in range(3):\nprint(i)', right: 'for i in range(3):\n    print(i)' },
  { id: 'ple-colon', title: T('Quên dấu hai chấm', 'Missing colon'), desc: T('Cuối dòng `if`, `elif`, `else`, `for`, `while`, `def` luôn có dấu `:`.', '`if`, `elif`, `else`, `for`, `while`, `def` lines end with `:`.'), wrong: 'if n > 0\n    print("dương")', right: 'if n > 0:\n    print("dương")' },
  { id: 'ple-int', title: T('Quên đổi chữ sang số', 'Forgot to convert to a number'), desc: T('`input()` cho chữ: `"3" + "4"` thành `"34"`. Dùng `int(input())`.', '`input()` gives text: `"3" + "4"` becomes `"34"`. Use `int(input())`.'), wrong: 'a = input()\nb = input()\nprint(a + b)', right: 'a = int(input())\nb = int(input())\nprint(a + b)' },
  { id: 'ple-eq', title: T('Nhầm = với ==', 'Mixing up = and =='), desc: T('`=` là gán, `==` là so sánh.', '`=` assigns, `==` compares.'), wrong: 'if n % 2 = 0:\n    print("chẵn")', right: 'if n % 2 == 0:\n    print("chẵn")' },
  { id: 'ple-strnum', title: T('Cộng chữ với số', 'Adding text and numbers'), desc: T('Không cộng được chữ với số. Dùng dấu phẩy trong `print`, hoặc `str(...)`.', 'Text and numbers cannot be added. Use commas in `print`, or `str(...)`.'), wrong: 'tuoi = 10\nprint("Em " + tuoi + " tuổi")', right: 'tuoi = 10\nprint("Em", tuoi, "tuổi")' },
  { id: 'ple-output', title: T('In thừa chữ', 'Printing extra text'), desc: T('Máy so kết quả từng ký tự: đề chỉ cần số thì đừng in thêm lời. Chú ý cả dấu chấm, dấu phẩy và chữ hoa.', 'Output is compared character by character: if only a number is asked, do not print extra words. Watch full stops, commas and capitals.'), wrong: 'print("Kết quả là", a + b)', right: 'print(a + b)' },
  { id: 'ple-loop', title: T('Vòng lặp chạy mãi', 'A loop that never ends'), desc: T('Trong `while`, phải thay đổi biến để điều kiện có lúc sai.', 'Inside `while`, change the variable so the condition becomes false.'), wrong: 'n = 5\nwhile n > 0:\n    print(n)', right: 'n = 5\nwhile n > 0:\n    print(n)\n    n -= 1' },
  { id: 'ple-eof', title: T('Đọc thừa input()', 'Reading too many input()s'), desc: T('Đề cho 2 số trên **một dòng** thì chỉ gọi `input()` một lần rồi `.split()`.', 'If the task gives 2 numbers on **one line**, call `input()` once and `.split()` it.'), wrong: 'a = int(input())\nb = int(input())', right: 'a, b = map(int, input().split())' },
];

export const PYLAB_SHORTCUTS = [
  [T('Ctrl + Enter', 'Ctrl + Enter'), T('Chạy chương trình', 'Run the program')],
  [T('Esc', 'Esc'), T('Dừng chương trình', 'Stop the program')],
  [T('Ctrl + S', 'Ctrl + S'), T('Lưu ngay', 'Save now')],
  [T('Ctrl + Z / Ctrl + Y', 'Ctrl + Z / Ctrl + Y'), T('Hoàn tác / Làm lại', 'Undo / Redo')],
  [T('Tab / Shift + Tab', 'Tab / Shift + Tab'), T('Thụt lề / bỏ thụt lề', 'Indent / unindent')],
  [T('Ctrl + Space', 'Ctrl + Space'), T('Gợi ý lệnh', 'Show suggestions')],
  [T('F1', 'F1'), T('Mở Trợ giúp', 'Open Help')],
];
