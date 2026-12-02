import { CAREERS, COURSES, COURSE_MAP, CURRICULUM_BY_SEMESTER, ELECTIVE_BLOCKS, GROUPS, STORAGE_KEY, TARGET_CREDITS } from './courses.js';
import { careerAnalysis, createDefaultState, exportPlan, getStats, isLocked, moveCourse, prerequisiteIssues, removeCourse, sanitizeState, semesterCreditBreakdown, semesterOf, setEnglishExempt } from './planner.js';

const paths = {
  route: '<path d="M4 5h7v6H4zM13 13h7v6h-7zM7.5 11v6H13M11 8h6v5"/>',
  book: '<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  sparkle: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4"/>',
  chart: '<path d="M4 3v17h17M8 15l4-5 4 3 5-7"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3v.1"/>',
  grip: '<path d="M9 5v.1M15 5v.1M9 12v.1M15 12v.1M9 19v.1M15 19v.1" stroke-width="3"/>',
  flag: '<path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  warning: '<path d="m12 3 10 18H2L12 3Zm0 6v5m0 3v.1"/>',
  message: '<path d="M21 4H3v14h5l4 4v-4h9V4Z"/><path d="M7 9h10M7 13h6"/>',
  scan: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="4"/>',
  flask: '<path d="M9 3h6m-5 0v6L4 19c-1 2 1 2 2 2h12c1 0 3 0 2-2L14 9V3M7 15h10"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  bot: '<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M12 3v4M8 12v2m8-2v2m-8 4h8M1 12v5m22-5v5"/>',
  file: '<path d="M14 2H4v20h16V8l-6-6Zm0 0v6h6M8 13h8m-8 4h8"/>',
  print: '<path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v8H6z"/>',
};
const icon = (name, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
let storageAvailable = true;
let state;
try { state = sanitizeState(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { state = createDefaultState(); storageAvailable = false; }
let currentView = 'curriculum';
let query = '';
let groupFilter = 'all';
let typeFilter = 'all';
let statusFilter = 'unassigned';
let targetSemester = 2;
let collapsedYears = new Set();
let selectedYear = null;
let draggedCourse = null;
let dragPointer = null;
let dragScrollFrame = null;
let highlightedSemester = null;
let toastTimeout;
let modalReturnFocus;

function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('visible'), 4500);
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); storageAvailable = true; }
  catch { storageAvailable = false; notify('Không thể lưu trên trình duyệt. Hãy xuất JSON để giữ lộ trình.'); }
}
function updateState(nextState, message) { state = nextState; persist(); render(); if (message) notify(message); }
function recommended(course) { return CAREERS[state.career].courses.includes(course.id); }
function normalize(value) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }
const courseTypes = { required: 'Bắt buộc', elective: 'Tự chọn', condition: 'Điều kiện', graduation: 'Phương án tốt nghiệp' };
function courseType(course) { return !course.countsTowardDegree ? 'condition' : course.pathway ? 'graduation' : course.electiveBlock ? 'elective' : 'required'; }
function filteredCourses() {
  return COURSES.filter(course => {
    const assigned = semesterOf(state, course.id) >= 0 || (state.englishExempt && course.english);
    return (groupFilter === 'all' || course.group === groupFilter)
      && (typeFilter === 'all' || typeFilter === courseType(course) || typeFilter === course.electiveBlock)
      && (statusFilter !== 'unassigned' || !assigned)
      && (statusFilter !== 'assigned' || assigned)
      && (statusFilter !== 'recommended' || (course.electiveBlock && recommended(course)))
      && normalize(`${course.name} ${course.code}`).includes(normalize(query));
  }).sort((first, second) => Number(recommended(second)) - Number(recommended(first)));
}
function courseCard(course, semesterIndex = null) {
  const inCatalog = semesterIndex === null;
  const assignedIndex = semesterOf(state, course.id);
  const exempt = course.english && state.englishExempt;
  const locked = !inCatalog && isLocked(state, semesterIndex);
  const issues = !inCatalog ? prerequisiteIssues(state, course.id, semesterIndex) : [];
  const highlighted = recommended(course);
  const draggable = !exempt && !isLocked(state, assignedIndex);
  return `<article class="course-card group-${course.group} ${inCatalog ? 'catalog-course' : 'planned-course'} ${highlighted ? 'recommended' : ''} ${issues.length ? 'has-issue' : ''} ${exempt ? 'exempt' : ''}" data-course="${course.id}" draggable="${draggable}">
    <div class="course-head">${!inCatalog ? `<span class="course-handle">${icon(locked ? 'lock' : 'grip')}</span>` : ''}<button class="course-name" data-action="detail" data-id="${course.id}">${escapeHtml(course.name)}</button><span class="credits">${course.credits}<span> TC</span></span>
      ${inCatalog ? exempt ? `<span class="catalog-status" title="Miễn theo giả định có chứng chỉ">${icon('shield')}</span>` : assignedIndex >= 0 ? `<button class="catalog-status" data-action="locate" data-id="${course.id}" aria-label="Đến kỳ ${assignedIndex + 1}">K${assignedIndex + 1}</button>` : `<button class="add-course" data-action="add" data-id="${course.id}" aria-label="Thêm ${escapeHtml(course.name)} vào kỳ ${targetSemester + 1}" title="Thêm vào kỳ ${targetSemester + 1}">${icon('plus')}</button>` : locked ? '' : `<button class="remove-course" data-action="remove" data-id="${course.id}" aria-label="Gỡ ${escapeHtml(course.name)}" title="Gỡ học phần">${icon('close')}</button>`}
    </div><div class="course-meta"><span>${course.code}</span><span class="course-type">${courseTypes[courseType(course)]}</span>${highlighted ? `<span class="recommended-mark" title="Phù hợp hướng ${CAREERS[state.career].label}">${icon('sparkle')}</span>` : ''}${!inCatalog && !locked ? `<button class="move-course" data-action="move" data-id="${course.id}" aria-label="Chuyển ${escapeHtml(course.name)} sang kỳ khác">Chuyển ${icon('arrow')}</button>` : ''}</div>
    ${issues.length ? `<button class="course-warning" data-action="detail" data-id="${course.id}">${icon('warning')} Xếp sau: ${issues.map(id => COURSE_MAP[id].name).join(', ')}</button>` : ''}</article>`;
}
function renderCatalog() {
  const courses = filteredCourses();
  return `<aside class="catalog" aria-label="Kho học phần"><div class="catalog-title"><span class="section-icon">${icon('book')}</span><h2>Kho học phần</h2><span class="count-pill">${COURSES.length}</span></div>
    <label class="search-field">${icon('search')}<input id="course-search" type="search" placeholder="Tìm tên hoặc mã học phần…" aria-label="Tìm học phần" value="${escapeHtml(query)}" autocomplete="off"/><kbd>/</kbd></label>
    <label class="select-field"><select id="group-filter" aria-label="Lọc nhóm kiến thức"><option value="all">Tất cả nhóm kiến thức</option>${Object.entries(GROUPS).map(([key, group]) => `<option value="${key}" ${groupFilter === key ? 'selected' : ''}>${group.label}</option>`).join('')}</select>${icon('chevron')}</label>
    <label class="select-field"><select id="type-filter" aria-label="Lọc loại học phần"><option value="all">Tất cả loại học phần</option>${Object.entries(courseTypes).map(([key, label]) => `<option value="${key}" ${typeFilter === key ? 'selected' : ''}>${label}</option>`).join('')}<optgroup label="Nhóm tự chọn theo CTĐT">${Object.entries(ELECTIVE_BLOCKS).map(([key, label]) => `<option value="${key}" ${typeFilter === key ? 'selected' : ''}>${label}</option>`).join('')}</optgroup></select>${icon('chevron')}</label>
    <div class="catalog-tabs" role="group" aria-label="Trạng thái học phần">${[['unassigned', 'Chưa xếp'], ['all', 'Tất cả'], ['recommended', 'Gợi ý']].map(([key, label]) => `<button class="${statusFilter === key ? 'active' : ''}" data-action="filter" data-value="${key}" aria-pressed="${statusFilter === key}">${key === 'recommended' ? icon('sparkle') : ''}${label}</button>`).join('')}</div>
    <div class="catalog-destination"><span>Thêm vào</span><select id="target-semester" aria-label="Học kỳ nhận học phần">${state.semesters.map((semester, index) => `<option value="${index}" ${targetSemester === index ? 'selected' : ''} ${isLocked(state, index) ? 'disabled' : ''}>Học kỳ ${index + 1}</option>`).join('')}</select></div>
    <div class="catalog-list" id="catalog-list" tabindex="0" aria-label="Danh sách học phần"><div class="catalog-results">${courses.length} học phần <button data-action="filter" data-value="assigned">Xem đã xếp</button></div>${courses.length ? courses.map(course => courseCard(course)).join('') : `<div class="empty-catalog">${icon('search')}<h3>Chưa tìm thấy học phần</h3><p>Thử tên ngắn hơn hoặc bỏ bộ lọc.</p><button class="text-button" data-action="clear-filters">Xóa bộ lọc</button></div>`}</div>
    <div class="catalog-tip">${icon('grip')}<span>Môn trong kho chỉ tính tín chỉ khi bạn thêm vào kỳ.</span></div></aside>`;
}
function semesterOptions(semesterIndex, locked) {
  const choices = CURRICULUM_BY_SEMESTER[semesterIndex].map(id => COURSE_MAP[id]).filter(course => {
    if (semesterOf(state, course.id) >= 0) return false;
    return course.electiveBlock || (course.pathway && !state.semesters.flat().some(id => COURSE_MAP[id].pathway));
  });
  if (!choices.length) return '';
  const graduation = choices[0].pathway;
  return `<details class="semester-options"><summary>${graduation ? 'Chọn phương án tốt nghiệp' : `Môn tự chọn theo kỳ (${choices.length})`}</summary>
    <p>${graduation ? 'Chọn khóa luận hoặc phương án dự án thay thế, không học cả hai.' : 'Chỉ các môn bạn thêm vào kỳ mới được tính tín chỉ.'}</p>
    <ul>${choices.map(course => `<li><div><button class="course-name" data-action="detail" data-id="${course.id}">${escapeHtml(course.name)}</button><small>${course.code} · ${course.credits} TC${course.electiveBlock ? ` · ${ELECTIVE_BLOCKS[course.electiveBlock]}` : ''}</small></div>${locked ? '' : `<button class="add-course" data-action="place" data-id="${course.id}" data-value="${semesterIndex}" aria-label="Thêm ${escapeHtml(course.name)} vào kỳ ${semesterIndex + 1}">${icon('plus')}</button>`}</li>`).join('')}</ul></details>`;
}
function semesterPanel(semesterIndex) {
  const credits = semesterCreditBreakdown(state, semesterIndex);
  const locked = isLocked(state, semesterIndex);
  const courses = state.semesters[semesterIndex];
  const breakdown = [[credits.required, 'bắt buộc'], [credits.elective, 'tự chọn đã xếp'], [credits.graduation, 'tốt nghiệp']].filter(([count]) => count).map(([count, label]) => `${count} TC ${label}`).join(' · ');
  return `<section class="semester ${locked ? 'locked' : ''}" id="semester-${semesterIndex + 1}" data-semester="${semesterIndex}" aria-label="Học kỳ ${semesterIndex + 1}"><header class="semester-header"><div><h3>Học kỳ ${semesterIndex + 1}</h3><span>${courses.length} học phần đã xếp${locked ? ' · Đã ghim' : ''}</span></div><span class="semester-total ${credits.degree > 24 ? 'heavy' : ''}">${credits.degree}<span> TC tích lũy</span>${credits.condition ? `<small>+ ${credits.condition} TC điều kiện</small>` : ''}</span></header>${breakdown ? `<p class="credit-breakdown">${breakdown}</p>` : ''}<div class="semester-courses">${courses.map(id => courseCard(COURSE_MAP[id], semesterIndex)).join('')}</div>${semesterOptions(semesterIndex, locked)}
    ${locked ? `<div class="locked-note">${icon('lock')} Kế hoạch năm nhất đang khóa</div>` : `<button class="drop-add" data-action="target" data-value="${semesterIndex}">${icon('plus')} ${courses.length ? 'Thêm học phần' : 'Thêm hoặc kéo học phần vào đây'}</button>`}
    ${credits.degree > 24 ? `<p class="load-warning">${icon('info')} Trên 24 TC tích lũy — cân nhắc giảm tải.</p>` : ''}</section>`;
}
function yearBlock(yearIndex) {
  const collapsed = collapsedYears.has(yearIndex);
  const credits = state.semesters.slice(yearIndex * 2, yearIndex * 2 + 2).flat().reduce((total, id) => total + (COURSE_MAP[id].countsTowardDegree ? COURSE_MAP[id].credits : 0), 0);
  return `<section class="year-block" id="year-${yearIndex + 1}" tabindex="-1"><header class="year-header"><div class="year-label"><h2>Năm ${yearIndex + 1}</h2></div><span class="year-credits">${credits} tín chỉ</span><button class="collapse-year" data-action="collapse" data-value="${yearIndex}" aria-label="${collapsed ? 'Mở' : 'Thu gọn'} năm ${yearIndex + 1}" aria-expanded="${!collapsed}">${icon('chevron', collapsed ? 'rotated' : '')}</button></header>${collapsed ? '' : `<div class="semester-grid">${semesterPanel(yearIndex * 2)}${semesterPanel(yearIndex * 2 + 1)}</div>`}</section>`;
}
function plannerView() {
  return `<div class="workspace">${renderCatalog()}<div class="roadmap"><div class="roadmap-heading"><div><h2>Lộ trình 4 năm</h2></div><button class="text-button" data-action="collapse-all">${icon('layers')} ${collapsedYears.size === 4 ? 'Mở tất cả' : 'Thu gọn'}</button></div>
    <div class="roadmap-controls"><nav class="year-nav" aria-label="Đi đến năm học">${[1, 2, 3, 4].map(year => `<button data-action="jump-year" data-value="${year}" ${selectedYear === year ? 'aria-current="true"' : ''}>Năm ${year}</button>`).join('')}</nav><label class="small-toggle"><input type="checkbox" id="unlock-toggle" ${state.firstYearUnlocked ? 'checked' : ''}/><span class="switch"></span><span>Mở khóa năm 1</span></label></div>
    <div class="legend">${Object.entries(GROUPS).map(([key, group]) => `<span><i class="dot group-${key}"></i>${group.short}</span>`).join('')}<span class="legend-recommended">${icon('sparkle')} Đúng định hướng</span></div>${[0, 1, 2, 3].map(yearBlock).join('')}<div class="planning-note">${icon('info')}<p><strong>Lộ trình để tham khảo, không thay thế đăng ký học.</strong> Lịch mẫu chỉ xếp môn bắt buộc và điều kiện theo ảnh UET. Mở danh sách dưới từng kỳ để chọn môn tự chọn hoặc phương án tốt nghiệp.</p></div></div></div>`;
}
function curriculumLabel(course) {
  if (course.id === 'AI4008') return 'Bắt buộc trong khối thay thế khóa luận';
  if (course.id === 'AI4006' || course.id === 'AI4007') return 'IV. Thực tập và tốt nghiệp';
  if (course.id === 'SS1100') return 'III.1. Điều kiện, không tính tích lũy';
  if (course.electiveBlock) return course.electiveBlock.includes('.') ? `${course.electiveBlock}. Tự chọn` : `Định hướng ${ELECTIVE_BLOCKS[course.electiveBlock]}`;
  if (course.group === 'general') return 'I.1. Bắt buộc của ĐHQGHN';
  const block = course.group === 'math' || course.id === 'COM1050' ? 'I.2.1' : course.group === 'core' ? 'II.1.1' : 'II.2.1';
  return `${block}. Bắt buộc`;
}
function curriculumView() {
  const semesters = CURRICULUM_BY_SEMESTER.map((ids, index) => {
    const courses = ids.map(id => COURSE_MAP[id]);
    const semester = index + 1;
    const academicYear = 2026 + Math.floor(index / 2);
    const listed = courses.reduce((sum, course) => sum + course.credits, 0);
    return `<section class="semester curriculum-semester" id="curriculum-semester-${semester}" tabindex="-1" aria-labelledby="curriculum-title-${semester}">
      <header class="semester-header"><div><h2 id="curriculum-title-${semester}">Kỳ ${semester}</h2><span>Học kỳ ${index % 2 + 1} · ${academicYear}–${academicYear + 1} · ${courses.length} môn</span></div><div class="semester-total">${listed}/30<span> TC</span><small>Tổng trên ảnh</small></div></header>
      <ol class="curriculum-courses">${courses.map(course => `<li data-course="${course.id}"><div><strong>${escapeHtml(course.name)}</strong><small>${course.code} · ${curriculumLabel(course)}</small></div><span>${course.credits} TC</span></li>`).join('')}</ol></section>`;
  });
  return `<section class="curriculum-view" aria-labelledby="curriculum-heading"><div class="planner-overview"><div><p class="overview-label">UET · Trí tuệ nhân tạo · K71</p><h1 id="curriculum-heading">Tiến trình theo ảnh UET</h1></div><button class="primary-button" data-action="view" data-value="planner">${icon('route')} Lịch của tôi</button></div>
    <p class="curriculum-note">Tổng trên ảnh cộng mọi môn được liệt kê, kể cả tự chọn, môn điều kiện và các phương án thay thế. Chỉ các môn đã xếp trong <strong>Lịch của tôi</strong> mới tính vào kế hoạch cá nhân.</p>
    <nav class="curriculum-nav" aria-label="Đi đến học kỳ">${semesters.map((_, index) => `<button class="secondary-button" data-action="jump-curriculum" data-value="${index + 1}">Kỳ ${index + 1}</button>`).join('')}</nav>
    <div class="semester-grid">${semesters.join('')}</div></section>`;
}
function careersView() {
  return `<section class="analysis-view"><div class="view-heading"><div><h2>Định hướng nghề nghiệp</h2><p>Chọn nhóm môn tự chọn phù hợp với mục tiêu của bạn.</p></div><span class="subtle-badge">Phân tích từ kỳ 4–8</span></div><div class="career-grid">${Object.entries(CAREERS).map(([key, career]) => {
    const analysis = careerAnalysis(state, key);
    return `<article class="career-card ${state.career === key ? 'selected' : ''}"><div class="career-card-top"><span class="career-card-icon">${icon(career.icon)}</span><button class="${state.career === key ? 'selected-career' : 'text-button'}" data-action="career" data-value="${key}">${state.career === key ? `${icon('check')} Đang chọn` : 'Chọn hướng này'}</button></div><h3>${career.label}</h3><p>${career.description}</p><div class="career-meter-label"><span>Độ phủ tự chọn gợi ý</span><strong>${analysis.percentage}%</strong></div><div class="progress-track"><span style="width:${analysis.percentage}%"></span></div><div class="career-course-list">${analysis.electives.map(id => `<button data-action="detail" data-id="${id}" class="${analysis.matched.includes(id) ? 'matched' : ''}">${icon(analysis.matched.includes(id) ? 'check' : 'plus')} ${COURSE_MAP[id].name}</button>`).join('')}</div><p class="career-card-footer">${analysis.missing.length ? `Còn ${analysis.missing.length} học phần để khám phá` : 'Đã xếp đủ bộ học phần gợi ý'}</p></article>`;
  }).join('')}</div><p class="analysis-disclaimer">${icon('info')} Tỷ lệ là số môn tự chọn gợi ý đã xếp từ kỳ 4–8, không đo năng lực hay khả năng được tuyển dụng. Các bộ môn có giao nhau; môn bắt buộc không tính vào tỷ lệ.</p></section>`;
}

function sourcesContent() {
  return `<div class="source-intro"><h2>Nguồn dữ liệu</h2><p>Danh mục từ ảnh bạn gửi, bổ sung GDTC và GDQPAN theo UET. Bốn kỳ đầu của lịch mẫu đối chiếu bảng tiến trình dự kiến do UET công bố ngày 20/08/2026. Đây không phải thời khóa biểu từng lớp K71. Cảnh báo học trước và các kỳ sau chỉ để tham khảo.</p></div><div class="source-warning">${icon('warning')}<div><strong>Các trường hợp cần lưu ý</strong><p>Kỹ năng bổ trợ (3 TC) là học phần điều kiện, không cộng vào mục tiêu 135 TC. Khóa luận (10 TC) và Dự án tốt nghiệp (4 TC) là hai phương án khác nhau; ảnh chưa đủ để xác nhận toàn bộ khối thay thế. Miễn Tiếng Anh B1 (5 TC) là giả định của kế hoạch, không phải xác nhận của nhà trường.</p></div></div><div class="source-table-wrap"><table class="source-table"><caption>Danh mục học phần</caption><thead><tr><th>Mã học phần</th><th>Tên học phần</th><th>TC</th><th>Phân loại</th></tr></thead><tbody>${COURSES.map(course => `<tr><td>${course.code}</td><td><button data-action="detail" data-id="${course.id}">${course.name}</button></td><td>${course.credits}</td><td>${!course.countsTowardDegree ? 'Điều kiện' : course.pathway ? 'Tốt nghiệp' : course.required ? 'Bắt buộc' : 'Tự chọn'}</td></tr>`).join('')}</tbody></table></div>`;
}

function render() {
  const focused = document.activeElement;
  const focusSelector = focused?.id ? `#${CSS.escape(focused.id)}` : focused?.dataset.action ? `${focused.tagName.toLowerCase()}[data-action="${CSS.escape(focused.dataset.action)}"]${focused.dataset.id ? `[data-id="${CSS.escape(focused.dataset.id)}"]` : ''}${focused.dataset.value ? `[data-value="${CSS.escape(focused.dataset.value)}"]` : ''}` : null;
  const stats = getStats(state);
  document.querySelector('#app').innerHTML = `
    <header class="app-header"><div class="header-inner"><button data-action="view" data-value="curriculum" class="brand" aria-label="UET Path, trang lộ trình"><img src="./assets/favicon.svg" alt=""/><span>UET<span class="brand-path">path</span></span></button><nav class="main-nav" aria-label="Điều hướng chính">${[['curriculum', 'Theo ảnh UET'], ['planner', 'Lịch của tôi'], ['careers', 'Định hướng'], ['sources', 'Dữ liệu']].map(([view, label]) => `<button data-action="view" data-value="${view}" ${currentView === view ? 'class="active" aria-current="page"' : ''}>${label}</button>`).join('')}</nav><div class="header-end"><button class="help-button icon-button" data-action="help" aria-label="Hướng dẫn sử dụng">${icon('help')}</button></div></div></header>
    <main class="page-shell" id="main-content" tabindex="-1">
      ${currentView === 'curriculum' ? curriculumView() : `
      <section class="planner-overview" aria-label="Tổng quan kế hoạch">
        <div><p class="overview-label">UET · Trí tuệ nhân tạo · K71</p><h1>Lộ trình học tập</h1></div>
        <div class="overview-tools"><button class="overview-audit" data-action="audit"><strong>${stats.degreeCredits} / ${TARGET_CREDITS} TC</strong><span>${stats.issues.length ? `${stats.issues.length} lưu ý thứ tự học` : 'Kiểm tra lộ trình'}</span></button><button class="primary-button" data-action="export">${icon('download')} Xuất lộ trình</button><button class="secondary-button" data-action="reset">Về mặc định</button></div>
      </section>
      <section class="settings-bar" aria-label="Thiết lập lộ trình"><div class="exemption-icon">${icon('shield')}</div><label class="english-setting" for="english-toggle"><strong>Đã có chứng chỉ Tiếng Anh</strong><span>Giả định miễn Tiếng Anh B1 · 5 TC, không chiếm chỗ trong lộ trình</span></label><label class="toggle-label"><input type="checkbox" id="english-toggle" ${state.englishExempt ? 'checked' : ''} aria-label="Đã có chứng chỉ Tiếng Anh, miễn học phần Tiếng Anh"/><span class="switch"></span><span class="toggle-status">${state.englishExempt ? 'Đang bật' : 'Đang tắt'}</span></label><div class="settings-divider"></div><label class="career-select-label">${icon('sparkle')}<span>Định hướng</span><select id="career-select" aria-label="Định hướng nghề nghiệp">${Object.entries(CAREERS).map(([key, career]) => `<option value="${key}" ${state.career === key ? 'selected' : ''}>${career.label}</option>`).join('')}</select>${icon('chevron')}</label></section>
      <div class="save-status">${icon(storageAvailable ? 'check' : 'warning')} ${storageAvailable ? 'Tự động lưu trên trình duyệt này' : 'Chưa lưu được — hãy xuất JSON'}</div>
      ${currentView === 'planner' ? plannerView() : currentView === 'careers' ? careersView() : `<section class="sources-view">${sourcesContent()}</section>`}`}
      </main>`;
  if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function openDialog(content, className = '') {
  closeDialog();
  modalReturnFocus = document.activeElement;
  document.querySelector('#overlay-root').innerHTML = `<dialog class="modal ${className}" aria-labelledby="modal-title"><button class="modal-close icon-button" data-action="close-modal" aria-label="Đóng cửa sổ">${icon('close')}</button>${content}</dialog>`;
  const dialog = document.querySelector('dialog');
  dialog.addEventListener('click', event => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(); } });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
  dialog.showModal();
}
function closeDialog() {
  const dialog = document.querySelector('dialog');
  if (dialog) { dialog.close(); dialog.remove(); if (modalReturnFocus?.isConnected) modalReturnFocus.focus(); }
}
function openCourse(courseId, chooseSemester = false) {
  const course = COURSE_MAP[courseId];
  if (!course) return;
  const assignedIndex = semesterOf(state, courseId);
  const exempt = state.englishExempt && course.english;
  const issues = assignedIndex >= 0 ? prerequisiteIssues(state, courseId, assignedIndex) : [];
  openDialog(`<span class="modal-group group-${course.group}">${GROUPS[course.group].label}</span><h2 id="modal-title">${course.name}</h2><div class="modal-course-meta"><span>${course.code}</span><strong>${course.credits} tín chỉ</strong><span>${courseTypes[courseType(course)]}</span>${course.electiveBlock ? `<span>${ELECTIVE_BLOCKS[course.electiveBlock]}</span>` : ''}${course.curriculumSemester ? `<span>Kỳ ${course.curriculumSemester} theo CTĐT</span>` : ''}</div><p class="modal-description">${course.description}</p><h3>Ứng dụng thực tế</h3><p>${course.application}</p><h3>Học trước theo gợi ý <span class="subtle-badge">Chưa xác minh</span></h3>${course.prerequisites.length ? `<div class="prerequisite-list">${course.prerequisites.map(id => `<button class="${issues.includes(id) ? 'prerequisite-missing' : ''}" data-action="detail" data-id="${id}">${icon(issues.includes(id) ? 'warning' : 'book')}<span>${COURSE_MAP[id].name}<small>${COURSE_MAP[id].code}</small></span></button>`).join('')}</div>` : '<p>Không đặt quan hệ học trước trong kế hoạch gợi ý.</p>'}<p class="modal-disclaimer">Mô tả và quan hệ học trước do ứng dụng biên soạn, không phải đề cương hay điều kiện tiên quyết chính thức.</p>${!course.countsTowardDegree ? `<p class="inline-notice">Học phần điều kiện: ${course.credits} TC, không cộng vào 135 TC tích lũy.</p>` : ''}${course.pathway === 'project' ? '<p class="inline-notice">Ảnh chưa xác nhận đầy đủ khối thay thế khóa luận. Dự án 4 TC không tự động tương đương khóa luận 10 TC.</p>' : ''}${exempt ? `<div class="exempt-notice">${icon('shield')} Đang miễn theo giả định có chứng chỉ · 5 TC được tính một lần</div>` : isLocked(state, assignedIndex) ? `<div class="inline-notice">${icon('lock')} Đã ghim ở kỳ ${assignedIndex + 1}. Mở khóa năm 1 để thay đổi.</div>` : `<h3>${chooseSemester || assignedIndex >= 0 ? 'Chuyển / xếp vào học kỳ' : 'Thêm vào học kỳ'}</h3><div class="semester-picker">${state.semesters.map((semester, index) => `<button data-action="place" data-id="${courseId}" data-value="${index}" ${isLocked(state, index) || assignedIndex === index ? 'disabled' : ''} class="${assignedIndex === index ? 'current' : ''}">Kỳ ${index + 1}<small>${semesterCreditBreakdown(state, index).degree} TC tích lũy ${isLocked(state, index) ? '· Khóa' : ''}</small></button>`).join('')}</div>`}`);
}

function showAudit() {
  const stats = getStats(state);
  const graduation = semesterOf(state, 'AI4007') >= 0 ? 'Đang chọn khóa luận 10 TC.' : semesterOf(state, 'AI4008') >= 0 ? 'Đang chọn dự án 4 TC. Cần xác minh toàn bộ khối thay thế.' : 'Chưa chọn phương án tốt nghiệp.';
  openDialog(`<span class="modal-symbol">${icon('shield')}</span><h2 id="modal-title">Kiểm tra lộ trình</h2><p>Đây là kiểm tra kế hoạch, không xác nhận điều kiện tốt nghiệp.</p><div class="audit-row"><span>Tín chỉ dự kiến (gồm miễn)</span><strong>${stats.degreeCredits} / 135 TC</strong></div><div class="audit-row"><span>Học phần bắt buộc chưa xếp</span><strong>${stats.missingRequired.length}</strong></div><div class="audit-row"><span>Lưu ý thứ tự học gợi ý</span><strong>${stats.issues.length}</strong></div><div class="audit-row"><span>Học phần điều kiện</span><strong>${stats.conditionsScheduled ? 'Đã xếp' : 'Chưa xếp'}</strong></div>${stats.missingRequired.length ? `<h3>Bắt buộc còn thiếu</h3><div class="prerequisite-list">${stats.missingRequired.map(course => `<button data-action="detail" data-id="${course.id}">${course.name}</button>`).join('')}</div>` : ''}${stats.issues.length ? `<h3>Cần xem lại thứ tự</h3><div class="prerequisite-list">${stats.issues.map(issue => `<button data-action="detail" data-id="${issue.id}">Kỳ ${issue.semesterIndex + 1}: ${COURSE_MAP[issue.id].name}</button>`).join('')}</div>` : ''}<p class="inline-notice">${graduation}</p><p class="modal-disclaimer">GPA tối thiểu 2.0 theo ảnh; ứng dụng không có bảng điểm. Không xác nhận việc hoàn thành học phần điều kiện, chỉ tiêu từng nhóm hoặc miễn ngoại ngữ.</p>`);
}
function downloadFile(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function doExport(format) {
  if (format === 'print') { closeDialog(); currentView = 'planner'; collapsedYears.clear(); render(); requestAnimationFrame(() => window.print()); return; }
  if (format === 'json') downloadFile(JSON.stringify(exportPlan(state), null, 2), 'uet-k71-lo-trinh.json', 'application/json;charset=utf-8');
  if (format === 'csv') {
    const cell = value => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [['Học kỳ', 'Mã học phần', 'Tên học phần', 'Tín chỉ', 'Tính tích lũy', 'Ghi chú']];
    state.semesters.forEach((semester, index) => semester.forEach(id => { const course = COURSE_MAP[id]; rows.push([index + 1, course.code, course.name, course.credits, course.countsTowardDegree ? 'Có' : 'Không', 'Dự kiến; thứ tự học chưa xác minh']); }));
    if (state.englishExempt) rows.push(['Miễn giả định', 'VNU.FLF1107', 'Tiếng Anh B1', 5, 'Có', 'Cần được trường công nhận']);
    downloadFile('\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n'), 'uet-k71-lo-trinh.csv', 'text/csv;charset=utf-8');
  }
  closeDialog(); notify('Đã xuất lộ trình của bạn.');
}
function placeCourse(courseId, semesterIndex) {
  const result = moveCourse(state, courseId, semesterIndex);
  if (!result.ok) {
    const dialog = document.querySelector('dialog');
    if (dialog) {
      let error = dialog.querySelector('.modal-error');
      if (!error) { error = document.createElement('p'); error.className = 'inline-notice modal-error'; error.setAttribute('role', 'alert'); dialog.append(error); }
      error.textContent = result.message;
    }
    notify(result.message); return;
  }
  closeDialog();
  updateState(result.state, `Đã xếp ${COURSE_MAP[courseId].name} vào kỳ ${semesterIndex + 1}.`);
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id, value } = button.dataset;
  if (action === 'detail') openCourse(id);
  if (action === 'move') openCourse(id, true);
  if (action === 'close-modal') closeDialog();
  if (action === 'add') placeCourse(id, targetSemester);
  if (action === 'place') placeCourse(id, Number(value));
  if (action === 'remove') { const result = removeCourse(state, id); result.ok ? updateState(result.state, 'Đã trả học phần về kho.') : notify(result.message); }
  if (action === 'filter') { statusFilter = value; render(); }
  if (action === 'clear-filters') { query = ''; groupFilter = 'all'; typeFilter = 'all'; statusFilter = 'all'; render(); }
  if (action === 'target') { targetSemester = Number(value); statusFilter = 'unassigned'; render(); document.querySelector('#course-search')?.focus({ preventScroll: true }); if (innerWidth < 900) document.querySelector('.catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); notify(`Chọn học phần trong kho để thêm vào kỳ ${targetSemester + 1}.`); }
  if (action === 'locate') { const index = semesterOf(state, id); collapsedYears.delete(Math.floor(index / 2)); render(); const element = document.querySelector(`#semester-${index + 1}`); element?.scrollIntoView({ behavior: 'smooth', block: 'center' }); element?.classList.add('spotlight'); setTimeout(() => element?.classList.remove('spotlight'), 1600); }
  if (action === 'collapse') { const index = Number(value); collapsedYears.has(index) ? collapsedYears.delete(index) : collapsedYears.add(index); render(); }
  if (action === 'collapse-all') { collapsedYears = collapsedYears.size === 4 ? new Set() : new Set([0, 1, 2, 3]); render(); }
  if (action === 'jump-year') {
    selectedYear = Number(value);
    collapsedYears.delete(selectedYear - 1);
    render();
    const year = document.querySelector(`#year-${selectedYear}`);
    year.focus({ preventScroll: true });
    year.scrollIntoView({ block: 'start' });
  }
  if (action === 'skip') { document.querySelector('#main-content').focus(); }
  if (action === 'jump-curriculum') {
    const semester = document.getElementById(`curriculum-semester-${value}`);
    semester?.focus({ preventScroll: true });
    semester?.scrollIntoView({ block: 'start' });
  }
  if (action === 'view') { currentView = value; render(); window.scrollTo(0, 0); }
  if (action === 'career') updateState({ ...state, career: value }, `Đã chọn định hướng ${CAREERS[value].label}.`);
  if (action === 'audit') showAudit();
  if (action === 'reset') openDialog(`<span class="modal-symbol">${icon('reset')}</span><h2 id="modal-title">Bắt đầu lại từ lịch gợi ý?</h2><p>Thay đổi đã lưu sẽ được thay bằng lộ trình mẫu 8 kỳ. Bạn có thể xuất lộ trình hiện tại trước khi đặt lại.</p><div class="modal-actions"><button class="secondary-button" data-action="close-modal">Giữ lộ trình</button><button class="primary-button" data-action="confirm-reset">Đặt lại mặc định</button></div>`);
  if (action === 'confirm-reset') { closeDialog(); query = ''; groupFilter = 'all'; typeFilter = 'all'; statusFilter = 'unassigned'; targetSemester = 2; selectedYear = null; collapsedYears.clear(); updateState(createDefaultState(), 'Đã khôi phục lộ trình gợi ý ban đầu.'); }
  if (action === 'export') openDialog(`<span class="modal-symbol">${icon('download')}</span><h2 id="modal-title">Mang theo kế hoạch của bạn</h2><p>Xuất lộ trình để lưu trữ, chia sẻ hoặc đối chiếu với cố vấn học tập.</p><div class="export-options"><button data-action="download" data-value="json">${icon('file')}<span><strong>Tệp JSON</strong><small>Đầy đủ dữ liệu và các giả định của kế hoạch</small></span>${icon('arrow')}</button><button data-action="download" data-value="csv">${icon('chart')}<span><strong>Bảng CSV</strong><small>Mở bằng Excel hoặc Google Sheets</small></span>${icon('arrow')}</button><button data-action="download" data-value="print">${icon('print')}<span><strong>In / Lưu PDF</strong><small>Bản in sạch với đầy đủ 8 học kỳ</small></span>${icon('arrow')}</button></div>`);
  if (action === 'download') doExport(value);
  if (action === 'help') openDialog(`<span class="modal-symbol">${icon('route')}</span><h2 id="modal-title">Kế hoạch tốt bắt đầu từ đây</h2><ol class="help-steps"><li><strong>Chọn hướng đi.</strong> Bộ lọc định hướng làm nổi bật môn liên quan và tự chọn nên cân nhắc.</li><li><strong>Sắp xếp học phần.</strong> Kéo thẻ từ kho hoặc giữa các kỳ. Trên điện thoại, chọn kỳ nhận rồi bấm +. Nút Chuyển cũng dùng được bằng bàn phím.</li><li><strong>Xem lại thứ tự.</strong> Viền đỏ gợi ý học trước, không phải điều kiện chính thức. Bấm tên môn để xem chi tiết.</li><li><strong>Lưu và mang theo.</strong> Tự lưu trên trình duyệt này. Xuất JSON, CSV hoặc in PDF để sao lưu.</li></ol><p class="inline-notice">Năm 1 được ghim theo lịch gợi ý. Có thể mở khóa. Miễn Tiếng Anh cần được trường công nhận.</p>`);
});

document.addEventListener('change', event => {
  if (event.target.id === 'english-toggle') updateState(setEnglishExempt(state, event.target.checked), event.target.checked ? 'Đã tính 5 TC miễn Tiếng Anh; học phần được đưa khỏi các kỳ.' : 'Đã tắt miễn Tiếng Anh và xếp Tiếng Anh B1 vào kỳ 2.');
  if (event.target.id === 'unlock-toggle') { if (!event.target.checked && targetSemester < 2) targetSemester = 2; updateState({ ...state, firstYearUnlocked: event.target.checked }, event.target.checked ? 'Đã mở khóa hai học kỳ năm nhất.' : 'Đã ghim lại hai học kỳ năm nhất.'); }
  if (event.target.id === 'career-select') updateState({ ...state, career: event.target.value });
  if (event.target.id === 'group-filter') { groupFilter = event.target.value; render(); }
  if (event.target.id === 'type-filter') { typeFilter = event.target.value; render(); document.querySelector('#type-filter').focus(); }
  if (event.target.id === 'target-semester') { targetSemester = Number(event.target.value); render(); }
});
document.addEventListener('input', event => {
  if (event.target.id !== 'course-search') return;
  query = event.target.value;
  const template = document.createElement('template');
  template.innerHTML = renderCatalog();
  document.querySelector('.catalog-list').innerHTML = template.content.querySelector('.catalog-list').innerHTML;
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName) && !document.querySelector('dialog')) { const search = document.querySelector('#course-search'); if (search) { event.preventDefault(); search.focus(); } }
});
function highlightDropTarget(semester) {
  const target = semester && !isLocked(state, Number(semester.dataset.semester)) ? semester : null;
  if (target !== highlightedSemester) {
    highlightedSemester?.classList.remove('drag-over');
    target?.classList.add('drag-over');
    highlightedSemester = target;
  }
  return target;
}
function dragScrollStep() {
  dragScrollFrame = null;
  if (!draggedCourse || !dragPointer) return;
  const { clientX, clientY } = dragPointer;
  const edge = Math.min(90, window.innerHeight / 4);
  const distance = clientY < edge ? clientY - edge : Math.max(0, clientY - (window.innerHeight - edge));
  if (!distance) return;
  const previousScroll = window.scrollY;
  const speed = Math.sign(distance) * Math.ceil(18 * Math.min(1, Math.abs(distance) / edge));
  window.scrollBy({ top: speed, behavior: 'instant' });
  if (window.scrollY === previousScroll) return;
  highlightDropTarget(document.elementFromPoint(clientX, clientY)?.closest('[data-semester]'));
  dragScrollFrame = requestAnimationFrame(dragScrollStep);
}
function stopDragScroll() {
  if (dragScrollFrame !== null) cancelAnimationFrame(dragScrollFrame);
  dragScrollFrame = null;
  dragPointer = null;
  highlightDropTarget(null);
}
function finishDrag() {
  stopDragScroll();
  draggedCourse = null;
  document.body.classList.remove('is-dragging');
  document.querySelector('.dragging')?.classList.remove('dragging');
}
document.addEventListener('dragstart', event => {
  const card = event.target.closest('.course-card');
  if (!card || card.draggable === false) return;
  draggedCourse = card.dataset.course; event.dataTransfer.setData('text/plain', draggedCourse); event.dataTransfer.effectAllowed = 'move';
  card.classList.add('dragging'); document.body.classList.add('is-dragging');
});
document.addEventListener('dragover', event => {
  if (!draggedCourse) return;
  event.preventDefault();
  const target = highlightDropTarget(event.target.closest('[data-semester]'));
  event.dataTransfer.dropEffect = target ? 'move' : 'none';
  dragPointer = { clientX: event.clientX, clientY: event.clientY };
  if (dragScrollFrame === null) dragScrollFrame = requestAnimationFrame(dragScrollStep);
});
document.addEventListener('dragleave', event => {
  if (!draggedCourse) return;
  if (event.clientX <= 0 || event.clientX >= window.innerWidth || event.clientY <= 0 || event.clientY >= window.innerHeight) stopDragScroll();
});
document.addEventListener('drop', event => {
  if (!draggedCourse) return;
  event.preventDefault();
  const semester = event.target.closest('[data-semester]');
  const courseId = draggedCourse;
  finishDrag();
  if (semester && !isLocked(state, Number(semester.dataset.semester))) placeCourse(courseId, Number(semester.dataset.semester));
});
document.addEventListener('dragend', finishDrag);
window.addEventListener('blur', stopDragScroll);

render();

