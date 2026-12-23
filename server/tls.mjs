// HTTPS trong mạng nội bộ của trung tâm: tự tạo chứng chỉ (không cần cài thêm gì).
//  - Một "chứng chỉ gốc" (CA) riêng của trung tâm, chỉ có hiệu lực cho địa chỉ mạng nội bộ (10.x, 172.16–31.x, 192.168.x,
//    169.254.x, 100.64–127.x, 127.x) và "localhost" — nhờ ràng buộc tên (Name Constraints) nên dù lộ ra cũng không giả
//    mạo được trang web nào trên Internet. Cài chứng chỉ gốc này một lần trên máy học sinh là hết cảnh báo.
//  - Chứng chỉ của máy chủ do CA ký, ghi các địa chỉ IP hiện tại; đổi IP thì tự tạo lại lúc khởi động.
// Trình duyệt chỉ cho dùng micro (ghi âm ở Level 2) trên https:// hoặc localhost — vì vậy máy chủ mở thêm cổng https.
import { generateKeyPairSync, createPrivateKey, createPublicKey, sign, createHash, randomBytes, X509Certificate } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------- mã hóa DER tối giản
function derLen(n) {
  if (n < 128) return Buffer.from([n]);
  const b = [];
  while (n > 0) { b.unshift(n & 0xff); n = Math.floor(n / 256); }
  return Buffer.from([0x80 | b.length, ...b]);
}
const tlv = (tag, content) => Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
const seq = (...items) => tlv(0x30, Buffer.concat(items));
const set = (...items) => tlv(0x31, Buffer.concat(items));
function int(bytes) {
  let b = Buffer.from(bytes);
  while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return tlv(0x02, b);
}
function oid(s) {
  const p = s.split('.').map(Number);
  const out = [40 * p[0] + p[1]];
  for (const v of p.slice(2)) {
    const st = [v & 0x7f];
    let x = Math.floor(v / 128);
    while (x > 0) { st.unshift((x & 0x7f) | 0x80); x = Math.floor(x / 128); }
    out.push(...st);
  }
  return tlv(0x06, Buffer.from(out));
}
const utf8 = (s) => tlv(0x0c, Buffer.from(s, 'utf8'));
const bool = (v) => tlv(0x01, Buffer.from([v ? 0xff : 0]));
const octet = (b) => tlv(0x04, b);
const bits = (b, unused = 0) => tlv(0x03, Buffer.concat([Buffer.from([unused]), b]));
function time(d) {
  const p = (x) => String(x).padStart(2, '0');
  const rest = `${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
  const y = d.getUTCFullYear();
  return y < 2050 ? tlv(0x17, Buffer.from(String(y).slice(2) + rest)) : tlv(0x18, Buffer.from(String(y) + rest));
}
const name = (cn) => seq(set(seq(oid('2.5.4.10'), utf8('RoboNhí'))), set(seq(oid('2.5.4.3'), utf8(cn))));
const ECDSA_SHA256 = () => seq(oid('1.2.840.10045.4.3.2'));
const ext = (id, value, critical = false) => (critical ? seq(oid(id), bool(true), octet(value)) : seq(oid(id), octet(value)));
const ipBytes = (ip) => Buffer.from(ip.split('.').map(Number));

// phần khóa công khai (BIT STRING) trong SubjectPublicKeyInfo — để tính mã nhận dạng khóa
function publicKeyBits(spki) {
  let i = 1;
  const readLen = () => {
    let n = spki[i++];
    if (n & 0x80) { const k = n & 0x7f; n = 0; for (let j = 0; j < k; j++) n = n * 256 + spki[i++]; }
    return n;
  };
  readLen();          // SEQUENCE ngoài
  i++;                // thẻ AlgorithmIdentifier
  i += readLen();     // bỏ qua AlgorithmIdentifier
  i++;                // thẻ BIT STRING
  const n = readLen();
  return spki.subarray(i + 1, i + n);
}
const keyId = (spki) => createHash('sha1').update(publicKeyBits(spki)).digest();

// dải địa chỉ mạng nội bộ (CA chỉ có hiệu lực trong các dải này)
export const PRIVATE_RANGES = [
  ['10.0.0.0', '255.0.0.0'], ['172.16.0.0', '255.240.0.0'], ['192.168.0.0', '255.255.0.0'],
  ['169.254.0.0', '255.255.0.0'], ['100.64.0.0', '255.192.0.0'], ['127.0.0.0', '255.0.0.0'],
];
const toNum = (ip) => ip.split('.').reduce((a, x) => a * 256 + Number(x), 0);
export const isPrivateIp = (ip) => /^\d+\.\d+\.\d+\.\d+$/.test(ip) && PRIVATE_RANGES.some(([n, m]) => (toNum(ip) & toNum(m)) >>> 0 === toNum(n) >>> 0);

function makeCert({ subjectCN, issuerCN, publicKey, signKey, days, extensions }) {
  const now = Date.now();
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  const serial = randomBytes(16);
  serial[0] &= 0x7f;
  const tbs = seq(
    tlv(0xa0, int([2])),
    int(serial),
    ECDSA_SHA256(),
    name(issuerCN),
    seq(time(new Date(now - 60 * 60 * 1000)), time(new Date(now + days * 86400000))),
    name(subjectCN),
    spki,
    tlv(0xa3, seq(...extensions(spki))),
  );
  const sig = sign('sha256', tbs, signKey); // khóa EC: chữ ký dạng DER
  const der = seq(tbs, ECDSA_SHA256(), bits(sig));
  return `-----BEGIN CERTIFICATE-----\n${der.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
}

export function createCA(label) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const cn = `RoboNhí – chứng chỉ gốc của trung tâm (mạng nội bộ) ${label || randomBytes(3).toString('hex')}`;
  const subtrees = [...PRIVATE_RANGES.map(([n, m]) => seq(tlv(0x87, Buffer.concat([ipBytes(n), ipBytes(m)])))), seq(tlv(0x82, Buffer.from('localhost')))];
  const cert = makeCert({
    subjectCN: cn, issuerCN: cn, publicKey, signKey: privateKey, days: 3650,
    extensions: (spki) => [
      ext('2.5.29.19', seq(bool(true), int([0])), true),               // basicConstraints: CA, chỉ ký chứng chỉ máy chủ
      ext('2.5.29.15', bits(Buffer.from([0x06]), 1), true),            // keyUsage: keyCertSign, cRLSign
      ext('2.5.29.30', seq(tlv(0xa0, Buffer.concat(subtrees))), true), // nameConstraints: chỉ mạng nội bộ + localhost
      ext('2.5.29.14', octet(keyId(spki))),                            // subjectKeyIdentifier
    ],
  });
  return { cn, key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert };
}

// names: tên miền thêm (chỉ dùng trong kiểm thử — CA không chấp nhận tên ngoài mạng nội bộ)
export function createServerCert(ca, ips, { names = [], anyIp = false } = {}) {
  const caKey = createPrivateKey(ca.key);
  const caSpki = createPublicKey(caKey).export({ type: 'spki', format: 'der' });
  const caCN = new X509Certificate(ca.cert).subject.split('\n').find((l) => l.startsWith('CN=')).slice(3);
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const list = [...new Set(['127.0.0.1', ...ips.filter((ip) => anyIp || isPrivateIp(ip))])];
  const san = seq(...['localhost', ...names].map((n) => tlv(0x82, Buffer.from(n))), ...list.map((ip) => tlv(0x87, ipBytes(ip))));
  const cert = makeCert({
    subjectCN: list.find((ip) => ip !== '127.0.0.1') || 'localhost', issuerCN: caCN, publicKey, signKey: caKey, days: 397,
    extensions: (spki) => [
      ext('2.5.29.19', seq(), true),                                   // không phải CA
      ext('2.5.29.15', bits(Buffer.from([0x80]), 7), true),            // keyUsage: digitalSignature
      ext('2.5.29.37', seq(oid('1.3.6.1.5.5.7.3.1'))),                 // extKeyUsage: serverAuth
      ext('2.5.29.17', san),                                           // subjectAltName
      ext('2.5.29.14', octet(keyId(spki))),
      ext('2.5.29.35', seq(tlv(0x80, keyId(caSpki)))),                 // authorityKeyIdentifier
    ],
  });
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert, ips: list };
}

const soon = (pem, days) => new Date(new X509Certificate(pem).validTo).getTime() < Date.now() + days * 86400000;

// Đọc / tạo chứng chỉ trong thư mục dir. Trả về { key, cert, caCert, fingerprint, ips }
export function ensureTls(dir, { ips = [] } = {}) {
  mkdirSync(dir, { recursive: true });
  const f = (n) => join(dir, n);
  let ca = null;
  if (existsSync(f('ca-key.pem')) && existsSync(f('ca-cert.pem'))) {
    ca = { key: readFileSync(f('ca-key.pem'), 'utf8'), cert: readFileSync(f('ca-cert.pem'), 'utf8') };
    try { if (soon(ca.cert, 60)) ca = null; } catch (_) { ca = null; }
  }
  let caChanged = false;
  if (!ca) {
    ca = createCA();
    writeFileSync(f('ca-key.pem'), ca.key, { mode: 0o600 });
    writeFileSync(f('ca-cert.pem'), ca.cert);
    caChanged = true;
  }
  const want = [...new Set(['127.0.0.1', ...ips.filter(isPrivateIp)])].sort();
  let leaf = null;
  if (!caChanged && existsSync(f('server-key.pem')) && existsSync(f('server-cert.pem')) && existsSync(f('server-ips.json'))) {
    try {
      const had = JSON.parse(readFileSync(f('server-ips.json'), 'utf8'));
      const cert = readFileSync(f('server-cert.pem'), 'utf8');
      if (JSON.stringify([...had].sort()) === JSON.stringify(want) && !soon(cert, 30) && new X509Certificate(cert).checkIssued(new X509Certificate(ca.cert))) {
        leaf = { key: readFileSync(f('server-key.pem'), 'utf8'), cert, ips: had };
      }
    } catch (_) { leaf = null; }
  }
  if (!leaf) {
    leaf = createServerCert(ca, want);
    writeFileSync(f('server-key.pem'), leaf.key, { mode: 0o600 });
    writeFileSync(f('server-cert.pem'), leaf.cert);
    writeFileSync(f('server-ips.json'), JSON.stringify(leaf.ips));
  }
  return { key: leaf.key, cert: leaf.cert, caCert: ca.cert, fingerprint: new X509Certificate(ca.cert).fingerprint256, ips: leaf.ips };
}
