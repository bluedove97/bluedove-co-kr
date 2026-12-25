/* IPv4 CIDR 계산 (순수 함수). 주소는 0 ~ 2^32-1 범위의 일반 숫자로 다룬다 */

export type Cidr = {
  /** 입력한 주소 */
  ip: number;
  prefix: number;
  /** 대역의 첫 주소 · 마지막 주소 */
  first: number;
  last: number;
  /** 전체 주소 수 */
  size: number;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function parseIp(text: string): Parsed<number> {
  const s = text.trim();
  if (s.includes(':')) return fail('IPv6 주소는 지원하지 않습니다. IPv4 주소를 입력하세요.');
  const parts = s.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return fail('IPv4 주소는 192.168.0.1처럼 숫자 4개를 점으로 구분해 입력하세요.');
  if (parts.some((p) => p.length > 1 && p.startsWith('0'))) return fail('앞에 0이 붙은 숫자는 8진수로 해석될 수 있어 사용할 수 없습니다. (예: 010 → 10)');
  if (parts.some((p) => Number(p) > 255)) return fail('IPv4 주소의 각 자리는 0~255 사이여야 합니다.');
  return { ok: true, value: parts.reduce((n, p) => n * 256 + Number(p), 0) };
}

export function formatIp(n: number): string {
  return [16777216, 65536, 256, 1].map((d) => Math.floor(n / d) % 256).join('.');
}

export function blockSize(prefix: number): number {
  return 2 ** (32 - prefix);
}

export function maskOf(prefix: number): number {
  return 2 ** 32 - blockSize(prefix);
}

export function wildcardOf(prefix: number): number {
  return blockSize(prefix) - 1;
}

export function toBinary(n: number): string {
  return n.toString(2).padStart(32, '0');
}

export function makeCidr(ip: number, prefix: number): Cidr {
  const size = blockSize(prefix);
  const first = ip - (ip % size);
  return { ip, prefix, first, last: first + size - 1, size };
}

/** "/24" 의 24 또는 "255.255.255.0" → 프리픽스 길이 */
function parsePrefix(text: string): Parsed<number> {
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    return n <= 32 ? { ok: true, value: n } : fail('프리픽스 길이는 0~32 사이여야 합니다.');
  }
  if (!text.includes('.')) return fail('/ 뒤에 프리픽스 길이(0~32) 또는 서브넷 마스크를 입력하세요.');
  const mask = parseIp(text);
  if (!mask.ok) return fail('서브넷 마스크 형식이 올바르지 않습니다. (예: 255.255.255.0)');
  for (let p = 0; p <= 32; p++) if (maskOf(p) === mask.value) return { ok: true, value: p };
  return fail('서브넷 마스크는 2진수로 1이 앞쪽에 연속해야 합니다. (예: 255.255.255.0)');
}

/** "IP/프리픽스", "IP/마스크", "IP 마스크", "IP"(= /32) */
export function parseCidr(text: string): Parsed<Cidr> {
  const s = text.trim();
  if (!s) return fail('IPv4 주소나 CIDR을 입력하세요.');
  const m = /^([^\s/]+)(?:\s*\/\s*|\s+)(\S*)$/.exec(s);
  const ip = parseIp(m ? m[1] : s);
  if (!ip.ok) return ip;
  if (!m) return { ok: true, value: makeCidr(ip.value, 32) };
  const prefix = parsePrefix(m[2]);
  if (!prefix.ok) return prefix;
  return { ok: true, value: makeCidr(ip.value, prefix.value) };
}

export function formatCidr(c: { first: number; prefix: number }): string {
  return formatIp(c.first) + '/' + c.prefix;
}

/** 호스트에 할당할 수 있는 범위. /31 은 RFC 3021(점대점 링크), /32 는 단일 호스트 */
export function usableRange(c: Cidr): { first: number; last: number; count: number } {
  if (c.prefix >= 31) return { first: c.first, last: c.last, count: c.size };
  return { first: c.first + 1, last: c.last - 1, count: c.size - 2 };
}

/** 대역을 newPrefix 크기로 나눈 앞쪽 limit 개 */
export function splitCidr(c: Cidr, newPrefix: number, limit: number): Cidr[] {
  const step = blockSize(newPrefix);
  const count = Math.min(limit, c.size / step);
  return Array.from({ length: count }, (_, i) => makeCidr(c.first + i * step, newPrefix));
}

/** 시작~끝 주소를 빠짐없이 덮는 최소 개수의 CIDR 목록 */
export function rangeToCidrs(start: number, end: number): Cidr[] {
  const out: Cidr[] = [];
  let cur = start;
  while (cur <= end) {
    let prefix = 32;
    while (prefix > 0 && cur % blockSize(prefix - 1) === 0 && cur + blockSize(prefix - 1) - 1 <= end) prefix--;
    out.push(makeCidr(cur, prefix));
    cur += blockSize(prefix);
  }
  return out;
}

/** 특수 용도 대역 (IANA IPv4 Special-Purpose Address Registry 중 자주 쓰는 것) */
const SPECIAL: { first: number; last: number; label: string }[] = (
  [
    ['10.0.0.0/8', '사설 IP (RFC 1918, 10.0.0.0/8)'],
    ['172.16.0.0/12', '사설 IP (RFC 1918, 172.16.0.0/12)'],
    ['192.168.0.0/16', '사설 IP (RFC 1918, 192.168.0.0/16)'],
    ['127.0.0.0/8', '루프백 (127.0.0.0/8)'],
    ['169.254.0.0/16', '링크 로컬 (169.254.0.0/16)'],
    ['100.64.0.0/10', '통신사 공유 주소, CGNAT (100.64.0.0/10)'],
    ['192.0.2.0/24', '문서·예제용 (TEST-NET-1)'],
    ['198.51.100.0/24', '문서·예제용 (TEST-NET-2)'],
    ['203.0.113.0/24', '문서·예제용 (TEST-NET-3)'],
    ['198.18.0.0/15', '네트워크 성능 시험용 (198.18.0.0/15)'],
    ['192.0.0.0/24', 'IETF 프로토콜용 (192.0.0.0/24)'],
    ['0.0.0.0/8', '현재 네트워크 (0.0.0.0/8)'],
    ['224.0.0.0/4', '멀티캐스트 (224.0.0.0/4)'],
    ['240.0.0.0/4', '예약됨 (240.0.0.0/4)'],
  ] as const
).map(([cidr, label]) => {
  const p = parseCidr(cidr);
  if (!p.ok) throw new Error(cidr);
  return { first: p.value.first, last: p.value.last, label };
});

export function describeScope(c: Cidr): string {
  const inside = SPECIAL.find((s) => s.first <= c.first && c.last <= s.last);
  if (inside) return inside.label;
  if (SPECIAL.some((s) => s.first <= c.last && c.first <= s.last)) return '공인 IP와 특수 용도 대역이 섞여 있음';
  return '공인 IP';
}
