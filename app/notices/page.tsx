'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ExternalLink, Languages } from 'lucide-react';
import BottomTabBar from '../components/BottomTabBar';
import { useLang } from '../lib/lang';
import { getSupabaseClient } from '../lib/supabase/client';
import {
  NOTICE_SELECT, NOTICE_T,
  formatNoticeDate, hasTranslation, isNewNotice,
  noticeChipClass, noticeCategoryLabel, noticeTitle,
  type NoticeRow, type NoticeSource,
} from '../lib/notices';
import { VISIBLE_NOTICE_FILTER } from '../lib/noticeFilters';

const PAGE_SIZE = 20;

type Filter = 'all' | NoticeSource;

/** ?source=academic|global|all 로 처음 선택할 칩을 정한다(푸시 알림 링크). 없거나 모르는 값이면 국제교류처. */
function parseFilter(value: string | null): Filter {
  return value === 'academic' || value === 'all' ? value : 'global';
}

export default function NoticesPage() {
  // useSearchParams 는 Suspense 안에서만 — 정적 프리렌더 시에는 배경만 그린다
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F6FA]" />}>
      <NoticesFromQuery />
    </Suspense>
  );
}

function NoticesFromQuery() {
  const source = useSearchParams().get('source');
  // 이미 공지 화면에 있을 때 다른 소스 푸시를 눌러도 그 칩으로 다시 열리도록 key 로 새로 그린다
  return <NoticesView key={source ?? ''} initialFilter={parseFilter(source)} />;
}

function NoticesView({ initialFilter }: { initialFilter: Filter }) {
  const router = useRouter();
  // 진입 경로로 그대로 돌아간다. 히스토리가 없을 때만 홈으로 폴백.
  const handleBack = () => {
    if (window.history.length > 1) router.back();
    else router.push('/');
  };

  const lang = useLang();

  // 기본은 유학생 관련성이 높은 국제교류처(parseFilter)
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const fetchPage = useCallback(async (source: Filter, from: number) => {
    let query = getSupabaseClient()
      .from('notices')
      .select(NOTICE_SELECT)
      .or(VISIBLE_NOTICE_FILTER) // 유학생과 무관한 학사공지 숨김(lib/noticeFilters.ts)
      .order('published_at', { ascending: false })
      .order('wr_id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (source !== 'all') query = query.eq('source', source);

    const { data } = await query;
    return (data ?? []) as NoticeRow[];
  }, []);

  // 필터가 바뀌면 처음부터 다시 읽는다
  useEffect(() => {
    let cancelled = false;

    const load = () => {
      setLoading(true);
      fetchPage(filter, 0).then(rows => {
        if (cancelled) return;
        setNotices(rows);
        setHasMore(rows.length === PAGE_SIZE);
        setLoading(false);
      });
    };
    load();

    return () => { cancelled = true; };
  }, [filter, fetchPage]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const rows = await fetchPage(filter, notices.length);
    setNotices(prev => [...prev, ...rows]);
    setHasMore(rows.length === PAGE_SIZE);
    setLoadingMore(false);
  };

  const t = NOTICE_T[lang];
  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all',      label: t.all },
    { key: 'global',   label: t.global },
    { key: 'academic', label: t.academic },
  ];

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-[#1A1A1A]">

      {/* ── 헤더 ── */}
      <header className="sticky top-0 z-[200] bg-white border-b border-[#EBEBEB]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-[600px] mx-auto flex items-center min-h-[54px] px-3 gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="w-11 h-11 -ml-2 flex items-center justify-center text-gray-700 bg-transparent border-none cursor-pointer shrink-0"
            aria-label={t.backAria}
          >
            <ArrowLeft size={22} strokeWidth={2} />
          </button>
          <span className="flex-1 text-[15px] font-bold truncate">{t.title}</span>
        </div>
      </header>

      <div className="max-w-[600px] mx-auto px-4 pt-4 pb-tabbar">

        {/* ── 소스 필터 칩 ── */}
        <div className="flex gap-2 mb-3">
          {FILTERS.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer
                          transition-colors
                          ${filter === f.key
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* ── 목록 ── */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-4 animate-pulse">
                <div className="h-3 bg-gray-100 rounded w-16 mb-2.5" />
                <div className="h-4 bg-gray-100 rounded w-3/4 mb-2" />
                <div className="h-3 bg-gray-50 rounded w-20" />
              </div>
            ))}
          </div>
        ) : !notices.length ? (
          <p className="text-center text-gray-400 text-sm py-16">{t.empty}</p>
        ) : (
          <>
            <div className="space-y-2">
              {notices.map(n => (
                <div key={n.id} className="bg-white rounded-xl border border-gray-100 p-4">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className={`inline-flex items-center text-[10px] font-semibold px-1.5 py-[1px]
                                      rounded-md border ${noticeChipClass(n.category)}`}>
                      {noticeCategoryLabel(n.category, lang)}
                    </span>
                    {isNewNotice(n.created_at, n.published_at) && (
                      <span className="text-[10px] font-bold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA]
                                       rounded-md px-1.5 py-[1px]">
                        NEW
                      </span>
                    )}
                    {hasTranslation(n, lang) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500
                                       bg-slate-50 border border-slate-200 rounded-md px-1.5 py-[1px]">
                        <Languages size={9} strokeWidth={2} />
                        {t.autoTranslated}
                      </span>
                    )}
                  </div>

                  <a href={`/notices/${n.id}`} className="block text-[14px] text-[#1A2236] leading-snug line-clamp-2 no-underline">
                    {noticeTitle(n, lang)}
                  </a>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">{formatNoticeDate(n.published_at)}</span>
                    <a
                      href={n.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold
                                 bg-[#EFF6FF] text-[#1D4ED8] no-underline active:scale-95 transition-transform"
                    >
                      <ExternalLink size={11} strokeWidth={2} />
                      {t.viewOriginal}
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center mt-4">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-6 py-2.5 text-[13px] text-gray-600 bg-white border border-gray-200 rounded-full
                             cursor-pointer hover:border-gray-400 disabled:opacity-40 transition-colors"
                >
                  {loadingMore ? t.loading : t.loadMore}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <BottomTabBar lang={lang} />
    </div>
  );
}
