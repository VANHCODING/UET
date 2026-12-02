import { CAREERS, COURSES, COURSE_MAP, TARGET_CREDITS } from './courses.js';

const defaultSchedule = [
  'AI2010 COM1050 MAT1050 MAT1053',
  'AI2013 CS1058 MAT1051 PHY1095 POL1001',
  'AI2014 DSE2049 MAT1052 PHY1096 PHI1006 THL1057',
  'AI2011 AI2012 AI3053 CS3136 IS2099 PEC1008',
  'AI3054 AI3055 AI3056 AI3066 PHI1002',
  'AI3057 AI3063 AI4006 CS3142 HIS1001',
  'SS1100',
  'AI4008',
].map(ids => ids.split(' '));

const previousSchedule = [
  'MAT1050,MAT1053,COM1050,AI2010,THL1057',
  'MAT1051,PHY1095,AI2013,PHI1006,VNU1001',
  'PHY1096,MAT1052,AI2012,CS1058,IS2099,PEC1008,PHI1002',
  'AI2014,DSE2049,AI2011,CS3136,HIS1001,POL1001,MAT1057',
  'AI3053,AI3054,AI3055,AI3056,MAT2054',
  'AI3066,AI3057,AI3063,CS3142,AI3064',
  'AI3059,AI3062,AI3067,CS3147,SS1100',
  'AI4006,AI4007',
];

const previousSample = [
  'AI2010,COM1050,MAT1050,MAT1053,VNU1001,GDQPAN,GDTC',
  'AI2013,CS1058,MAT1051,PHY1095,POL1001',
  'AI2014,DSE2049,MAT1052,PHY1096,PHI1006,SS1100,THL1057',
  'AI2011,AI2012,AI3053,CS3136,IS2099,PEC1008,MAT1057',
  'AI3054,AI3055,AI3056,AI3066,PHI1002,MAT2054',
  'AI3057,AI3063,CS3142,HIS1001,AI3064',
  'AI3059,AI3062,AI3067,CS3147',
  'AI4006,AI4007',
];

const previousCreditTargetSample = [
  'AI2010,COM1050,MAT1050,MAT1053,VNU1001,GDQPAN,GDTC',
  'AI2013,CS1058,MAT1051,PHY1095,POL1001',
  'AI2014,DSE2049,MAT1052,PHY1096,PHI1006,SS1100,THL1057',
  'AI2011,AI2012,AI3053,CS3136,IS2099,PEC1008,MAT1057,ECE2057',
  'AI3054,AI3055,AI3056,AI3066,PHI1002',
  'AI3057,AI3063,AI4006,CS3142,HIS1001,AI3064,AI3059',
  'AI3062,AI3067,CS3147',
  'AI4007',
];

const previousRequiredSample = [
  'AI2010,COM1050,MAT1050,MAT1053,GDQPAN,GDTC,VNU1001',
  'AI2013,CS1058,MAT1051,PHY1095,POL1001',
  'AI2014,DSE2049,MAT1052,PHY1096,PHI1006,SS1100,THL1057',
  'AI2011,AI2012,AI3053,CS3136,IS2099,PEC1008',
  'AI3054,AI3055,AI3056,AI3066,PHI1002',
  'AI3057,AI3063,AI4006,CS3142,HIS1001',
  '',
  '',
];

export function createDefaultState() {
  return {
    version: 1, englishExempt: true, firstYearUnlocked: false, career: 'nlp',
    semesters: defaultSchedule.map(ids => [...ids]),
  };
}

export function sanitizeState(value) {
  if (!value || value.version !== 1 || !Array.isArray(value.semesters) || value.semesters.length !== 8) return createDefaultState();
  const seen = new Set();
  const englishExempt = typeof value.englishExempt === 'boolean' ? value.englishExempt : true;
  let semesters = value.semesters.map(semester => Array.isArray(semester) ? semester.filter(id => {
    if (typeof id !== 'string' || !Object.hasOwn(COURSE_MAP, id) || seen.has(id) || (englishExempt && COURSE_MAP[id].english)) return false;
    if ((id === 'AI4007' && seen.has('AI4008')) || (id === 'AI4008' && seen.has('AI4007'))) return false;
    seen.add(id);
    return true;
  }) : []);
  if ([previousSchedule, previousSample, previousCreditTargetSample, previousRequiredSample].some(schedule => semesters.every((semester, index) => {
    const expected = schedule[index];
    return semester.join(',') === expected || (index === 1 && !englishExempt && semester.join(',') === expected + ',FLF1107');
  }))) semesters = setEnglishExempt(createDefaultState(), englishExempt).semesters;
  return { version: 1, semesters, englishExempt, firstYearUnlocked: value.firstYearUnlocked === true, career: typeof value.career === 'string' && Object.hasOwn(CAREERS, value.career) ? value.career : 'nlp' };
}

export function semesterOf(state, courseId) { return state.semesters.findIndex(semester => semester.includes(courseId)); }
export function isLocked(state, semesterIndex) { return semesterIndex >= 0 && semesterIndex < 2 && !state.firstYearUnlocked; }

export function moveCourse(state, courseId, targetIndex) {
  const course = Object.hasOwn(COURSE_MAP, courseId) ? COURSE_MAP[courseId] : null;
  if (!course || !Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex > 7) return { ok: false, message: 'Học phần hoặc học kỳ không hợp lệ.' };
  const sourceIndex = semesterOf(state, courseId);
  if (state.englishExempt && course.english) return { ok: false, message: 'Tiếng Anh đang được miễn. Tắt chế độ miễn để xếp học phần.' };
  if (sourceIndex === targetIndex) return { ok: false, message: 'Học phần đã có trong học kỳ này.' };
  if (isLocked(state, targetIndex) || isLocked(state, sourceIndex)) return { ok: false, message: 'Năm 1 đang khóa. Bật mở khóa để thay đổi.' };
  const alternate = courseId === 'AI4007' ? 'AI4008' : courseId === 'AI4008' ? 'AI4007' : null;
  if (alternate && semesterOf(state, alternate) >= 0) return { ok: false, message: 'Chọn một phương án: khóa luận hoặc dự án thay thế. Gỡ phương án đang xếp trước.' };
  const semesters = state.semesters.map(semester => semester.filter(id => id !== courseId));
  semesters[targetIndex].push(courseId);
  return { ok: true, state: { ...state, semesters } };
}

export function removeCourse(state, courseId) {
  const sourceIndex = semesterOf(state, courseId);
  if (sourceIndex < 0) return { ok: false, message: 'Học phần chưa được xếp.' };
  if (isLocked(state, sourceIndex)) return { ok: false, message: 'Mở khóa năm 1 trước khi gỡ học phần.' };
  return { ok: true, state: { ...state, semesters: state.semesters.map(semester => semester.filter(id => id !== courseId)) } };
}

export function setEnglishExempt(state, enabled) {
  const semesters = state.semesters.map(semester => enabled ? semester.filter(id => !COURSE_MAP[id].english) : [...semester]);
  if (!enabled && state.englishExempt && semesterOf(state, 'FLF1107') < 0) semesters[1].push('FLF1107');
  return { ...state, englishExempt: enabled, semesters };
}

export function prerequisiteIssues(state, courseId, semesterIndex) {
  return COURSE_MAP[courseId].prerequisites.filter(id => { const prerequisiteSemester = semesterOf(state, id); return prerequisiteSemester < 0 || prerequisiteSemester >= semesterIndex; });
}

export function getStats(state) {
  const scheduled = state.semesters.flat().map(id => COURSE_MAP[id]);
  const exempt = state.englishExempt ? COURSES.filter(course => course.english) : [];
  const degreeCredits = [...scheduled, ...exempt].filter(course => course.countsTowardDegree).reduce((total, course) => total + course.credits, 0);
  const missingRequired = COURSES.filter(course => course.required && !course.pathway && semesterOf(state, course.id) < 0 && !(state.englishExempt && course.english));
  const issues = state.semesters.flatMap((semester, semesterIndex) => semester.flatMap(id => prerequisiteIssues(state, id, semesterIndex).length ? [{ id, semesterIndex }] : []));
  const conditions = COURSES.filter(course => !course.countsTowardDegree);
  return { degreeCredits, scheduled: scheduled.length, exemptCredits: exempt.reduce((total, course) => total + course.credits, 0), missingRequired, issues, remaining: Math.max(0, TARGET_CREDITS - degreeCredits), conditionsScheduled: conditions.every(course => semesterOf(state, course.id) >= 0) };
}

export function semesterCreditBreakdown(state, semesterIndex) {
  const credits = { required: 0, elective: 0, condition: 0, graduation: 0 };
  for (const id of state.semesters[semesterIndex]) {
    const course = COURSE_MAP[id];
    credits[!course.countsTowardDegree ? 'condition' : course.pathway ? 'graduation' : course.electiveBlock ? 'elective' : 'required'] += course.credits;
  }
  const degree = credits.required + credits.elective + credits.graduation;
  return { ...credits, degree, total: degree + credits.condition };
}

export function careerAnalysis(state, careerId) {
  const career = CAREERS[careerId];
  const electives = career.courses.filter(id => COURSE_MAP[id].electiveBlock);
  const matched = electives.filter(id => semesterOf(state, id) >= 3);
  return { electives, total: electives.length, matched, percentage: Math.round(matched.length / electives.length * 100), missing: electives.filter(id => !matched.includes(id)) };
}

export function exportPlan(state) {
  const stats = getStats(state);
  return {
    title: 'Lộ trình học tập AI UET — K71', exportedAt: new Date().toISOString(),
    notice: 'Lịch mẫu đối chiếu ảnh Tư vấn học vụ UET, không phải thời khóa biểu từng lớp K71. Lựa chọn môn và cảnh báo học trước chỉ để tham khảo. Tín chỉ đã xếp không phải tín chỉ đã đạt.',
    targetCredits: TARGET_CREDITS, plannedDegreeCredits: stats.degreeCredits, englishExemptionAssumption: state.englishExempt, career: CAREERS[state.career].label,
    semesters: state.semesters.map((semester, index) => ({ semester: index + 1, loadCredits: semesterCreditBreakdown(state, index).total, creditBreakdown: semesterCreditBreakdown(state, index), courses: semester.map(id => ({ code: COURSE_MAP[id].code, name: COURSE_MAP[id].name, credits: COURSE_MAP[id].credits, countsTowardDegree: COURSE_MAP[id].countsTowardDegree, suggestedPrerequisites: COURSE_MAP[id].prerequisites.map(prerequisite => COURSE_MAP[prerequisite].code) })) })),
    state,
  };
}
