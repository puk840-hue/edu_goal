// 작업 파일(.edugoal) 형식과 암호화.
// 암호: PBKDF2-SHA256(반복 600,000회)으로 키를 만들고 AES-GCM으로 암호화한다.
import { normalizeWorkspace } from '../model/workspace';
import type { Workspace } from '../model/types';

export const FILE_EXT = '.edugoal';
export const DEFAULT_ITERATIONS = 600_000;

interface PlainFile {
  format: 'edugoal-file';
  version: 1;
  encrypted: false;
  workspace: Workspace;
}

interface EncryptedFile {
  format: 'edugoal-file';
  version: 1;
  encrypted: true;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  data: string;
}

type EduFile = PlainFile | EncryptedFile;

/** 열려 있는 파일의 암호 키(메모리에만 보관) */
export interface Secret {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
}

export class WrongPasswordError extends Error {
  constructor() {
    super('암호가 맞지 않습니다.');
  }
}

export class PasswordRequiredError extends Error {
  constructor() {
    super('암호가 걸린 파일입니다.');
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function deriveSecret(
  password: string,
  salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(16)),
  iterations = DEFAULT_ITERATIONS,
): Promise<Secret> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt, iterations };
}

export async function serialize(ws: Workspace, secret: Secret | null): Promise<string> {
  if (!secret) {
    const file: PlainFile = { format: 'edugoal-file', version: 1, encrypted: false, workspace: ws };
    return JSON.stringify(file);
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, secret.key, enc.encode(JSON.stringify(ws)));
  const file: EncryptedFile = {
    format: 'edugoal-file',
    version: 1,
    encrypted: true,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: secret.iterations, salt: toB64(secret.salt) },
    cipher: { name: 'AES-GCM', iv: toB64(iv) },
    data: toB64(new Uint8Array(data)),
  };
  return JSON.stringify(file);
}

function parseFile(text: string): EduFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('파일을 읽을 수 없습니다. 이 앱의 작업 파일인지 확인해 주세요.');
  }
  const f = parsed as EduFile;
  if (!f || f.format !== 'edugoal-file') throw new Error('이 앱의 작업 파일이 아닙니다.');
  if (f.version !== 1) throw new Error('지원하지 않는 파일 버전입니다. 앱을 최신 버전으로 새로고침해 주세요.');
  return f;
}

export function isEncrypted(text: string): boolean {
  return parseFile(text).encrypted;
}

export async function deserialize(
  text: string,
  password?: string,
): Promise<{ workspace: Workspace; secret: Secret | null }> {
  const f = parseFile(text);
  if (!f.encrypted) return { workspace: normalizeWorkspace(f.workspace), secret: null };
  if (password == null) throw new PasswordRequiredError();
  const secret = await deriveSecret(password, fromB64(f.kdf.salt), f.kdf.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(f.cipher.iv) }, secret.key, fromB64(f.data));
  } catch {
    throw new WrongPasswordError();
  }
  return { workspace: normalizeWorkspace(JSON.parse(dec.decode(plain))), secret };
}
