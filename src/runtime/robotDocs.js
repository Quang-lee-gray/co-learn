// Tài liệu lệnh robot (song ngữ): dùng cho gợi ý lệnh trong trình soạn Python và trang Trợ giúp.
// block: khóa thông điệp của khối tương ứng (BLOCK_MSGS), group: nhóm hiển thị.
export const ROBOT_GROUPS = [
  { id: 'move', vi: 'Di chuyển', en: 'Motion' },
  { id: 'control', vi: 'Thời gian', en: 'Timing' },
  { id: 'sensor', vi: 'Cảm biến', en: 'Sensors' },
  { id: 'pen', vi: 'Bút vẽ', en: 'Pen' },
  { id: 'gripper', vi: 'Tay gắp', en: 'Gripper' },
  { id: 'looks', vi: 'Hiển thị & Âm thanh', en: 'Looks & Sound' },
];

export const ROBOT_DOCS = [
  {
    name: 'forward', group: 'move', sig: 'robot.forward(cm)', block: 'rb_forward', returns: null,
    vi: 'Đi thẳng về phía trước một quãng (cm). Số âm thì đi lùi. Chương trình đợi robot đi xong rồi mới chạy lệnh tiếp theo.',
    en: 'Drive straight ahead (cm). A negative number drives backwards. The program waits until the robot has finished.',
    example: 'robot.forward(50)',
  },
  {
    name: 'backward', group: 'move', sig: 'robot.backward(cm)', block: 'rb_backward', returns: null,
    vi: 'Đi lùi một quãng (cm).', en: 'Drive backwards (cm).',
    example: 'robot.backward(20)',
  },
  {
    name: 'turn_right', group: 'move', sig: 'robot.turn_right(degrees)', block: 'rb_turn_right', returns: null,
    vi: 'Quay tại chỗ sang phải (theo chiều kim đồng hồ) một góc (độ). 90 là một góc vuông.',
    en: 'Turn right on the spot (clockwise) by an angle in degrees. 90 is a right angle.',
    example: 'robot.turn_right(90)',
  },
  {
    name: 'turn_left', group: 'move', sig: 'robot.turn_left(degrees)', block: 'rb_turn_left', returns: null,
    vi: 'Quay tại chỗ sang trái (ngược chiều kim đồng hồ) một góc (độ).',
    en: 'Turn left on the spot (counter-clockwise) by an angle in degrees.',
    example: 'robot.turn_left(90)',
  },
  {
    name: 'turn_to', group: 'move', sig: 'robot.turn_to(heading)', block: 'rb_turn_to', returns: null,
    vi: 'Quay tới một hướng la bàn theo đường ngắn nhất: 0 = Bắc (lên trên), 90 = Đông, 180 = Nam, 270 = Tây.',
    en: 'Turn the shortest way to a compass heading: 0 = North (up), 90 = East, 180 = South, 270 = West.',
    example: 'robot.turn_to(180)',
  },
  {
    name: 'follow_line', group: 'move', sig: 'robot.follow_line(color, cm)', block: 'rb_follow_line', returns: null,
    vi: 'Dò line: robot bám theo vạch "black" (đen) hoặc "white" (trắng) và đi một quãng (cm) dọc theo vạch. Vạch rẽ thì robot tự rẽ theo; mất vạch thì robot quay tìm lại. Chương trình đợi robot đi xong rồi mới chạy lệnh tiếp theo.',
    en: 'Line following: the robot tracks a "black" or "white" line and drives a distance (cm) along it. It steers around curves by itself and turns to search when it loses the line. The program waits until it has finished.',
    example: 'robot.follow_line("black", 100)',
  },
  {
    name: 'drive', group: 'move', sig: 'robot.drive(speed)', block: 'rb_drive', returns: null,
    vi: 'Chạy liên tục với tốc độ (−100 đến 100 %). Không chờ: chương trình chạy tiếp ngay. Dùng robot.stop() để dừng.',
    en: 'Keep driving at a speed (−100 to 100 %). Does not wait: the program continues immediately. Use robot.stop() to stop.',
    example: 'robot.drive(50)\nwhile robot.distance() > 20:\n    pass\nrobot.stop()',
  },
  {
    name: 'stop', group: 'move', sig: 'robot.stop()', block: 'rb_stop', returns: null,
    vi: 'Dừng robot đang chạy liên tục.', en: 'Stop the robot when it is driving.',
    example: 'robot.stop()',
  },
  {
    name: 'set_speed', group: 'move', sig: 'robot.set_speed(percent)', block: 'rb_set_speed', returns: null,
    vi: 'Đặt tốc độ cho các lệnh đi và quay (1 đến 100 %). Mặc định là 50 %.',
    en: 'Set the speed of move and turn commands (1 to 100 %). The default is 50 %.',
    example: 'robot.set_speed(100)',
  },
  {
    name: 'wait', group: 'control', sig: 'robot.wait(seconds)', block: 'rb_wait', returns: null,
    vi: 'Chờ một khoảng thời gian (giây) rồi mới chạy tiếp. Có thể dùng số thập phân, ví dụ 0.5.',
    en: 'Wait for some time (seconds) before continuing. Decimals like 0.5 work too.',
    example: 'robot.wait(1)',
  },
  {
    name: 'distance', group: 'sensor', sig: 'robot.distance()', block: 'rb_distance', returns: 'float',
    vi: 'Khoảng cách (cm) từ mũi robot tới tường hoặc vật gần nhất ở phía trước.',
    en: 'Distance (cm) from the front of the robot to the nearest wall or object ahead.',
    example: 'if robot.distance() < 20:\n    robot.turn_right(90)',
  },
  {
    name: 'is_bumped', group: 'sensor', sig: 'robot.is_bumped()', block: 'rb_bumped', returns: 'bool',
    vi: 'True nếu công tắc ở mũi robot đang chạm tường hoặc vật, ngược lại False.',
    en: 'True if the bump switch at the front is touching a wall or object, otherwise False.',
    example: 'robot.drive(40)\nwhile not robot.is_bumped():\n    pass\nrobot.backward(10)',
  },
  {
    name: 'color', group: 'sensor', sig: 'robot.color()', block: 'rb_floor_color', returns: 'str',
    vi: 'Màu mặt sân dưới cảm biến (trước robot), dạng chữ tiếng Anh: "black", "white", "red", "green", "blue", "yellow"…',
    en: 'Floor color under the sensor (in front of the robot) as English text: "black", "white", "red", "green", "blue", "yellow"…',
    example: 'if robot.color() == "green":\n    robot.say("Tới đích!")',
  },
  {
    name: 'brightness', group: 'sensor', sig: 'robot.brightness()', block: 'rb_brightness', returns: 'int',
    vi: 'Độ sáng mặt sân từ 0 (rất tối) đến 100 (rất sáng). Vạch đen có độ sáng nhỏ.',
    en: 'Floor brightness from 0 (very dark) to 100 (very bright). Black lines are dark.',
    example: 'if robot.brightness() < 50:\n    robot.turn_left(5)',
  },
  {
    name: 'junction', group: 'sensor', sig: 'robot.junction(color)', block: 'rb_junction_is', returns: 'str',
    vi: 'Mắt robot phát hiện ngã rẽ trên vạch "black" (đen) hoặc "white" (trắng): trả về "left" (ngã rẽ trái), "right" (ngã rẽ phải), "t" (ngã ba / ngã tư — có vạch cả hai bên) hoặc "none" (không có ngã rẽ).',
    en: 'The robot eye detects a junction on a "black" or "white" line: returns "left" (left turn), "right" (right turn), "t" (T-junction / crossroads — line on both sides) or "none".',
    example: 'while robot.junction("black") == "none":\n    robot.follow_line("black", 2)\nrobot.say("Tới ngã rẽ!")',
  },
  {
    name: 'object_color', group: 'sensor', sig: 'robot.object_color()', block: 'rb_object_color', returns: 'str',
    vi: 'Màu của vật ngay trước mũi robot (hoặc vật đang gắp). Nếu không có vật thì trả về "none".',
    en: 'Color of the object right in front of the robot (or the one being held). Returns "none" if there is no object.',
    example: 'c = robot.object_color()\nif c == "red":\n    robot.led("red")',
  },
  {
    name: 'heading', group: 'sensor', sig: 'robot.heading()', block: 'rb_heading', returns: 'int',
    vi: 'Hướng la bàn của robot (0–359 độ): 0 = Bắc, 90 = Đông, 180 = Nam, 270 = Tây.',
    en: 'The robot compass heading (0–359 degrees): 0 = North, 90 = East, 180 = South, 270 = West.',
    example: 'print(robot.heading())',
  },
  {
    name: 'x', group: 'sensor', sig: 'robot.x()', block: 'rb_pos_x', returns: 'float',
    vi: 'Tọa độ x của robot (cm), tính từ cạnh trái của sân.', en: 'The robot x coordinate (cm) from the left edge.',
    example: 'print(robot.x(), robot.y())',
  },
  {
    name: 'y', group: 'sensor', sig: 'robot.y()', block: 'rb_pos_y', returns: 'float',
    vi: 'Tọa độ y của robot (cm), tính từ cạnh dưới của sân.', en: 'The robot y coordinate (cm) from the bottom edge.',
    example: 'if robot.y() > 150:\n    robot.stop()',
  },
  {
    name: 'pen_down', group: 'pen', sig: 'robot.pen_down()', block: 'rb_pen_down', returns: null,
    vi: 'Hạ bút: robot đi đến đâu vẽ đến đó.', en: 'Put the pen down: the robot draws wherever it goes.',
    example: 'robot.pen_down()\nrobot.forward(50)',
  },
  {
    name: 'pen_up', group: 'pen', sig: 'robot.pen_up()', block: 'rb_pen_up', returns: null,
    vi: 'Nhấc bút: robot đi mà không vẽ.', en: 'Lift the pen: the robot moves without drawing.',
    example: 'robot.pen_up()',
  },
  {
    name: 'pen_color', group: 'pen', sig: 'robot.pen_color(color)', block: 'rb_pen_color', returns: null,
    vi: 'Đổi màu bút. Dùng tên tiếng Anh ("red"), tiếng Việt ("đỏ") hoặc mã màu ("#ff8800").',
    en: 'Change the pen color: an English name ("red"), Vietnamese name ("đỏ") or a color code ("#ff8800").',
    example: 'robot.pen_color("blue")',
  },
  {
    name: 'pen_width', group: 'pen', sig: 'robot.pen_width(size)', block: 'rb_pen_width', returns: null,
    vi: 'Đổi độ dày nét vẽ, từ 1 (mảnh) đến 20 (rất đậm). Mặc định là 2.',
    en: 'Change the line width from 1 (thin) to 20 (very thick). The default is 2.',
    example: 'robot.pen_width(5)',
  },
  {
    name: 'clear_drawing', group: 'pen', sig: 'robot.clear_drawing()', block: 'rb_clear_drawing', returns: null,
    vi: 'Xóa hết các nét đã vẽ trên sân.', en: 'Erase everything drawn on the field.',
    example: 'robot.clear_drawing()',
  },
  {
    name: 'arm_down', group: 'gripper', sig: 'robot.arm_down()', block: 'rb_arm_down', returns: null,
    vi: 'Hạ tay gắp xuống sát mặt sân (cần làm trước khi gắp).', en: 'Lower the gripper to the floor (needed before grabbing).',
    example: 'robot.arm_down()\nrobot.grab()\nrobot.arm_up()',
  },
  {
    name: 'arm_up', group: 'gripper', sig: 'robot.arm_up()', block: 'rb_arm_up', returns: null,
    vi: 'Nâng tay gắp lên, nhấc vật đang gắp khỏi mặt sân.', en: 'Raise the gripper, lifting the object it holds.',
    example: 'robot.arm_up()',
  },
  {
    name: 'grab', group: 'gripper', sig: 'robot.grab()', block: 'rb_grab', returns: null,
    vi: 'Khép tay gắp. Nếu tay gắp đang hạ và có vật chạm mũi robot thì robot gắp được vật.',
    en: 'Close the gripper. If it is lowered and an object touches the front of the robot, the robot picks it up.',
    example: 'robot.forward(robot.distance())\nrobot.arm_down()\nrobot.grab()',
  },
  {
    name: 'release', group: 'gripper', sig: 'robot.release()', block: 'rb_release', returns: null,
    vi: 'Mở tay gắp, đặt vật đang gắp xuống ngay trước robot.', en: 'Open the gripper and put the object down in front of the robot.',
    example: 'robot.arm_down()\nrobot.release()\nrobot.arm_up()',
  },
  {
    name: 'is_holding', group: 'gripper', sig: 'robot.is_holding()', block: 'rb_holding', returns: 'bool',
    vi: 'True nếu robot đang giữ một vật.', en: 'True if the robot is holding an object.',
    example: 'if robot.is_holding():\n    robot.say("Đã gắp!")',
  },
  {
    name: 'led', group: 'looks', sig: 'robot.led(color)', block: 'rb_led', returns: null,
    vi: 'Bật đèn LED trên lưng robot với một màu; robot.led(None) hoặc robot.led("off") để tắt.',
    en: 'Light the LED on the robot in a color; robot.led(None) or robot.led("off") turns it off.',
    example: 'robot.led("green")',
  },
  {
    name: 'say', group: 'looks', sig: 'robot.say(text)', block: 'rb_say', returns: null,
    vi: 'Hiện bong bóng lời nói phía trên robot. robot.say("") để tắt.', en: 'Show a speech bubble above the robot. robot.say("") hides it.',
    example: 'robot.say("Xin chào!")',
  },
  {
    name: 'beep', group: 'looks', sig: 'robot.beep()', block: 'rb_beep', returns: null,
    vi: 'Robot kêu "bíp" một tiếng.', en: 'The robot beeps once.',
    example: 'robot.beep()',
  },
];

export const ROBOT_DOC_BY_NAME = Object.fromEntries(ROBOT_DOCS.map((d) => [d.name, d]));
