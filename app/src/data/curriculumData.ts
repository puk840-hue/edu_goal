// data/ 폴더의 JSON을 그대로 가져온다(복사·변환 없음).
import standards from '../../../data/standards.json';
import areaLevels from '../../../data/area_levels.json';
import assessmentTools from '../../../data/assessment_tools.json';
import subjects from '../../../data/subjects.json';
import gradeHours from '../../../data/grade_hours.json';
import type { CurriculumRaw } from './curriculum';

export const raw = {
  standards,
  areaLevels,
  assessmentTools,
  subjects,
  gradeHours,
} as unknown as CurriculumRaw;
