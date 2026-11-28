// 아주 작은 IndexedDB key-value 저장소.
// 작업 중 임시 보관본(draft)과 최근 파일 핸들을 담는다. 원본은 항상 파일.

const DB_NAME = 'edugoal';
const STORE = 'kv';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
  });
}

export const kvGet = <T>(key: string) => tx<T | undefined>('readonly', (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => tx('readwrite', (s) => s.put(value, key));
export const kvDel = (key: string) => tx('readwrite', (s) => s.delete(key));

export interface Draft {
  /** serialize() 결과(암호가 있으면 암호화된 상태) */
  text: string;
  fileName: string;
  /** 파일에 저장되지 않은 변경이 있는지 */
  dirty: boolean;
  updatedAt: string;
}

export const DRAFT_KEY = 'draft';
export const HANDLE_KEY = 'recentHandle';

/** 브라우저가 저장소를 함부로 지우지 않도록 요청 */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
