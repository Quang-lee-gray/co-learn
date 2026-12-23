// Nội dung trang Trợ giúp cho Level 2 – Scratch (sân khấu). **đậm**, xuống dòng bằng \n.
export const STUDIO_HELP = [
  {
    id: 'st-start',
    title: { vi: 'Làm quen với sân khấu', en: 'Getting started with the stage' },
    desc: {
      vi: '1. Chọn một **nhân vật** ở danh sách dưới sân khấu (bấm **Thêm** để lấy nhân vật mới, bấm ô **Phông nền** để đổi cảnh).\n2. Kéo khối từ các nhóm bên trái vào khu soạn. Mỗi kịch bản bắt đầu bằng một **khối mũ** (khối có đầu tròn), ví dụ **khi bấm Chạy**.\n3. Bấm **Chạy** để xem, **Dừng** để dừng. Mỗi lần Chạy, các nhân vật bắt đầu lại từ chỗ đứng ban đầu.\n4. Lúc chưa chạy, kéo nhân vật trên sân khấu để đặt chỗ đứng ban đầu; sửa tên, x, y, cỡ, hướng, trang phục ở bảng bên dưới.',
      en: '1. Pick a **character** in the list under the stage (press **Add** for a new one, press the **Backdrop** tile to change the scene).\n2. Drag blocks from the categories on the left into the code area. Every script starts with a **hat block** (rounded top), for example **when Run pressed**.\n3. Press **Run** to watch and **Stop** to stop. Every run starts again from where the characters were placed.\n4. While not running, drag characters on the stage to set where they start; change the name, x, y, size, direction and costume in the panel below.',
    },
  },
  {
    id: 'st-events',
    title: { vi: 'Sự kiện: khi nào kịch bản chạy?', en: 'Events: when does a script run?' },
    desc: {
      vi: '**khi bấm Chạy** — lúc em bấm nút Chạy.\n**khi bấm phím …** — lúc em bấm phím đó (sân khấu phải đang chạy).\n**khi bấm vào nhân vật này** — lúc em bấm chuột hoặc chạm vào nhân vật.\n**khi nhận tin …** — khi một nhân vật **gửi tin** cùng tên. Dùng để các nhân vật nói chuyện với nhau, hoặc để đổi cảnh.',
      en: '**when Run pressed** — when you press Run.\n**when key … pressed** — when you press that key (the stage must be running).\n**when this character clicked** — when you click or tap the character.\n**when I receive …** — when a character **broadcasts** a message with that name. Use it to let characters talk to each other, or to change scenes.',
    },
  },
  {
    id: 'st-coords',
    title: { vi: 'Tọa độ và hướng', en: 'Coordinates and direction' },
    desc: {
      vi: 'Tâm sân khấu là **x: 0, y: 0**. x từ **-240** (bên trái) đến **240** (bên phải); y từ **-180** (dưới) đến **180** (trên). Rê chuột trên sân khấu để xem tọa độ.\nHướng **90** = sang phải, **-90** = sang trái, **0** = lên trên, **180** = xuống dưới.',
      en: 'The centre of the stage is **x: 0, y: 0**. x goes from **-240** (left) to **240** (right); y from **-180** (bottom) to **180** (top). Move the mouse over the stage to see coordinates.\nDirection **90** = right, **-90** = left, **0** = up, **180** = down.',
    },
  },
  {
    id: 'st-loops',
    title: { vi: 'Lặp lại và điều kiện', en: 'Loops and conditions' },
    desc: {
      vi: '**lặp lại 10 lần** chạy các khối bên trong nhiều lần; **lặp lại mãi mãi** chạy tới khi bấm Dừng (không làm treo máy).\n**nếu … thì** chỉ chạy khi điều kiện đúng, ví dụ **đang chạm Táo?** hay **phím mũi tên phải đang được bấm?** (nhóm Cảm biến).',
      en: '**repeat 10** runs the blocks inside several times; **forever** runs until you press Stop (it never freezes the page).\n**if … then** only runs when the condition is true, for example **touching Apple?** or **key right arrow pressed?** (Sensing).',
    },
  },
  {
    id: 'st-vars',
    title: { vi: 'Biến và điểm số', en: 'Variables and scores' },
    desc: {
      vi: 'Nhóm **Biến** → **Tạo biến** (ví dụ "điểm"). Dùng **đặt điểm thành 0** khi bấm Chạy, **thay đổi điểm một lượng 1** mỗi lần ghi điểm, **hiện biến** để thấy điểm trên sân khấu. Biến dùng chung cho mọi nhân vật.',
      en: '**Variables** → **Make a variable** (for example "score"). Use **set score to 0** when Run is pressed, **change score by 1** for every point, and **show variable** to see the score on the stage. Variables are shared by all characters.',
    },
  },
  {
    id: 'st-clones',
    title: { vi: 'Bản sao', en: 'Clones' },
    desc: {
      vi: '**tạo bản sao của …** làm thêm một nhân vật giống hệt (ví dụ mưa sao băng). Bản sao chạy kịch bản **khi bắt đầu là bản sao**; dùng **xóa bản sao này** khi không cần nữa. Mỗi dự án có tối đa 300 bản sao cùng lúc.',
      en: '**create clone of …** makes another copy of a character (for example a meteor shower). Clones run the **when I start as a clone** script; use **delete this clone** when it is no longer needed. A project can have up to 300 clones at once.',
    },
  },
  {
    id: 'st-check',
    title: { vi: 'Làm bài và chấm sao', en: 'Lessons and stars' },
    desc: {
      vi: 'Ở bài học, bấm **Kiểm tra bài**: máy chấm chạy thử chương trình của em (tự bấm phím, bấm chuột nếu bài cần) rồi đánh dấu ✓ / ✗ từng điều kiện. Đạt điều kiện bắt buộc = 1 sao; dùng đúng khối, ít khối hơn = thêm sao. Gợi ý mở dần từng mức nếu em cần.',
      en: 'In a lesson, press **Check my work**: the checker runs your program (pressing keys and clicking when needed) and marks every condition ✓ / ✗. The required conditions give 1 star; using the right blocks and fewer blocks gives more stars. Open hints one by one if you need them.',
    },
  },
  {
    id: 'st-save',
    title: { vi: 'Lưu và dự án', en: 'Saving and projects' },
    desc: {
      vi: 'Bài làm và dự án tự lưu (gửi lên máy chủ khi có mạng). Nút **Dự án của em** trên thanh công cụ: tạo dự án mới, mở, đổi tên, nhân bản, xóa, lưu ra file hoặc mở file.',
      en: 'Your work and projects save automatically (and go to the server when online). The **Your projects** button on the toolbar lets you create, open, rename, duplicate, delete, save to a file or open a file.',
    },
  },
];

export const STUDIO_SHORTCUTS = [
  [{ vi: 'Ctrl + Enter', en: 'Ctrl + Enter' }, { vi: 'Chạy', en: 'Run' }],
  [{ vi: 'Esc', en: 'Esc' }, { vi: 'Dừng', en: 'Stop' }],
  [{ vi: 'Ctrl + Z / Ctrl + Y', en: 'Ctrl + Z / Ctrl + Y' }, { vi: 'Hoàn tác / làm lại (khi đang ở khu soạn khối)', en: 'Undo / redo (in the block area)' }],
  [{ vi: 'Ctrl + S', en: 'Ctrl + S' }, { vi: 'Lưu ngay', en: 'Save now' }],
  [{ vi: 'Phím mũi tên, phím cách, chữ, số', en: 'Arrow keys, space, letters, digits' }, { vi: 'Gửi cho sân khấu khi đang chạy (khối "khi bấm phím")', en: 'Sent to the stage while it runs ("when key pressed")' }],
];
