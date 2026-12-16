'use client';

import {useEffect, useState, type ReactNode} from 'react';

const tabs = ['대시보드', '채용공고', '진행 중', '종료 이력'] as const;
const closedStages = ['합격', '불합격', '지원 철회'];
const activeStages = ['지원완료', '서류 제출', '서류 검토', '과제', '1차 면접', '2차 면접', '최종 면접', '처우 협의'];
const inProgress = (job: PublicJob) => activeStages.includes(job.applicationStatus);
const finished = (job: PublicJob) => closedStages.includes(job.applicationStatus);

type PublicJob = {
  company: string;
  title: string;
  url: string;
  deadline: string | null;
  availability: string;
  applicationStatus: string;
};

export default function PublicJobs({connection}: {connection: ReactNode}) {
  const [view, setView] = useState<(typeof tabs)[number]>('대시보드');
  const [jobs, setJobs] = useState<PublicJob[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [hideClosed, setHideClosed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadJobs() {
      try {
        const response = await fetch('./feeds/jobs.json', {signal: controller.signal});
        if (!response.ok) throw new Error('공개 목록을 불러올 수 없습니다.');
        const data = await response.json();
        if (data.schemaVersion !== 1 || !Array.isArray(data.jobs)) throw new Error('공개 목록 형식 오류');
        setJobs(data.jobs);
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      }
    }
    void loadJobs();
    return () => controller.abort();
  }, []);

  const sectionJobs = jobs?.filter(job => {
    if (view === '진행 중') return inProgress(job);
    if (view === '종료 이력') return finished(job);
    return true;
  });
  const visible = sectionJobs?.filter(job =>
    (!status || job.applicationStatus === status) &&
    (!hideClosed || job.availability !== '마감') &&
    (job.company + ' ' + job.title).toLocaleLowerCase('ko').includes(query.trim().toLocaleLowerCase('ko'))
  );
  const statuses = Array.from(new Set(jobs?.map(job => job.applicationStatus) ?? [])).sort();

  return (
    <div className="shell public-workspace">
      <aside className="sidebar">
        <div className="wordmark"><span className="logo">◎</span> CAREER RADAR</div>
        <nav aria-label="워크스페이스 메뉴">
          {tabs.map(tab => <button key={tab} className={view === tab ? 'active' : ''} aria-current={view === tab ? 'page' : undefined} onClick={() => {
            setView(tab);
            setStatus('');
            setHideClosed(false);
          }}>{tab}</button>)}
        </nav>
        <a href="#private-connection" className="private-workspace-link">비공개 편집 연결</a>
      </aside>
      <main className="content">
        <header><h1>{view}</h1></header>
        {view === '대시보드' && jobs && <div className="stats">
          <section className="stat"><span>채용공고</span><strong>{jobs.length}<small>건</small></strong></section>
          <section className="stat"><span>진행 중</span><strong>{jobs.filter(inProgress).length}<small>건</small></strong></section>
          <section className="stat"><span>종료 이력</span><strong>{jobs.filter(finished).length}<small>건</small></strong></section>
        </div>}
    <section aria-labelledby="public-list-title" className="public-jobs">
      <h2 id="public-list-title">채용공고와 지원 상태</h2>
      <div className="public-filters">
        <label>공고 검색<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>지원 상태<select value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">전체</option>
          {statuses.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label className="public-checkbox"><input type="checkbox" checked={hideClosed} onChange={event => setHideClosed(event.target.checked)} />마감 공고 숨기기</label>
      </div>
      {unavailable && <p role="status">공개 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.</p>}
      {!unavailable && !jobs && <p role="status">공고를 불러오는 중…</p>}
      {visible && <p role="status">{visible.length}건</p>}
      {!!visible?.length && <ul className="public-results">
        {visible.map(job => <li key={job.url + job.company + job.title}>
          <a href={job.url} target="_blank" rel="noopener noreferrer">{job.title}</a>
          <span>{job.company}</span>
          <span>접수 {job.availability} · {job.deadline || '마감일 미확인'}</span>
          <strong>{job.applicationStatus}</strong>
        </li>)}
      </ul>}
    </section>
    {connection}
      </main>
    </div>
  );
}
