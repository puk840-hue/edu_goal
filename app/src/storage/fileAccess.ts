// 파일 읽기·쓰기. 크롬·엣지·웨일은 File System Access API로 같은 파일에 계속 저장하고,
// 지원하지 않는 브라우저는 파일 선택 / 내려받기로 대신한다.
import { FILE_EXT } from './fileFormat';

interface FsPermissionHandle extends FileSystemFileHandle {
  queryPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

type PickerWindow = Window & {
  showOpenFilePicker?: (o: unknown) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (o: unknown) => Promise<FileSystemFileHandle>;
};

const pickerTypes = [{ description: '성취기준 도우미 작업 파일', accept: { 'application/json': [FILE_EXT] } }];

export function supportsFileHandles(): boolean {
  const w = window as PickerWindow;
  return typeof w.showOpenFilePicker === 'function' && typeof w.showSaveFilePicker === 'function';
}

export function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

export async function pickOpenHandle(): Promise<FileSystemFileHandle> {
  const [h] = await (window as PickerWindow).showOpenFilePicker!({ types: pickerTypes, multiple: false });
  return h;
}

export async function pickSaveHandle(suggestedName: string): Promise<FileSystemFileHandle> {
  return (window as PickerWindow).showSaveFilePicker!({
    suggestedName: suggestedName.endsWith(FILE_EXT) ? suggestedName : suggestedName + FILE_EXT,
    types: pickerTypes,
  });
}

export async function ensurePermission(handle: FileSystemFileHandle, mode: 'read' | 'readwrite'): Promise<boolean> {
  const h = handle as FsPermissionHandle;
  if (!h.queryPermission) return true;
  if ((await h.queryPermission({ mode })) === 'granted') return true;
  return (await h.requestPermission?.({ mode })) === 'granted';
}

export async function readHandle(handle: FileSystemFileHandle): Promise<string> {
  return (await handle.getFile()).text();
}

export async function writeHandle(handle: FileSystemFileHandle, text: string): Promise<void> {
  const w = await handle.createWritable();
  await w.write(text);
  await w.close();
}

/** 지원하지 않는 브라우저용: 파일 선택 창 */
export function pickFileFallback(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `${FILE_EXT},application/json`;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

/** 지원하지 않는 브라우저용: 내려받기 */
export function downloadText(fileName: string, text: string, type = 'application/json'): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
