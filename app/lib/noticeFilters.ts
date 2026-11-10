/**
 * 공지 목록에서 숨길 학사공지 — 유학생과 무관한 묶음을 제목 키워드로 거른다.
 * 키워드가 제목에 들어 있으면(대소문자 무시) 목록·홈에서 보이지 않는다. 국제교류처 공지는 거르지 않는다.
 * DB 데이터는 그대로 두고 조회할 때만 거르므로, 키워드를 고치면 기존 공지에도 바로 반영된다.
 *
 * 키워드에는 쉼표·괄호·따옴표·백슬래시를 쓰지 말 것(PostgREST 필터 문법 문자).
 */
export const HIDDEN_ACADEMIC_KEYWORDS: readonly { group: string; keywords: readonly string[] }[] = [
  { group: '타 대학 교류 수학(계절학기·국내교류수학)', keywords: ['교류 수학', '국내교류수학'] },
  { group: '군 복무 중 OCU 학점인정',                 keywords: ['군 복무'] },
  { group: '고교학점제 연계 학점 인정',               keywords: ['고교학점제'] },
  { group: '글로벌소통역량 영어진단평가',             keywords: ['영어진단평가'] },
  { group: '토익 수강안내',                           keywords: ['토익'] },
];

const KEYWORDS = HIDDEN_ACADEMIC_KEYWORDS.flatMap(g => g.keywords);

/**
 * supabase-js `.or()` 에 넘길 조건 — "국제교류처이거나, 숨김 키워드가 하나도 없는 학사공지".
 * source 필터와 함께 써도 된다(국제교류처만 고르면 앞 조건이 항상 참).
 */
export const VISIBLE_NOTICE_FILTER =
  `source.neq.academic,and(${KEYWORDS.map(k => `title.not.ilike."*${k}*"`).join(',')})`;

/** 화면에서 한 건을 판단할 때(조회 필터와 같은 규칙) */
export const isHiddenNotice = (n: { source: string; title: string }): boolean =>
  n.source === 'academic' && KEYWORDS.some(k => n.title.toLowerCase().includes(k.toLowerCase()));
