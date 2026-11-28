import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store';
import { createWorkspace } from '../model/workspace';
import { deriveSecret, deserialize, isEncrypted, PasswordRequiredError, FILE_EXT } from '../storage/fileFormat';
import { DRAFT_KEY, HANDLE_KEY, kvGet, requestPersistence, type Draft } from '../storage/idb';
import {
  ensurePermission,
  isAbort,
  pickFileFallback,
  pickOpenHandle,
  readHandle,
  supportsFileHandles,
} from '../storage/fileAccess';

interface Pending {
  text: string;
  handle: FileSystemFileHandle | null;
  fileName: string;
  dirty: boolean;
}

export default function StartPage() {
  const open = useApp((s) => s.open);
  const saveAs = useApp((s) => s.saveAs);
  const [recent, setRecent] = useState<FileSystemFileHandle | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState(`${new Date().getFullYear()}학년도 성취기준 기록`);
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');

  const fsSupported = supportsFileHandles();

  useEffect(() => {
    void requestPersistence();
    kvGet<FileSystemFileHandle>(HANDLE_KEY).then((h) => setRecent(h ?? null), () => undefined);
    kvGet<Draft>(DRAFT_KEY).then((d) => setDraft(d?.dirty ? d : null), () => undefined);
  }, []);

  async function finish(p: Pending, pw?: string) {
    setBusy(true);
    setError(null);
    try {
      const { workspace, secret } = await deserialize(p.text, pw);
      window.location.hash = '#/';
      open({ ws: workspace, secret, handle: p.handle, fileName: p.fileName, dirty: p.dirty });
    } catch (e) {
      if (e instanceof PasswordRequiredError) setPending(p);
      else setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function load(p: Pending) {
    setError(null);
    try {
      if (isEncrypted(p.text)) {
        setPassword('');
        setPending(p);
      } else {
        await finish(p);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onOpenFile() {
    setError(null);
    try {
      if (fsSupported) {
        const handle = await pickOpenHandle();
        await load({ text: await readHandle(handle), handle, fileName: handle.name, dirty: false });
      } else {
        const file = await pickFileFallback();
        if (file) await load({ text: await file.text(), handle: null, fileName: file.name, dirty: false });
      }
    } catch (e) {
      if (!isAbort(e)) setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onOpenRecent() {
    if (!recent) return;
    setError(null);
    try {
      if (!(await ensurePermission(recent, 'readwrite'))) {
        setError('파일 접근 권한이 거부되었습니다.');
        return;
      }
      await load({ text: await readHandle(recent), handle: recent, fileName: recent.name, dirty: false });
    } catch (e) {
      setError(
        '최근 파일을 열 수 없습니다. 파일이 옮겨졌거나 USB가 빠져 있을 수 있습니다. "파일 열기"로 다시 선택해 주세요.',
      );
      console.error(e);
    }
  }

  async function onRestoreDraft() {
    if (!draft) return;
    const handle = recent && recent.name === draft.fileName ? recent : null;
    if (handle) await ensurePermission(handle, 'readwrite').catch(() => false);
    await load({ text: draft.text, handle, fileName: draft.fileName, dirty: true });
  }

  async function onCreate() {
    setError(null);
    if (newPw !== newPw2) {
      setError('암호 확인이 일치하지 않습니다.');
      return;
    }
    setBusy(true);
    try {
      const secret = newPw ? await deriveSecret(newPw) : null;
      const ws = createWorkspace(title.trim() || '성취기준 기록');
      open({ ws, secret, handle: null, fileName: ws.title + FILE_EXT, dirty: true });
      if (fsSupported) await saveAs();
    } finally {
      setBusy(false);
    }
  }

  if (pending) {
    return (
      <div className="start">
        <div className="card narrow">
          <h2>암호 입력</h2>
          <p className="muted">{pending.fileName}은(는) 암호가 걸린 파일입니다.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void finish(pending, password);
            }}
          >
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="암호"
            />
            {error && <p className="error">{error}</p>}
            <div className="row">
              <button className="btn primary" disabled={busy}>
                {busy ? '여는 중…' : '열기'}
              </button>
              <button type="button" className="btn" onClick={() => setPending(null)}>
                취소
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="start">
      <header className="start-head">
        <h1>성취기준 수업·평가 도우미</h1>
        <p>2022 개정 초등 성취기준으로 수업을 계획하고, 평가를 만들고, 학생 성취를 기록합니다.</p>
      </header>

      {error && <p className="error">{error}</p>}

      {draft && (
        <div className="card warn">
          <h3>저장하지 않은 작업이 있습니다</h3>
          <p>
            {draft.fileName} · {new Date(draft.updatedAt).toLocaleString('ko-KR')}
          </p>
          <button className="btn primary" onClick={() => void onRestoreDraft()}>
            이어서 하기
          </button>
        </div>
      )}

      <div className="start-grid">
        <div className="card">
          <h2>작업 파일 열기</h2>
          <p className="muted">USB·D 드라이브·동기화 폴더에 둔 {FILE_EXT} 파일을 엽니다.</p>
          {recent && (
            <button className="btn primary block" onClick={() => void onOpenRecent()}>
              최근 파일 다시 열기: {recent.name}
            </button>
          )}
          <button className={`btn block ${recent ? '' : 'primary'}`} onClick={() => void onOpenFile()}>
            파일 열기…
          </button>
        </div>

        <div className="card">
          <h2>새로 만들기</h2>
          <label className="field">
            <span>파일 이름</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>암호 (선택)</span>
            <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="비워 두면 암호 없음" />
          </label>
          {newPw && (
            <label className="field">
              <span>암호 확인</span>
              <input type="password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
            </label>
          )}
          <p className="hint">암호를 잊으면 파일을 열 수 없습니다. USB에 저장한다면 암호를 권장합니다.</p>
          <button className="btn primary block" disabled={busy} onClick={() => void onCreate()}>
            {fsSupported ? '저장 위치 고르고 시작' : '시작하기'}
          </button>
        </div>
      </div>

      <div className="card info">
        <h3>데이터는 선생님 파일에만 저장됩니다</h3>
        <ul>
          <li>학생 정보는 서버로 전송되지 않습니다. 원본은 선생님이 고른 파일입니다.</li>
          <li>
            학교 PC에 <b>복원 프로그램</b>이 있으면 재부팅할 때 브라우저 데이터가 지워집니다. 파일은 USB·복원 제외
            드라이브(보통 D:)·구글 드라이브 같은 동기화 폴더에 두세요.
          </li>
          {fsSupported ? (
            <li>이 브라우저는 고른 파일에 자동으로 저장합니다.</li>
          ) : (
            <li>
              이 브라우저는 파일 자동 저장을 지원하지 않습니다. 작업 후 <b>지금 저장</b>으로 파일을 내려받아 주세요.
              (크롬·엣지·웨일 권장)
            </li>
          )}
          <li>크롬·엣지 주소창의 "앱 설치" 버튼으로 바탕화면 앱처럼 쓸 수 있습니다.</li>
        </ul>
        <Link to="/standards">파일 없이 성취기준만 둘러보기 →</Link>
      </div>
    </div>
  );
}
