import { create } from 'zustand';
import type { Workspace } from './model/types';
import { nowIso } from './model/workspace';
import { deriveSecret, serialize, type Secret, FILE_EXT } from './storage/fileFormat';
import { DRAFT_KEY, HANDLE_KEY, kvDel, kvSet, type Draft } from './storage/idb';
import {
  downloadText,
  ensurePermission,
  isAbort,
  pickSaveHandle,
  supportsFileHandles,
  writeHandle,
} from './storage/fileAccess';

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

interface AppState {
  ws: Workspace | null;
  secret: Secret | null;
  handle: FileSystemFileHandle | null;
  fileName: string;
  saveState: SaveState;
  saveError: string | null;
  lastSavedAt: string | null;
  currentClassId: string | null;

  open: (o: {
    ws: Workspace;
    secret: Secret | null;
    handle: FileSystemFileHandle | null;
    fileName: string;
    dirty?: boolean;
  }) => void;
  update: (fn: (draft: Workspace) => void) => void;
  saveNow: () => Promise<void>;
  saveAs: () => Promise<void>;
  setPassword: (password: string | null) => Promise<void>;
  setCurrentClass: (id: string | null) => void;
  close: () => Promise<void>;
}

const CLASS_KEY = 'edugoal.currentClass';
let draftTimer: ReturnType<typeof setTimeout> | undefined;
let fileTimer: ReturnType<typeof setTimeout> | undefined;
let writing: Promise<void> = Promise.resolve();

export const useApp = create<AppState>((set, get) => {
  async function writeDraft(dirty: boolean) {
    const { ws, secret, fileName } = get();
    if (!ws) return;
    const draft: Draft = { text: await serialize(ws, secret), fileName, dirty, updatedAt: nowIso() };
    await kvSet(DRAFT_KEY, draft);
  }

  async function writeFile(): Promise<void> {
    const { ws, secret, handle } = get();
    if (!ws || !handle) return;
    const snapshot = ws;
    set({ saveState: 'saving' });
    try {
      if (!(await ensurePermission(handle, 'readwrite'))) {
        throw new Error('파일에 저장할 권한이 없습니다. "지금 저장"을 눌러 권한을 허용해 주세요.');
      }
      await writeHandle(handle, await serialize(snapshot, secret));
      // 저장하는 동안 또 바뀌었으면 dirty 유지
      const changed = get().ws !== snapshot;
      set({ saveState: changed ? 'dirty' : 'saved', saveError: null, lastSavedAt: nowIso() });
      if (!changed) await writeDraft(false);
    } catch (e) {
      set({ saveState: 'error', saveError: e instanceof Error ? e.message : String(e) });
    }
  }

  function queueFileWrite(delay: number) {
    clearTimeout(fileTimer);
    fileTimer = setTimeout(() => {
      writing = writing.then(writeFile);
    }, delay);
  }

  function schedulePersist() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => void writeDraft(true), 300);
    if (get().handle) queueFileWrite(800);
  }

  return {
    ws: null,
    secret: null,
    handle: null,
    fileName: '',
    saveState: 'saved',
    saveError: null,
    lastSavedAt: null,
    currentClassId: localStorage.getItem(CLASS_KEY),

    open: ({ ws, secret, handle, fileName, dirty }) => {
      const currentClassId = ws.classes.some((c) => c.id === get().currentClassId)
        ? get().currentClassId
        : (ws.classes[0]?.id ?? null);
      set({
        ws,
        secret,
        handle,
        fileName,
        currentClassId,
        saveState: dirty ? 'dirty' : 'saved',
        saveError: null,
        lastSavedAt: dirty ? null : nowIso(),
      });
      void writeDraft(Boolean(dirty));
      if (handle) void kvSet(HANDLE_KEY, handle).catch(() => undefined);
    },

    update: (fn) => {
      const ws = get().ws;
      if (!ws) return;
      const next = structuredClone(ws);
      fn(next);
      next.updatedAt = nowIso();
      set({ ws: next, saveState: 'dirty' });
      schedulePersist();
    },

    saveNow: async () => {
      const { ws, handle, fileName, secret } = get();
      if (!ws) return;
      if (handle) {
        clearTimeout(fileTimer);
        writing = writing.then(writeFile);
        await writing;
        return;
      }
      if (supportsFileHandles()) {
        await get().saveAs();
        return;
      }
      downloadText(fileName || ws.title + FILE_EXT, await serialize(ws, secret));
      set({ saveState: 'saved', lastSavedAt: nowIso(), saveError: null });
      await writeDraft(false);
    },

    saveAs: async () => {
      const { ws, fileName, secret } = get();
      if (!ws) return;
      if (!supportsFileHandles()) {
        const name = fileName || ws.title + FILE_EXT;
        downloadText(name, await serialize(ws, secret));
        set({ saveState: 'saved', lastSavedAt: nowIso() });
        await writeDraft(false);
        return;
      }
      try {
        const handle = await pickSaveHandle(fileName || ws.title);
        set({ handle, fileName: handle.name });
        await kvSet(HANDLE_KEY, handle).catch(() => undefined);
        writing = writing.then(writeFile);
        await writing;
      } catch (e) {
        if (!isAbort(e)) set({ saveState: 'error', saveError: e instanceof Error ? e.message : String(e) });
      }
    },

    setPassword: async (password) => {
      const secret = password ? await deriveSecret(password) : null;
      set({ secret, saveState: 'dirty' });
      schedulePersist();
      if (!get().handle) await writeDraft(true);
    },

    setCurrentClass: (id) => {
      if (id) localStorage.setItem(CLASS_KEY, id);
      else localStorage.removeItem(CLASS_KEY);
      set({ currentClassId: id });
    },

    close: async () => {
      clearTimeout(draftTimer);
      clearTimeout(fileTimer);
      await writing;
      await kvDel(DRAFT_KEY);
      set({ ws: null, secret: null, handle: null, fileName: '', saveState: 'saved', saveError: null });
    },
  };
});

/** 현재 작업 파일(열린 뒤에만 쓰는 화면용) */
export function useWs(): Workspace {
  const ws = useApp((s) => s.ws);
  if (!ws) throw new Error('작업 파일이 열려 있지 않습니다.');
  return ws;
}
