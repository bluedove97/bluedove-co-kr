'use client';

import { useState } from 'react';
import CopyButton from '@/components/common/CopyButton';
import StatusBox from '@/components/common/StatusBox';
import { TabList, tabPanelProps, type TabDef } from '@/components/common/Tabs';
import {
  blockSize,
  describeScope,
  formatCidr,
  formatIp,
  maskOf,
  parseCidr,
  parseIp,
  rangeToCidrs,
  splitCidr,
  toBinary,
  usableRange,
  wildcardOf,
  type Cidr,
} from '@/utils/cidr';

type TabId = 'calc' | 'split' | 'range' | 'contains';
const TABS: TabDef<TabId>[] = [
  { id: 'calc', label: 'CIDR 계산' },
  { id: 'split', label: '서브넷 분할' },
  { id: 'range', label: 'IP 범위 → CIDR' },
  { id: 'contains', label: '포함 여부 확인' },
];

const PREFIXES = Array.from({ length: 33 }, (_, i) => i);
const EXAMPLES = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '192.168.1.0/24', '10.0.1.0/28'];
/** 분할 결과를 한 번에 표시하는 최대 개수 */
const SPLIT_LIMIT = 512;

const num = (n: number) => n.toLocaleString('en-US');
const rangeText = (a: number, b: number) => (a === b ? formatIp(a) : formatIp(a) + ' ~ ' + formatIp(b));

/* ---------- 2진수 표시 ---------- */
function BitRow({ label, value, prefix }: { label: string; value: number; prefix: number }) {
  const bits = toBinary(value);
  return (
    <div className="cidr-bit-row">
      <span className="stat-label">{label}</span>
      <span className="cidr-bits mono">
        {[0, 8, 16, 24].map((o) => {
          const cut = Math.max(0, Math.min(8, prefix - o));
          const octet = bits.slice(o, o + 8);
          return (
            <span key={o} className="cidr-octet">
              <span className="net">{octet.slice(0, cut)}</span>
              <span className="host">{octet.slice(cut)}</span>
            </span>
          );
        })}
      </span>
    </div>
  );
}

/* ---------- CIDR 목록 표 (분할 · 범위 변환 공용) ---------- */
function CidrTable({ list, caption }: { list: Cidr[]; caption: string }) {
  return (
    <div className="cidr-table-box" tabIndex={0} role="region" aria-label={caption}>
      <table className="cidr-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">CIDR</th>
            <th scope="col">주소 범위</th>
            <th scope="col">전체 주소</th>
            <th scope="col">사용 가능</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c, i) => (
            <tr key={c.first}>
              <td className="mono">{i + 1}</td>
              <td className="mono strong">{formatCidr(c)}</td>
              <td className="mono">{rangeText(c.first, c.last)}</td>
              <td className="mono">{num(c.size)}</td>
              <td className="mono">{num(usableRange(c).count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- 1. CIDR 계산 ---------- */
function CalcPanel() {
  const [text, setText] = useState('192.168.0.10/24');
  const parsed = parseCidr(text);
  const c = parsed.ok ? parsed.value : null;
  const usable = c && usableRange(c);

  const rows: [string, string][] = [];
  if (c && usable) {
    rows.push(
      ['CIDR 표기', formatCidr(c)],
      [c.prefix === 32 ? 'IP 주소' : '네트워크 주소', formatIp(c.first)],
      ['브로드캐스트 주소', c.prefix >= 31 ? '없음' : formatIp(c.last)],
      ['사용 가능한 호스트 범위', rangeText(usable.first, usable.last)],
      ['서브넷 마스크', formatIp(maskOf(c.prefix))],
      ['와일드카드 마스크', formatIp(wildcardOf(c.prefix))],
      ['주소 종류', describeScope(c)],
    );
    if (c.prefix >= 16 && c.prefix <= 28) rows.push(['AWS 서브넷으로 쓸 때', num(c.size - 5) + '개 사용 가능 (5개 예약)']);
  }

  return (
    <div className="stack">
      <div className="cidr-form">
        <div className="field">
          <label className="label" htmlFor="cidr-in">
            IPv4 주소 / 프리픽스
          </label>
          <input
            id="cidr-in"
            className="input mono"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="192.168.0.10/24"
            value={text}
            aria-invalid={!c || undefined}
            aria-describedby="cidr-in-hint"
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="cidr-prefix">
            프리픽스 길이
          </label>
          <select
            id="cidr-prefix"
            className="select mono"
            value={c ? c.prefix : ''}
            onChange={(e) => setText(text.trim().split(/[\s/]/)[0] + '/' + e.target.value)}
          >
            {!c && <option value="">선택</option>}
            {PREFIXES.map((p) => (
              <option key={p} value={p}>
                /{p} ({formatIp(maskOf(p))})
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="hint" id="cidr-in-hint">
        192.168.0.10/255.255.255.0처럼 서브넷 마스크로 입력해도 됩니다. 프리픽스를 생략하면 /32(주소 1개)로 계산합니다.
      </p>
      <div className="btn-row" role="group" aria-label="예시 대역">
        {EXAMPLES.map((ex) => (
          <button key={ex} className="btn btn-outline btn-sm mono" type="button" onClick={() => setText(ex)}>
            {ex}
          </button>
        ))}
      </div>

      <StatusBox status={parsed.ok ? { kind: '', text: '' } : { kind: text.trim() ? 'err' : 'warn', text: parsed.error }} />

      {c && usable && (
        <>
          <div className="stat-row cidr-stats">
            <div className="stat">
              <div className="stat-label">전체 주소</div>
              <div className="stat-value">{num(c.size)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">사용 가능한 호스트</div>
              <div className="stat-value">{num(usable.count)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">네트워크 / 호스트 비트</div>
              <div className="stat-value">
                {c.prefix} / {32 - c.prefix}
              </div>
            </div>
          </div>

          <table className="kv cidr-kv">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>
                    <div className="copy-cell">
                      <span className={/[가-힣]/.test(v) ? undefined : 'mono'}>{v}</span>
                      {!/[가-힣]/.test(v) && <CopyButton value={v} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="surface cidr-bin">
            <BitRow label="입력한 IP" value={c.ip} prefix={c.prefix} />
            <BitRow label="서브넷 마스크" value={maskOf(c.prefix)} prefix={c.prefix} />
            <BitRow label="네트워크 주소" value={c.first} prefix={c.prefix} />
            <p className="hint cidr-legend">
              <span className="net">■ 네트워크 비트</span> <span className="host">■ 호스트 비트</span>
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- 2. 서브넷 분할 ---------- */
function SplitPanel() {
  const [text, setText] = useState('10.0.0.0/16');
  const [target, setTarget] = useState(20);
  const parsed = parseCidr(text);
  const c = parsed.ok ? parsed.value : null;
  const canSplit = c !== null && c.prefix < 32;
  // 원본 대역이 바뀌어 선택값이 맞지 않으면 4등분을 기본값으로 쓴다
  const prefix = c && target <= c.prefix ? Math.min(32, c.prefix + 2) : target;
  const total = c && canSplit ? c.size / blockSize(prefix) : 0;
  const list = c && canSplit ? splitCidr(c, prefix, SPLIT_LIMIT) : [];

  return (
    <div className="stack">
      <div className="cidr-form">
        <div className="field">
          <label className="label" htmlFor="cidr-split-in">
            나눌 대역 (CIDR)
          </label>
          <input
            id="cidr-split-in"
            className="input mono"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="10.0.0.0/16"
            value={text}
            aria-invalid={!c || undefined}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="cidr-split-prefix">
            나눌 크기
          </label>
          <select id="cidr-split-prefix" className="select" value={canSplit ? prefix : ''} disabled={!canSplit} onChange={(e) => setTarget(Number(e.target.value))}>
            {!canSplit && <option value="">선택</option>}
            {c &&
              PREFIXES.filter((p) => p > c.prefix).map((p) => (
                <option key={p} value={p}>
                  /{p} · {num(c.size / blockSize(p))}개로 분할
                </option>
              ))}
          </select>
        </div>
      </div>

      <StatusBox
        status={
          !parsed.ok
            ? { kind: text.trim() ? 'err' : 'warn', text: parsed.error }
            : !canSplit
              ? { kind: 'warn', text: '/32는 주소가 1개라 더 나눌 수 없습니다.' }
              : {
                  kind: 'ok',
                  text:
                    formatCidr(parsed.value) +
                    ' 대역을 /' +
                    prefix +
                    ' 서브넷 ' +
                    num(total) +
                    '개로 나눴습니다.' +
                    (total > SPLIT_LIMIT ? ' 목록에는 앞의 ' + SPLIT_LIMIT + '개만 표시합니다.' : ''),
                }
        }
      />
      {list.length > 0 && (
        <>
          <div className="btn-row">
            <CopyButton
              className="btn btn-outline btn-sm"
              label={total > SPLIT_LIMIT ? '표시된 ' + SPLIT_LIMIT + '개 복사' : 'CIDR 목록 복사'}
              value={() => list.map(formatCidr).join('\n')}
            />
          </div>
          <CidrTable list={list} caption="분할된 서브넷 목록" />
        </>
      )}
    </div>
  );
}

/* ---------- 3. IP 범위 → CIDR ---------- */
function RangePanel() {
  const [from, setFrom] = useState('192.168.0.10');
  const [to, setTo] = useState('192.168.0.50');
  const a = parseIp(from);
  const b = parseIp(to);
  let error = '';
  if (!a.ok) error = '시작 IP: ' + a.error;
  else if (!b.ok) error = '끝 IP: ' + b.error;
  else if (a.value > b.value) error = '시작 IP가 끝 IP보다 큽니다.';
  const list = a.ok && b.ok && !error ? rangeToCidrs(a.value, b.value) : [];
  const total = list.reduce((n, c) => n + c.size, 0);

  return (
    <div className="stack">
      <div className="grid-2 cidr-range">
        <div className="field">
          <label className="label" htmlFor="cidr-from">
            시작 IP
          </label>
          <input id="cidr-from" className="input mono" autoComplete="off" spellCheck={false} placeholder="192.168.0.10" value={from} aria-invalid={!a.ok || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="cidr-to">
            끝 IP
          </label>
          <input id="cidr-to" className="input mono" autoComplete="off" spellCheck={false} placeholder="192.168.0.50" value={to} aria-invalid={!b.ok || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <StatusBox status={error ? { kind: 'err', text: error } : { kind: 'ok', text: '주소 ' + num(total) + '개를 CIDR ' + list.length + '개로 표현했습니다.' }} />
      {list.length > 0 && (
        <>
          <div className="btn-row">
            <CopyButton className="btn btn-outline btn-sm" label="CIDR 목록 복사" value={() => list.map(formatCidr).join('\n')} />
          </div>
          <CidrTable list={list} caption="IP 범위를 변환한 CIDR 목록" />
        </>
      )}
    </div>
  );
}

/* ---------- 4. 포함 여부 ---------- */
function checkLine(base: Cidr, line: string): { kind: 'ok' | 'err' | 'warn'; label: string; note: string } {
  const p = parseCidr(line);
  if (!p.ok) return { kind: 'warn', label: '형식 오류', note: p.error };
  const t = p.value;
  if (base.first <= t.first && t.last <= base.last) return { kind: 'ok', label: '포함', note: '' };
  if (t.first <= base.first && base.last <= t.last) return { kind: 'err', label: '일부만 겹침', note: '기준 대역보다 큰 대역입니다.' };
  return { kind: 'err', label: '미포함', note: '' };
}

function ContainsPanel() {
  const [text, setText] = useState('10.0.0.0/16');
  const [targets, setTargets] = useState('10.0.3.25\n10.1.0.1\n10.0.128.0/20');
  const parsed = parseCidr(text);
  const base = parsed.ok ? parsed.value : null;
  const lines = targets
    .split(/[\n,]/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="stack">
      <div className="field">
        <label className="label" htmlFor="cidr-base">
          기준 대역 (CIDR)
        </label>
        <input id="cidr-base" className="input mono" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="10.0.0.0/16" value={text} aria-invalid={!base || undefined} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="field">
        <label className="label" htmlFor="cidr-targets">
          확인할 IP 또는 CIDR (한 줄에 하나씩)
        </label>
        <textarea id="cidr-targets" className="textarea code-area cidr-targets" autoCapitalize="off" spellCheck={false} value={targets} onChange={(e) => setTargets(e.target.value)} />
      </div>
      {!parsed.ok ? (
        <StatusBox status={{ kind: 'err', text: '기준 대역: ' + parsed.error }} />
      ) : (
        <StatusBox status={lines.length ? { kind: '', text: '기준 대역 ' + formatCidr(parsed.value) + ' (' + rangeText(parsed.value.first, parsed.value.last) + ')' } : { kind: 'warn', text: '확인할 IP나 CIDR을 입력하세요.' }} />
      )}
      {base && lines.length > 0 && (
        <ul className="cidr-checks">
          {lines.map((line, i) => {
            const r = checkLine(base, line);
            return (
              <li key={i}>
                <span className="mono">{line}</span>
                <span className={'claim-badge ' + r.kind}>{r.label}</span>
                {r.note && <span className="hint">{r.note}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function CidrTool() {
  const [tab, setTab] = useState<TabId>('calc');
  return (
    <section className="tool">
      <div className="wrap">
        <TabList base="cidr" tabs={TABS} value={tab} onChange={setTab} label="CIDR 계산 기능" />
        <div {...tabPanelProps('cidr', 'calc', tab)}>
          <CalcPanel />
        </div>
        <div {...tabPanelProps('cidr', 'split', tab)}>
          <SplitPanel />
        </div>
        <div {...tabPanelProps('cidr', 'range', tab)}>
          <RangePanel />
        </div>
        <div {...tabPanelProps('cidr', 'contains', tab)}>
          <ContainsPanel />
        </div>
      </div>
    </section>
  );
}
