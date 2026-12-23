// Chữ hiển thị cho các điều kiện chấm bài: tên điều kiện (bảng tiêu chí) và lý do chưa đạt.
// Dùng **đậm** và `code` (richText của giao diện sẽ định dạng).
import { labelText } from '../engine/field.js';

const COLOR_VI = {
  black: 'đen', white: 'trắng', gray: 'xám', red: 'đỏ', orange: 'cam', yellow: 'vàng', green: 'xanh lá',
  cyan: 'xanh ngọc', blue: 'xanh dương', purple: 'tím', pink: 'hồng', brown: 'nâu', none: 'không có',
};
const KIND = {
  cube: { vi: 'khối', en: 'cube', enPl: 'cubes' },
  ball: { vi: 'quả bóng', en: 'ball', enPl: 'balls' },
  can: { vi: 'lon', en: 'can', enPl: 'cans' },
  person: { vi: 'người', en: 'person', enPl: 'people' },
};
const FEATURE = {
  loop: { vi: 'vòng lặp', en: 'a loop' },
  nested_loop: { vi: 'vòng lặp lồng nhau', en: 'nested loops' },
  for: { vi: 'vòng lặp for', en: 'a for loop' },
  while: { vi: 'vòng lặp while', en: 'a while loop' },
  if: { vi: 'câu lệnh nếu (if)', en: 'an if statement' },
  function: { vi: 'Khối của em (hàm) và gọi nó', en: 'your own block (function) and call it' },
  variable: { vi: 'biến', en: 'a variable' },
  list: { vi: 'danh sách', en: 'a list' },
  sensor: { vi: 'cảm biến', en: 'a sensor' },
};

export function colorName(c, lang) { return lang === 'en' ? c : (COLOR_VI[c] || c); }

export function zoneName(field, id, lang) {
  const z = field && field.zones.find((q) => q.id === id);
  return (z && labelText(z.label, lang)) || id;
}

function objText(filter, lang, plural) {
  const k = KIND[(filter && filter.kind) || 'cube'] || KIND.cube;
  const c = filter && filter.color;
  if (lang === 'en') return `${c ? c + ' ' : ''}${plural ? k.enPl : k.en}`;
  return `${k.vi}${c ? ' ' + colorName(c, 'vi') : ''}`;
}

export function checkLabel(check, lang, field) {
  const en = lang === 'en';
  const zn = (id) => zoneName(field, id, lang);
  switch (check.type) {
    case 'reachZone': return en ? `The robot ends in **${zn(check.zone)}**` : `Robot dừng ở vùng **${zn(check.zone)}**`;
    case 'visitZones': {
      const names = (check.zones || []).map(zn).join(' → ');
      return en ? `Pass through **${names}**${check.ordered === false ? '' : ' in order'}` : `Đi qua ${check.ordered === false ? '' : 'lần lượt '}**${names}**`;
    }
    case 'stayInZone': return en ? `Never leave **${zn(check.zone)}**` : `Robot không ra khỏi **${zn(check.zone)}**`;
    case 'drawShape': {
      const c = check.color ? (en ? ` in ${check.color}` : ` bằng bút màu ${colorName(check.color, 'vi')}`) : '';
      return en ? `Draw the dashed shape${c}` : `Vẽ giống hình mẫu (nét đứt)${c}`;
    }
    case 'objectsInZone': {
      const all = check.count === undefined || check.count === 'all';
      return en
        ? `Bring ${all ? 'all' : check.count} ${objText(check.filter, 'en', true)} to **${zn(check.zone)}**`
        : `Đưa ${all ? 'tất cả' : check.count} ${objText(check.filter, 'vi')} vào **${zn(check.zone)}**`;
    }
    case 'objectsOutOfZone': {
      const all = check.count === undefined || check.count === 'all';
      return en
        ? `Push ${all ? 'all' : check.count} ${objText(check.filter, 'en', true)} out of **${zn(check.zone)}**`
        : `Đẩy ${all ? 'tất cả' : check.count} ${objText(check.filter, 'vi')} ra khỏi **${zn(check.zone)}**`;
    }
    case 'noCollision': return en ? 'Do not bump into walls or obstacles' : 'Không va vào tường hay vật cản';
    case 'touch': return en ? 'Touch the wall' : 'Robot chạm vào tường';
    case 'maxTime': return en ? `Finish within **${check.seconds} s**` : `Hoàn thành trong **${check.seconds} giây**`;
    case 'maxBlocks': return en ? `Use at most **${check.count} blocks**` : `Dùng không quá **${check.count} khối**`;
    case 'maxLines': return en ? `At most **${check.count} lines** of code` : `Code không quá **${check.count} dòng**`;
    case 'mustUse': { const f = FEATURE[check.feature] || { vi: check.feature, en: check.feature }; return en ? `Use **${f.en}**` : `Có dùng **${f.vi}**`; }
    case 'requireMode': return en ? 'Write the program in **Python**' : 'Viết chương trình bằng **Python**';
    case 'output':
      if (check.matchSolution) return en ? 'Print the correct answer' : 'In ra đúng kết quả';
      return en ? `Print **${check.equals || check.contains}**` : `In ra **${check.equals || check.contains}**`;
    case 'sensorRange':
      return en ? `Stop **${check.min}–${check.max} cm** from the obstacle ahead` : `Dừng cách vật cản phía trước **${check.min}–${check.max} cm**`;
    case 'floorColor': return en ? `Stop on the **${check.color}** floor` : `Dừng trên mặt sân màu **${colorName(check.color, 'vi')}**`;
    case 'beep': return en ? 'Beep' : 'Robot kêu “bíp”';
    case 'led': return en ? `Set the LED Bumper to **${check.color}**` : `Đèn nút đệm (LED Bumper) ${check.color === 'off' ? '**tắt**' : `màu **${colorName(check.color, 'vi')}**`}`;
    case 'pose': {
      const h = check.heading !== undefined ? (en ? `, facing **${check.heading}°**` : `, quay về hướng **${check.heading}°**`) : '';
      return en ? `Stop exactly at (**${check.x}, ${check.y}**)${h}` : `Dừng đúng tại điểm (**${check.x}, ${check.y}**)${h}`;
    }
    case 'say': return en ? `The robot says “${check.text}”` : `Robot nói “${check.text}”`;
    case 'finished': return en ? `Finish within ${check.seconds || ''} s` : `Chạy xong trong thời gian của bài`;
    case 'noError': return en ? 'The program runs without errors' : 'Chương trình chạy không bị lỗi';
    default: return check.type;
  }
}

// item = { check, ok, params, variant }; nhiều sân thử -> ghi rõ sân nào chưa đạt
export function checkDetail(item, lang, field, variants = 1) {
  const en = lang === 'en';
  const { check, params: p } = item;
  const zn = (id) => zoneName(field, id, lang);
  let s = '';
  switch (check.type) {
    case 'reachZone': s = en ? `The robot is about ${p.dist} cm away from ${zn(check.zone)}.` : `Robot đang cách vùng ${zn(check.zone)} khoảng ${p.dist} cm.`; break;
    case 'visitZones': s = en ? `The robot has not passed **${zn(p.missing)}**${check.ordered === false ? '' : ' (in order)'} yet.` : `Robot chưa đi qua **${zn(p.missing)}**${check.ordered === false ? '' : ' (theo đúng thứ tự)'}.`; break;
    case 'stayInZone': s = en ? `The robot left ${zn(check.zone)}.` : `Robot đã ra khỏi ${zn(check.zone)}.`; break;
    case 'drawShape':
      if (p.empty) s = en ? 'The robot has not drawn anything — remember to put the pen down!' : 'Robot chưa vẽ gì — nhớ hạ bút trước khi đi nhé!';
      else if (p.wrongColor) s = en ? 'The shape is right but the pen colour is not.' : 'Hình đúng rồi nhưng màu bút chưa đúng.';
      else {
        s = en ? `The drawing matches about ${p.percent}% of the shape.` : `Hình vẽ mới giống hình mẫu khoảng ${p.percent}%.`;
        if (p.missing) s += en ? ' Some lines are missing.' : ' Còn thiếu nét.';
        if (p.extra) s += en ? ' There are extra lines.' : ' Có nét vẽ thừa.';
      }
      break;
    case 'objectsInZone': s = en ? `Only ${p.got}/${p.need} are in ${zn(check.zone)}.` : `Mới có ${p.got}/${p.need} ${objText(check.filter, 'vi')} ở ${zn(check.zone)}.`; break;
    case 'objectsOutOfZone': s = en ? `${p.left} still inside ${zn(check.zone)}.` : `Còn ${p.left} ${objText(check.filter, 'vi')} trong ${zn(check.zone)}.`; break;
    case 'noCollision': s = en ? `The robot bumped ${p.count} time(s).` : `Robot đã va chạm ${p.count} lần.`; break;
    case 'touch': s = en ? 'The robot did not touch the wall.' : 'Robot chưa chạm vào tường.'; break;
    case 'maxTime': s = en ? `The robot took ${p.time} s.` : `Robot mất ${String(p.time).replace('.', ',')} giây.`; break;
    case 'maxBlocks': s = en ? `Your program has ${p.got} blocks.` : `Chương trình đang có ${p.got} khối.`; break;
    case 'maxLines': s = en ? `Your code has ${p.got} lines.` : `Code đang có ${p.got} dòng.`; break;
    case 'mustUse': { const f = FEATURE[check.feature] || { vi: check.feature, en: check.feature }; s = en ? `The program does not use ${f.en} yet.` : `Chương trình chưa dùng ${f.vi}.`; break; }
    case 'requireMode': s = en ? 'Switch to Python mode and run again.' : 'Hãy chuyển sang chế độ Python rồi chạy lại.'; break;
    case 'output':
      if (p.empty) s = en ? 'Nothing was printed in the Messages panel.' : 'Chương trình chưa in gì ra Bảng thông báo.';
      else s = en ? `You printed “${p.got}” — not quite right.` : `Em in ra “${p.got}” — chưa đúng.`;
      break;
    case 'sensorRange': s = en ? `The robot stopped ${p.value} cm from the obstacle.` : `Robot dừng cách vật cản ${String(p.value).replace('.', ',')} cm.`; break;
    case 'floorColor': s = en ? `The robot is on ${p.got}.` : `Robot đang đứng trên màu ${colorName(p.got, 'vi')}.`; break;
    case 'beep': s = en ? 'The robot did not beep.' : 'Robot chưa kêu bíp.'; break;
    case 'led': s = en ? `The LED Bumper is ${p.got}.` : `Đèn nút đệm đang ${p.got === 'off' ? 'tắt' : `màu ${colorName(p.got, 'vi')}`}.`; break;
    case 'pose':
      if (p.dist <= (Number(check.tolerance) || 3)) s = en ? `Right place, but ${p.headingOff}° off the heading.` : `Đúng chỗ rồi nhưng lệch hướng ${p.headingOff}°.`;
      else s = en ? `The robot is at (${p.x}, ${p.y}), ${p.dist} cm from the target.` : `Robot đang ở (${p.x}, ${p.y}), cách điểm cần đến ${String(p.dist).replace('.', ',')} cm.`;
      break;
    case 'say': s = en ? 'The robot did not say the right words.' : 'Robot chưa nói đúng câu.'; break;
    case 'finished': s = en ? `Time is up (${p.seconds} s) and the program has not finished.` : `Hết ${p.seconds} giây mà chương trình chưa xong.`; break;
    case 'noError': s = en ? 'The program has an error — see the Messages panel.' : 'Chương trình bị lỗi — xem Bảng thông báo để sửa.'; break;
    default: s = '';
  }
  if (variants > 1 && item.variant !== null && item.variant !== undefined) {
    s = (en ? `On test field ${item.variant + 1}: ` : `Ở sân thử ${item.variant + 1}: `) + s;
  }
  return s;
}
