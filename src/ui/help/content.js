// Nội dung trang Trợ giúp (song ngữ). Mỗi mục: { id, title: {vi,en}, desc: {vi,en}, code? (ví dụ Python) }.
// Mô tả có thể chứa `code` (hiển thị dạng code).

// Python tương ứng của từng khối (dùng trong mục "Khối lệnh")
export const BLOCK_PY = {
  rb_start: { vi: '# chương trình bắt đầu từ dòng đầu tiên', en: '# the program starts at the first line' },
  rb_forward: 'robot.forward(50)', rb_backward: 'robot.backward(50)', rb_turn_right: 'robot.turn_right(90)',
  rb_turn_left: 'robot.turn_left(90)', rb_turn_to: 'robot.turn_to(0)', rb_follow_line: 'robot.follow_line("black", 100)', rb_drive: 'robot.drive(50)', rb_stop: 'robot.stop()',
  rb_set_speed: 'robot.set_speed(50)',
  rb_distance: 'robot.distance()', rb_bumped: 'robot.is_bumped()', rb_floor_color: 'robot.color()',
  rb_color_is: 'robot.color() == "black"', rb_junction_is: 'robot.junction("black") == "t"', rb_brightness: 'robot.brightness()', rb_object_color: 'robot.object_color()',
  rb_object_color_is: 'robot.object_color() == "red"', rb_heading: 'robot.heading()', rb_pos_x: 'robot.x()', rb_pos_y: 'robot.y()',
  rb_pen_down: 'robot.pen_down()', rb_pen_up: 'robot.pen_up()', rb_pen_color: 'robot.pen_color("red")', rb_pen_width: 'robot.pen_width(2)',
  rb_clear_drawing: 'robot.clear_drawing()',
  rb_arm_down: 'robot.arm_down()', rb_grab: 'robot.grab()', rb_arm_up: 'robot.arm_up()', rb_release: 'robot.release()', rb_holding: 'robot.is_holding()',
  rb_say: { vi: 'robot.say("Xin chào!")', en: 'robot.say("Hello!")' }, rb_led: 'robot.led("green")', rb_beep: 'robot.beep()',
  rb_print: { vi: 'print("Xin chào!")', en: 'print("Hello!")' },
  rb_repeat: 'for i in range(4):\n    ...', rb_forever: 'while True:\n    ...', rb_wait: 'robot.wait(1)',
  rb_if: { vi: 'if điều_kiện:\n    ...', en: 'if condition:\n    ...' },
  rb_if_else: { vi: 'if điều_kiện:\n    ...\nelse:\n    ...', en: 'if condition:\n    ...\nelse:\n    ...' },
  rb_repeat_until: { vi: 'while not điều_kiện:\n    ...', en: 'while not condition:\n    ...' },
  rb_wait_until: { vi: 'while not điều_kiện:\n    pass', en: 'while not condition:\n    pass' },
  rb_while: { vi: 'while điều_kiện:\n    ...', en: 'while condition:\n    ...' },
  rb_for_range: 'for i in range(1, 11):\n    ...', rb_break: 'break',
  rb_arith: '1 + 1', rb_random: 'random.randint(1, 10)', rb_compare: '0 < 10', rb_logic: 'a and b', rb_not: 'not a', rb_bool: 'True',
  rb_mod: '10 % 3', rb_math_fn: 'round(2.5)', rb_join: { vi: '"Điểm: " + str(10)', en: '"Score: " + str(10)' }, math_number: '0', text: '""',
  rb_list_new: { vi: 'danh_sách = []', en: 'my_list = []' }, rb_list_append: { vi: 'danh_sách.append(5)', en: 'my_list.append(5)' },
  rb_list_get: { vi: 'danh_sách[0]', en: 'my_list[0]' }, rb_list_set: { vi: 'danh_sách[0] = 1', en: 'my_list[0] = 1' },
  rb_list_remove: { vi: 'danh_sách.pop(0)', en: 'my_list.pop(0)' }, rb_list_len: { vi: 'len(danh_sách)', en: 'len(my_list)' },
  rb_list_contains: { vi: '5 in danh_sách', en: '5 in my_list' },
  rb_for_each: { vi: 'for phần_tử in danh_sách:\n    ...', en: 'for item in my_list:\n    ...' }, lists_create_with: '[10, 20, 30]',
};

// Khối của các nhóm động (Biến, Khối của em) — viết tay
export const DYNAMIC_BLOCKS = {
  variables: [
    { label: { vi: 'đặt [biến] thành (0)', en: 'set [variable] to (0)' }, desc: { vi: 'Gán giá trị cho biến. Bấm "Tạo biến…" để có biến mới.', en: 'Give the variable a value. Press "Create variable…" to make a new one.' }, code: { vi: 'số_bước = 0', en: 'steps = 0' } },
    { label: { vi: 'tăng [biến] thêm (1)', en: 'change [variable] by (1)' }, desc: { vi: 'Cộng thêm vào biến (số âm để giảm).', en: 'Add to the variable (negative to subtract).' }, code: { vi: 'số_bước += 1', en: 'steps += 1' } },
    { label: { vi: '[biến]', en: '[variable]' }, desc: { vi: 'Giá trị đang lưu trong biến.', en: 'The value stored in the variable.' }, code: { vi: 'robot.forward(số_bước)', en: 'robot.forward(steps)' } },
    { label: { vi: 'đặt [biến đúng/sai] thành [đúng]', en: 'set [myBoolean] to [true]' }, desc: { vi: 'Bấm "Tạo biến đúng/sai" để có biến chỉ nhận đúng hoặc sai.', en: 'Press "Make a Boolean" for a variable that is only true or false.' }, code: null },
    { label: { vi: 'phần tử (1) của [danh sách]', en: 'item (1) of [myList]' }, desc: { vi: 'Bấm "Tạo danh sách" (hoặc "danh sách 2 chiều") để lưu nhiều số; vị trí bắt đầu từ 1.', en: 'Press "Make a List" (or "2D List") to store many numbers; positions start at 1.' }, code: null },
  ],
  functions: [
    { label: { vi: 'định nghĩa khối [tên] với: cạnh', en: 'define [name] with: side' }, desc: { vi: 'Tạo khối mới của em. Bấm bánh răng để thêm giá trị đầu vào.', en: 'Create your own block. Use the gear to add inputs.' }, code: { vi: 'def vẽ_hình_vuông(cạnh):\n    for i in range(4):\n        robot.forward(cạnh)\n        robot.turn_right(90)', en: 'def draw_square(side):\n    for i in range(4):\n        robot.forward(side)\n        robot.turn_right(90)' } },
    { label: { vi: '[tên] (30)', en: '[name] (30)' }, desc: { vi: 'Chạy khối của em với giá trị đầu vào.', en: 'Run your block with an input value.' }, code: { vi: 'vẽ_hình_vuông(30)', en: 'draw_square(30)' } },
    { label: { vi: 'định nghĩa khối [tên] … trả về', en: 'define [name] … return' }, desc: { vi: 'Khối tính ra một giá trị và trả về.', en: 'A block that computes and returns a value.' }, code: { vi: 'def tổng(a, b):\n    return a + b', en: 'def total(a, b):\n    return a + b' } },
  ],
};

export const START = [
  {
    id: 'start-steps', title: { vi: 'Làm quen trong 1 phút', en: 'Get started in 1 minute' },
    desc: {
      vi: '1. Chọn **sân** ở phía trên sân mô phỏng.\n2. Kéo khối từ các nhóm bên trái vào khu lập trình, gắn dưới khối **khi bắt đầu** (bộ khối giống hệt VEXcode GO).\n3. Bấm **Chạy** (Ctrl+Enter). Bấm **Dừng** (Esc) để dừng ngay, **Đặt lại** để đưa robot về chỗ cũ.\n4. Muốn chạy chậm để xem từng bước: chọn tốc độ **0,5×**.',
      en: '1. Pick a **field** above the simulation.\n2. Drag blocks from the groups on the left and attach them under **when started** (the same blocks as VEXcode GO).\n3. Press **Run** (Ctrl+Enter). **Stop** (Esc) stops at once, **Reset** puts the robot back.\n4. To watch step by step, choose speed **0.5×**.',
    },
    // Level 3 – Python
    descPy: {
      vi: '1. Chọn **sân** ở phía trên sân mô phỏng.\n2. Viết lệnh Python trong trình soạn, ví dụ `robot.forward(50)`. Gõ `robot.` rồi chờ một chút để xem danh sách lệnh kèm giải thích.\n3. Bấm **Chạy** (Ctrl+Enter). Bấm **Dừng** (Esc) để dừng ngay, **Đặt lại** để đưa robot về chỗ cũ.\n4. Muốn chạy chậm để xem từng bước: chọn tốc độ **0,5×**.',
      en: '1. Pick a **field** above the simulation.\n2. Write Python commands in the editor, for example `robot.forward(50)`. Type `robot.` and wait a moment to see all commands with explanations.\n3. Press **Run** (Ctrl+Enter). **Stop** (Esc) stops at once, **Reset** puts the robot back.\n4. To watch step by step, choose speed **0.5×**.',
    },
  },
  {
    id: 'start-python', title: { vi: 'Viết bằng Python', en: 'Coding in Python' },
    desc: {
      vi: 'Ở Level 3 – Python, em viết code trong trình soạn Python: mỗi dòng một lệnh, khối lệnh bên trong `for`, `if`, `def` thụt vào 4 dấu cách. Gõ `robot.` rồi chờ một chút để xem danh sách lệnh kèm giải thích. Dự án em làm bằng khối trước đây được mở thành code Python tương ứng.',
      en: 'In Level 3 – Python you write code in the Python editor: one command per line, and the lines inside `for`, `if`, `def` are indented by 4 spaces. Type `robot.` and wait a moment to see all commands with explanations. Projects you made with blocks before open as the matching Python code.',
    },
    code: 'robot.forward(50)\nrobot.turn_right(90)',
  },
  {
    id: 'start-errors', title: { vi: 'Khi có lỗi', en: 'When something is wrong' },
    desc: {
      vi: 'Khi gõ Python, chỗ sai được gạch chân đỏ (lỗi) hoặc vàng (lưu ý). Rê chuột vào để đọc giải thích, nhiều lỗi có nút **Sửa thành…** để sửa bằng một lần bấm. Khi chạy bị lỗi, Bảng thông báo cho biết lỗi ở dòng nào (hoặc khối nào) và gợi ý cách sửa.',
      en: 'While typing Python, mistakes are underlined in red (error) or yellow (note). Hover to read the explanation; many have a **Change to…** button that fixes them in one click. When a run fails, the Messages panel shows the line (or block) and how to fix it.',
    },
    // Level 1 – Robotics (chỉ khối lệnh)
    descBlocks: {
      vi: 'Khi chạy bị lỗi, robot dừng lại, khối bị lỗi được đánh dấu và Bảng thông báo giải thích vì sao, kèm gợi ý cách sửa. Bấm vào thông báo để tới đúng khối đó.',
      en: 'When a run fails, the robot stops, the faulty block is marked and the Messages panel explains why, with a hint to fix it. Click the message to jump to that block.',
    },
  },
  {
    id: 'start-save', title: { vi: 'Lưu bài', en: 'Saving your work' },
    desc: {
      vi: 'Bài làm và dự án được tự động lưu, và gửi lên máy chủ của trung tâm khi có mạng, nên đăng nhập ở máy khác vẫn thấy. Muốn có bản riêng: **Dự án → Lưu dự án ra file (.json)**, rồi ở máy kia chọn **Mở file dự án**.',
      en: 'Your work and projects save automatically and go to the centre’s server when online, so you see them when you sign in on another computer. For your own copy: **Project → Save project to file (.json)**, then **Open project file** there.',
    },
  },
];

export const PYTHON_BASICS = [
  {
    id: 'py-lines', title: { vi: 'Câu lệnh và chú thích', en: 'Statements and comments' },
    desc: { vi: 'Mỗi dòng là một câu lệnh, chạy lần lượt từ trên xuống. Phần sau dấu `#` là chú thích, Python bỏ qua.', en: 'Each line is a statement, run from top to bottom. Text after `#` is a comment and is ignored.' },
    code: { vi: '# Robot đi hình chữ L\nrobot.forward(50)\nrobot.turn_left(90)\nrobot.forward(30)', en: '# The robot draws an L\nrobot.forward(50)\nrobot.turn_left(90)\nrobot.forward(30)' },
  },
  {
    id: 'py-vars', title: { vi: 'Biến', en: 'Variables' },
    desc: { vi: 'Biến là một cái hộp có tên để cất giá trị. Tên gồm chữ, số, dấu `_`, không bắt đầu bằng số; được dùng chữ tiếng Việt có dấu.', en: 'A variable is a named box that stores a value. Names use letters, digits and `_`, and cannot start with a digit.' },
    code: { vi: 'cạnh = 40\nsố_lần = 4\nfor i in range(số_lần):\n    robot.forward(cạnh)\n    robot.turn_right(90)', en: 'side = 40\ntimes = 4\nfor i in range(times):\n    robot.forward(side)\n    robot.turn_right(90)' },
  },
  {
    id: 'py-math', title: { vi: 'Số và phép tính', en: 'Numbers and arithmetic' },
    desc: { vi: '`+` cộng, `-` trừ, `*` nhân, `/` chia, `//` chia lấy phần nguyên, `%` chia lấy dư, `**` lũy thừa. `round(x)` làm tròn.', en: '`+` add, `-` subtract, `*` multiply, `/` divide, `//` whole-number division, `%` remainder, `**` power. `round(x)` rounds.' },
    code: 'print(7 + 3, 7 / 2, 7 // 2, 7 % 2, 2 ** 3)\ngoc = 360 / 5\nrobot.turn_right(goc)',
  },
  {
    id: 'py-strings', title: { vi: 'Chuỗi chữ', en: 'Text (strings)' },
    desc: { vi: 'Chữ đặt trong dấu nháy `"..."` hoặc `\'...\'`. Nối chữ bằng `+`; muốn ghép số vào chữ dùng `str(số)` hoặc f-string `f"...{biến}..."`.', en: 'Text goes in quotes `"..."` or `\'...\'`. Join with `+`; to put a number in text use `str(number)` or an f-string `f"...{var}..."`.' },
    code: { vi: 'tên = "An"\nđiểm = 10\nrobot.say("Chào " + tên)\nprint(f"{tên} được {điểm} điểm")', en: 'name = "An"\nscore = 10\nrobot.say("Hi " + name)\nprint(f"{name} scored {score}")' },
  },
  {
    id: 'py-print', title: { vi: 'In ra và nhập vào', en: 'Output and input' },
    desc: { vi: '`print(...)` hiện giá trị trong Bảng thông báo. `input("câu hỏi")` chờ em gõ câu trả lời (luôn là chữ); dùng `int(...)` để đổi sang số.', en: '`print(...)` shows values in the Messages panel. `input("question")` waits for you to type an answer (always text); use `int(...)` to turn it into a number.' },
    code: { vi: 'n = int(input("Robot đi bao nhiêu cm? "))\nrobot.forward(n)\nprint("Đã đi", n, "cm")', en: 'n = int(input("How many cm? "))\nrobot.forward(n)\nprint("Moved", n, "cm")' },
  },
  {
    id: 'py-compare', title: { vi: 'So sánh và logic', en: 'Comparisons and logic' },
    desc: { vi: '`==` bằng, `!=` khác, `<` `>` `<=` `>=`. Kết quả là `True` (đúng) hoặc `False` (sai). Ghép điều kiện bằng `and`, `or`, `not`.', en: '`==` equal, `!=` not equal, `<` `>` `<=` `>=`. The result is `True` or `False`. Combine with `and`, `or`, `not`.' },
    code: 'if robot.distance() < 30 and not robot.is_bumped():\n    robot.stop()',
  },
  {
    id: 'py-if', title: { vi: 'Nếu… thì… (if / elif / else)', en: 'If … then … (if / elif / else)' },
    desc: { vi: 'Cuối dòng `if` có dấu `:`; các lệnh thuộc `if` phải thụt vào 4 dấu cách (phím Tab).', en: 'The `if` line ends with `:`; the statements inside must be indented by 4 spaces (Tab key).' },
    code: { vi: 'mau = robot.color()\nif mau == "red":\n    robot.led("red")\nelif mau == "green":\n    robot.led("green")\nelse:\n    robot.led(None)', en: 'c = robot.color()\nif c == "red":\n    robot.led("red")\nelif c == "green":\n    robot.led("green")\nelse:\n    robot.led(None)' },
  },
  {
    id: 'py-for', title: { vi: 'Vòng lặp for', en: 'for loops' },
    desc: { vi: '`for i in range(n):` lặp n lần, `i` lần lượt là 0, 1, …, n-1. `range(a, b)` đếm từ a đến b-1.', en: '`for i in range(n):` repeats n times with `i` = 0, 1, …, n-1. `range(a, b)` counts from a to b-1.' },
    code: '# hình xoắn ốc\nrobot.pen_down()\nfor i in range(1, 12):\n    robot.forward(i * 8)\n    robot.turn_right(90)',
  },
  {
    id: 'py-while', title: { vi: 'Vòng lặp while, break, continue', en: 'while loops, break, continue' },
    desc: { vi: '`while điều_kiện:` lặp khi điều kiện còn đúng. `break` thoát vòng lặp ngay, `continue` bỏ qua phần còn lại để sang lần lặp sau. `while True:` lặp mãi (bấm Dừng để dừng).', en: '`while condition:` repeats while the condition is true. `break` leaves the loop, `continue` skips to the next round. `while True:` repeats forever (press Stop).' },
    code: 'robot.drive(50)\nwhile True:\n    if robot.distance() < 20:\n        break\nrobot.stop()',
  },
  {
    id: 'py-def', title: { vi: 'Hàm (def, return)', en: 'Functions (def, return)' },
    desc: { vi: 'Hàm gom nhiều lệnh dưới một cái tên để dùng lại — giống "Khối của em". `return` trả kết quả về.', en: 'A function groups commands under one name to reuse them — like "My Blocks". `return` sends a result back.' },
    code: { vi: 'def vẽ_đa_giác(số_cạnh, dài):\n    for i in range(số_cạnh):\n        robot.forward(dài)\n        robot.turn_right(360 / số_cạnh)\n\nrobot.pen_down()\nvẽ_đa_giác(6, 30)', en: 'def polygon(sides, length):\n    for i in range(sides):\n        robot.forward(length)\n        robot.turn_right(360 / sides)\n\nrobot.pen_down()\npolygon(6, 30)' },
  },
  {
    id: 'py-lists', title: { vi: 'Danh sách (list)', en: 'Lists' },
    desc: { vi: 'Danh sách chứa nhiều giá trị: `[30, 50, 20]`. Vị trí đầu tiên là 0. `.append(x)` thêm vào cuối, `len(ds)` cho độ dài.', en: 'A list holds many values: `[30, 50, 20]`. The first position is 0. `.append(x)` adds to the end, `len(lst)` gives the length.' },
    code: { vi: 'các_cạnh = [30, 50, 30, 50]\nrobot.pen_down()\nfor c in các_cạnh:\n    robot.forward(c)\n    robot.turn_right(90)\nprint(các_cạnh[0], len(các_cạnh))', en: 'sides = [30, 50, 30, 50]\nrobot.pen_down()\nfor s in sides:\n    robot.forward(s)\n    robot.turn_right(90)\nprint(sides[0], len(sides))' },
  },
  {
    id: 'py-dict', title: { vi: 'Từ điển (dict)', en: 'Dictionaries' },
    desc: { vi: 'Từ điển ghép khóa với giá trị, ví dụ màu → vị trí ô. Lấy giá trị bằng `tu_dien[khóa]`.', en: 'A dictionary pairs keys with values, e.g. color → bin position. Get a value with `d[key]`.' },
    code: 'bins = {"red": 50, "green": 130, "blue": 210}\nprint(bins["green"])',
  },
  {
    id: 'py-modules', title: { vi: 'Thư viện math và random', en: 'The math and random modules' },
    desc: { vi: 'Thêm `import math` hoặc `import random` ở đầu chương trình. Số ngẫu nhiên giống nhau mỗi lần chạy (để dễ chấm bài).', en: 'Add `import math` or `import random` at the top. Random numbers repeat on each run (so results can be checked).' },
    code: 'import math\nimport random\nprint(math.sqrt(16), math.pi)\nrobot.turn_right(random.randint(0, 359))',
  },
  {
    id: 'py-indent', title: { vi: 'Thụt lề', en: 'Indentation' },
    desc: { vi: 'Python dùng khoảng trắng đầu dòng để biết lệnh nào nằm trong `if`, `for`, `while`, `def`. Các lệnh cùng một khối phải thẳng hàng với nhau (thường là 4 dấu cách).', en: 'Python uses spaces at the start of a line to know which statements belong to `if`, `for`, `while`, `def`. Statements in one block must line up (usually 4 spaces).' },
    code: 'for i in range(3):\n    robot.forward(20)   # trong vòng lặp\nrobot.say("Xong")      # sau vòng lặp',
  },
];

export const COMMON_ERRORS = [
  { id: 'err-colon', title: { vi: 'Quên dấu hai chấm', en: 'Missing colon' }, desc: { vi: 'Cuối dòng `if`, `for`, `while`, `def`, `else` phải có dấu `:`.', en: 'Lines starting with `if`, `for`, `while`, `def`, `else` must end with `:`.' }, wrong: 'for i in range(4)', right: 'for i in range(4):' },
  { id: 'err-indent', title: { vi: 'Thụt lề sai', en: 'Wrong indentation' }, desc: { vi: 'Lệnh bên trong khối phải thụt vào; lệnh bên ngoài phải thẳng với dòng `for`/`if`.', en: 'Statements inside a block must be indented; statements after it line up with the `for`/`if`.' }, wrong: 'for i in range(4):\nrobot.forward(20)', right: 'for i in range(4):\n    robot.forward(20)' },
  { id: 'err-typo', title: { vi: 'Gõ sai tên lệnh', en: 'Misspelled command' }, desc: { vi: 'Tên lệnh phải viết đúng từng chữ. Trình soạn sẽ gợi ý tên đúng.', en: 'Command names must be spelled exactly. The editor suggests the right one.' }, wrong: 'robot.foward(50)', right: 'robot.forward(50)' },
  { id: 'err-paren', title: { vi: 'Quên dấu ngoặc ()', en: 'Missing ()' }, desc: { vi: 'Lệnh robot luôn có `()`, kể cả khi không có giá trị. Thiếu `()` thì robot không làm gì, điều kiện luôn đúng.', en: 'Robot commands always need `()`, even with no value. Without `()` nothing happens and conditions are always true.' }, wrong: 'if robot.is_bumped:\n    robot.stop', right: 'if robot.is_bumped():\n    robot.stop()' },
  { id: 'err-eq', title: { vi: 'Dùng = thay cho ==', en: 'Using = instead of ==' }, desc: { vi: '`=` để gán giá trị, `==` để so sánh.', en: '`=` assigns a value, `==` compares.' }, wrong: 'if x = 5:', right: 'if x == 5:' },
  { id: 'err-strnum', title: { vi: 'Cộng chữ với số', en: 'Adding text and a number' }, desc: { vi: 'Đổi số thành chữ bằng `str(...)` hoặc dùng f-string.', en: 'Turn the number into text with `str(...)` or use an f-string.' }, wrong: 'robot.say("Điểm: " + 10)', right: 'robot.say("Điểm: " + str(10))' },
  { id: 'err-quote', title: { vi: 'Quên đóng dấu nháy', en: 'Unclosed quote' }, desc: { vi: 'Chuỗi chữ phải có dấu nháy ở cả hai đầu. Dùng dấu nháy thẳng `"` (không dùng dấu nháy cong “ ”).', en: 'Text needs quotes at both ends. Use straight quotes `"` (not curly “ ”).' }, wrong: 'robot.say("Xin chào)', right: 'robot.say("Xin chào")' },
  { id: 'err-color', title: { vi: 'So sánh màu bằng tiếng Việt', en: 'Comparing colors in Vietnamese' }, desc: { vi: '`robot.color()` trả về tên tiếng Anh viết thường.', en: '`robot.color()` returns lowercase English names.' }, wrong: 'if robot.color() == "đỏ":', right: 'if robot.color() == "red":' },
  { id: 'err-global', title: { vi: 'Sửa biến bên ngoài trong hàm', en: 'Changing an outside variable in a function' }, desc: { vi: 'Muốn thay đổi biến ở ngoài hàm, thêm dòng `global tên_biến` ở đầu hàm.', en: 'To change a variable from outside the function, add `global name` at the start of the function.' }, wrong: 'dem = 0\ndef tang():\n    dem = dem + 1', right: 'dem = 0\ndef tang():\n    global dem\n    dem = dem + 1' },
  { id: 'err-index', title: { vi: 'Vị trí danh sách vượt quá', en: 'List position out of range' }, desc: { vi: 'Danh sách có n phần tử thì vị trí từ 0 đến n-1.', en: 'A list with n items has positions 0 to n-1.' }, wrong: 'ds = [1, 2, 3]\nprint(ds[3])', right: 'ds = [1, 2, 3]\nprint(ds[2])' },
  { id: 'err-forever', title: { vi: 'Vòng lặp không bao giờ dừng', en: 'A loop that never ends' }, desc: { vi: 'Không sao cả: bấm **Dừng** (Esc) là dừng ngay. Kiểm tra điều kiện của `while` có lúc nào sai không, hoặc dùng `break`.', en: 'No problem: press **Stop** (Esc) to stop at once. Check that the `while` condition can become false, or use `break`.' }, wrong: 'while robot.distance() > 20:\n    robot.turn_right(1)', right: 'while robot.distance() > 20:\n    robot.forward(1)' },
];

export const SHORTCUTS = [
  ['Ctrl + Enter', { vi: 'Chạy chương trình', en: 'Run the program' }],
  ['Esc', { vi: 'Dừng ngay', en: 'Stop now' }],
  ['Ctrl + S', { vi: 'Lưu dự án', en: 'Save the project' }],
  ['Ctrl + Z', { vi: 'Hoàn tác', en: 'Undo' }],
  ['Ctrl + Y', { vi: 'Làm lại', en: 'Redo' }],
  ['Tab / Shift + Tab', { vi: 'Thụt vào / lùi ra (khi viết Python)', en: 'Indent / unindent (in Python)' }],
  ['Ctrl + Space', { vi: 'Hiện gợi ý lệnh (khi viết Python)', en: 'Show suggestions (in Python)' }],
  ['Ctrl + /', { vi: 'Biến dòng thành chú thích (khi viết Python)', en: 'Toggle comment (in Python)' }],
  [{ vi: 'Cuộn chuột / véo 2 ngón', en: 'Mouse wheel / pinch' }, { vi: 'Phóng to, thu nhỏ sân', en: 'Zoom the field' }],
  [{ vi: 'Nhấp đúp vào sân', en: 'Double-click the field' }, { vi: 'Xem toàn sân', en: 'Show the whole field' }],
];
