import type { NationalLevel, Standard } from '../data/curriculum';
import type { ScaleLevel } from './types';

/** 기본값: 4단계(매우 잘함=A 상, 잘함=A 하, 보통=B, 노력 요함=C) */
export const DEFAULT_SCALE: ScaleLevel[] = [
  { id: 'L1', label: '매우 잘함', national: 'A', tier: '상', remediation: false },
  { id: 'L2', label: '잘함', national: 'A', tier: '하', remediation: false },
  { id: 'L3', label: '보통', national: 'B', remediation: false },
  { id: 'L4', label: '노력 요함', national: 'C', remediation: true },
];

export const SCALE_PRESETS: { name: string; scale: ScaleLevel[] }[] = [
  { name: '4단계 (기본)', scale: DEFAULT_SCALE },
  {
    name: '3단계 (잘함·보통·노력 요함)',
    scale: [
      { id: 'L1', label: '잘함', national: 'A', remediation: false },
      { id: 'L2', label: '보통', national: 'B', remediation: false },
      { id: 'L3', label: '노력 요함', national: 'C', remediation: true },
    ],
  },
  {
    name: '2단계 (도달·미도달)',
    scale: [
      { id: 'L1', label: '도달', national: 'B', remediation: false },
      { id: 'L2', label: '미도달', national: 'C', remediation: true },
    ],
  },
];

export function nationalTag(level: Pick<ScaleLevel, 'national' | 'tier'>): string {
  return level.tier ? `${level.national} ${level.tier}` : level.national;
}

/**
 * 같은 국가 수준을 여러 단계가 나눠 쓰면, 가장 위 단계는 문장을 "모두" 충족,
 * 아래 단계는 "일부" 충족으로 본다.
 */
export function isPartial(scale: ScaleLevel[], levelId: string): boolean {
  const idx = scale.findIndex((l) => l.id === levelId);
  if (idx < 0) return false;
  const national = scale[idx].national;
  return scale.slice(0, idx).some((l) => l.national === national);
}

const LOWER: Record<NationalLevel, NationalLevel | null> = { A: 'B', B: 'C', C: null };

/** 성취기준의 국가 수준 문장으로 단계별 평가 기준 초안을 만든다. */
export function draftCriteria(standard: Standard, scale: ScaleLevel[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const level of scale) {
    const text = standard.levels[level.national] ?? '';
    if (isPartial(scale, level.id)) {
      const lower = LOWER[level.national];
      out[level.id] = lower
        ? `${lower} 수준을 넘어 ${level.national} 수준의 요소를 일부 보인다. (${level.national}: ${text})`
        : `${level.national} 수준의 요소를 일부 보인다. (${text})`;
    } else {
      out[level.id] = text;
    }
  }
  return out;
}

export function validateScale(scale: ScaleLevel[]): string | null {
  if (scale.length < 2) return '단계는 2개 이상이어야 합니다.';
  if (scale.length > 6) return '단계는 6개까지 만들 수 있습니다.';
  if (scale.some((l) => !l.label.trim())) return '단계 이름을 모두 입력하세요.';
  const labels = new Set(scale.map((l) => l.label.trim()));
  if (labels.size !== scale.length) return '단계 이름이 겹칩니다.';
  const order: NationalLevel[] = ['A', 'B', 'C'];
  for (let i = 1; i < scale.length; i++) {
    if (order.indexOf(scale[i].national) < order.indexOf(scale[i - 1].national)) {
      return '단계는 높은 수준(A)에서 낮은 수준(C) 순서로 놓아야 합니다.';
    }
  }
  return null;
}
