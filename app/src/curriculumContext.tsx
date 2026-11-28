import { createContext, useContext } from 'react';
import type { Curriculum } from './data/curriculum';

export const CurriculumContext = createContext<Curriculum | null>(null);

export function useCurriculum(): Curriculum {
  const c = useContext(CurriculumContext);
  if (!c) throw new Error('교육과정 데이터를 불러오지 못했습니다.');
  return c;
}
