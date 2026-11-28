import { useMemo, useState } from 'react';
import type { GradeBand, Standard } from '../data/curriculum';
import { useCurriculum } from '../curriculumContext';
import StandardDetail from './StandardDetail';

interface Props {
  band: GradeBand;
  subject: string;
  selected: string[];
  onChange: (codes: string[]) => void;
  onClose: () => void;
  /** 다른 단원에서 이미 쓴 코드(표시용) */
  usedElsewhere?: Set<string>;
}

export function matches(s: Standard, q: string): boolean {
  if (!q) return true;
  const t = q.trim().toLowerCase();
  return (
    s.code.toLowerCase().includes(t) ||
    s.text.toLowerCase().includes(t) ||
    s.area.toLowerCase().includes(t) ||
    Object.values(s.levels).some((x) => x.toLowerCase().includes(t))
  );
}

export default function StandardPicker({ band, subject, selected, onChange, onClose, usedElsewhere }: Props) {
  const cur = useCurriculum();
  const all = cur.standardsFor(band, subject);
  const areas = useMemo(() => [...new Set(all.map((s) => s.area))], [all]);
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState<Standard | null>(
    selected.length ? (cur.byCode.get(selected[0]) ?? null) : (all[0] ?? null),
  );
  const list = all.filter((s) => (!area || s.area === area) && matches(s, q));
  const sel = new Set(selected);

  function toggle(code: string) {
    const next = sel.has(code) ? selected.filter((c) => c !== code) : [...selected, code];
    // 코드 순서(교육과정 순)로 정렬
    const order = new Map(all.map((s, i) => [s.code, i]));
    next.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    onChange(next);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            성취기준 고르기 — {band}학년군 {subject}
          </h3>
          <button className="btn primary" onClick={onClose}>
            완료 ({selected.length}개 선택)
          </button>
        </div>
        <div className="picker">
          <div className="picker-list">
            <div className="row">
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">전체 영역</option>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <input placeholder="코드·문장 검색" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <ul>
              {list.map((s) => (
                <li key={s.code} className={focus?.code === s.code ? 'focus' : ''} onClick={() => setFocus(s)}>
                  <input
                    type="checkbox"
                    checked={sel.has(s.code)}
                    onChange={() => toggle(s.code)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${s.code} 선택`}
                  />
                  <div>
                    <span className="code">[{s.code}]</span> {s.text}
                    {usedElsewhere?.has(s.code) && !sel.has(s.code) && <span className="tag">다른 단원에 있음</span>}
                  </div>
                </li>
              ))}
              {list.length === 0 && <li className="muted">검색 결과가 없습니다.</li>}
            </ul>
          </div>
          <div className="picker-detail">{focus ? <StandardDetail standard={focus} /> : null}</div>
        </div>
      </div>
    </div>
  );
}
