import { useState } from 'react';
import { useApp, useWs } from '../store';
import { nationalTag, SCALE_PRESETS, validateScale } from '../model/scale';
import { newId } from '../model/workspace';
import type { ScaleLevel } from '../model/types';
import type { NationalLevel } from '../data/curriculum';
import { supportsFileHandles } from '../storage/fileAccess';

function ScaleEditor() {
  const ws = useWs();
  const update = useApp((s) => s.update);
  const [scale, setScale] = useState<ScaleLevel[]>(structuredClone(ws.settings.scale));
  const [msg, setMsg] = useState<string | null>(null);
  const err = validateScale(scale);
  const changed = JSON.stringify(scale) !== JSON.stringify(ws.settings.scale);

  const edit = (i: number, patch: Partial<ScaleLevel>) => setScale(scale.map((l, j) => (i === j ? { ...l, ...patch } : l)));

  return (
    <div className="card">
      <h3>평가 단계</h3>
      <p className="muted small">
        새로 만드는 평가에 적용됩니다. 이미 만든 평가는 만들 때의 단계를 그대로 씁니다(결과가 없는 평가는 평가 화면에서 바꿀 수 있습니다).
      </p>
      <div className="row">
        {SCALE_PRESETS.map((p) => (
          <button key={p.name} className="btn small" onClick={() => setScale(structuredClone(p.scale))}>
            {p.name}
          </button>
        ))}
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>순서</th>
            <th>단계 이름</th>
            <th>국가 수준</th>
            <th>구분(상·하 등)</th>
            <th>보충 지도 대상</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {scale.map((l, i) => (
            <tr key={l.id}>
              <td>{i + 1}</td>
              <td>
                <input value={l.label} onChange={(e) => edit(i, { label: e.target.value })} />
              </td>
              <td>
                <select value={l.national} onChange={(e) => edit(i, { national: e.target.value as NationalLevel })}>
                  <option value="A">A (우수)</option>
                  <option value="B">B (보통)</option>
                  <option value="C">C (제한적)</option>
                </select>
              </td>
              <td>
                <input value={l.tier ?? ''} onChange={(e) => edit(i, { tier: e.target.value || undefined })} style={{ width: 60 }} />
              </td>
              <td>
                <input type="checkbox" checked={l.remediation} onChange={(e) => edit(i, { remediation: e.target.checked })} />
              </td>
              <td>
                <button className="btn small danger" onClick={() => setScale(scale.filter((_, j) => j !== i))}>
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <button
          className="btn small"
          onClick={() => setScale([...scale, { id: newId('L'), label: '', national: 'C', remediation: false }])}
        >
          단계 추가
        </button>
        <span className="muted small">미리보기: {scale.map((l) => `${l.label}=${nationalTag(l)}`).join(' · ')}</span>
      </div>
      {err && <p className="error">{err}</p>}
      {msg && <p className="ok">{msg}</p>}
      <button
        className="btn primary"
        disabled={!!err || !changed}
        onClick={() => {
          update((w) => (w.settings.scale = structuredClone(scale)));
          setMsg('저장했습니다. 새로 만드는 평가부터 적용됩니다.');
        }}
      >
        단계 설정 저장
      </button>
    </div>
  );
}

function FileSettings() {
  const ws = useWs();
  const { fileName, handle, secret, saveState, lastSavedAt, saveAs, saveNow, setPassword, close, update } = useApp();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="card">
      <h3>작업 파일</h3>
      <dl className="kv">
        <dt>파일</dt>
        <dd>{fileName || '(아직 저장 안 함)'}</dd>
        <dt>자동 저장</dt>
        <dd>
          {handle
            ? '켜짐 — 바뀔 때마다 이 파일에 저장합니다.'
            : supportsFileHandles()
              ? '꺼짐 — "다른 이름으로 저장"으로 파일 위치를 고르면 켜집니다.'
              : '이 브라우저는 자동 저장을 지원하지 않습니다. "지금 저장"으로 파일을 내려받으세요.'}
        </dd>
        <dt>마지막 저장</dt>
        <dd>{lastSavedAt ? new Date(lastSavedAt).toLocaleString('ko-KR') : '없음'}</dd>
        <dt>암호</dt>
        <dd>{secret ? '설정됨' : '없음'}</dd>
      </dl>
      <label className="field">
        <span>작업 이름</span>
        <input value={ws.title} onChange={(e) => update((w) => (w.title = e.target.value))} />
      </label>
      <div className="row">
        <button className="btn primary" onClick={() => void saveNow()}>
          지금 저장
        </button>
        <button className="btn" onClick={() => void saveAs()}>
          다른 이름으로 저장 (백업)
        </button>
      </div>

      <h4>암호 {secret ? '변경' : '설정'}</h4>
      <div className="row">
        <input type="password" placeholder="새 암호" value={pw} onChange={(e) => setPw(e.target.value)} />
        <input type="password" placeholder="새 암호 확인" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <button
          className="btn"
          disabled={!pw || pw !== pw2}
          onClick={async () => {
            await setPassword(pw);
            setPw('');
            setPw2('');
            setMsg('암호를 설정했습니다. 다음 저장부터 암호화됩니다.');
          }}
        >
          적용
        </button>
        {secret && (
          <button
            className="btn danger"
            onClick={async () => {
              if (!confirm('암호를 해제할까요? 파일이 암호 없이 저장됩니다.')) return;
              await setPassword(null);
              setMsg('암호를 해제했습니다.');
            }}
          >
            암호 해제
          </button>
        )}
      </div>
      <p className="hint">암호를 잊으면 파일을 열 수 없습니다. 복구 방법이 없으니 안전한 곳에 적어 두세요.</p>
      {msg && <p className="ok">{msg}</p>}

      <h4>파일 닫기</h4>
      <button
        className="btn"
        onClick={() => {
          if (saveState !== 'saved' && !confirm('저장하지 않은 변경이 있습니다. 그래도 닫을까요? (변경 내용이 사라집니다)')) return;
          void close();
        }}
      >
        파일 닫기
      </button>
      <p className="hint">공용 PC에서는 작업 후 파일을 닫아 주세요. 브라우저에 남은 임시 보관본도 지워집니다.</p>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div>
      <h2>설정·파일</h2>
      <FileSettings />
      <ScaleEditor />
      <div className="card">
        <h3>데이터 출처</h3>
        <p className="small">
          2022 개정 교육과정 [별책1·2](국가교육위원회 고시 제2026-1호 반영), 교과 각론, 「2022 개정 교육과정에 따른 초등학교 1~2·3~4·5~6학년군
          성취수준」(교육부·한국교육과정평가원, 2026.2.). 공공누리 출처표시 공공저작물이며 문장은 원문 그대로입니다.
        </p>
        <p className="small muted">
          국가 성취수준: A 우수 · B 보통 · C 제한적. 1~2학년 통합교과는 현행(2022) 기준입니다.
        </p>
      </div>
    </div>
  );
}
