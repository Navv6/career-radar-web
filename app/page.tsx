'use client';
import {type ReactNode,useEffect,useMemo,useRef,useState} from 'react';
import {GitHubTokenExpiredError,RepoClient} from '../lib/github';
import {forgetEditorToken,readEditorToken,rememberEditorToken} from '../lib/editor-token';
import {Item,Workspace,UserState,text,stage,stages,applied,closed,merged,editJob,safeUrl} from '../lib/model';
const views=['대시보드','채용공고','진행 중','종료 이력','공고 비교','계획·학습','탐색 기록','내 경험·설정'];
const details=['duties','requirements','preferred','matches','gaps','evidence','reason','education','experience','employment','salary','published','verified','deadline'];
const labels:Record<string,string>={duties:'주요 업무',requirements:'필수 요건',preferred:'우대 요건',matches:'맞는 경험',gaps:'보완할 역량',evidence:'검증 근거',reason:'평가 근거',education:'학력',experience:'경력',employment:'고용 형태',salary:'연봉',published:'원 게시일',verified:'확인일',deadline:'마감',company:'회사',title:'공고명',location:'지역',notes:'개인 메모',evaluation:'나의 평가',applicationNotes:'전형 메모',nextAction:'다음 행동',nextActionDate:'다음 일정',applyDate:'실제 지원일',priority:'우선순위'};
function download(value:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
export default function Home(){
 const [editableWorkspace,setWorkspace]=useState<Workspace|null>(null),[view,setView]=useState('대시보드'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [publicWorkspace,setPublicWorkspace]=useState<Workspace|null>(null);
 const [publicError,setPublicError]=useState('');
 const [restoringEditor,setRestoringEditor]=useState(true);
 const [showConnection,setShowConnection]=useState(false);
 const canEdit=editableWorkspace!==null;
 const workspace=editableWorkspace??publicWorkspace;
 useEffect(()=>{
   const controller=new AbortController();
   async function loadPublic(){
     try{
       const response=await fetch('./feeds/workspace.json',{signal:controller.signal,cache:'no-cache'});
       if(!response.ok)throw Error();
       const data=await response.json();
       if(data.schemaVersion!==1||!Array.isArray(data.workspace?.jobs)||!data.workspace?.user)throw Error();
       setPublicWorkspace(data.workspace);
     }catch{
       if(!controller.signal.aborted)setPublicError('공개 워크스페이스를 불러오지 못했습니다.');
     }
   }
   void loadPublic();
   return ()=>controller.abort();
 },[]);
 const [query,setQuery]=useState(''),[region,setRegion]=useState('전체'),[priority,setPriority]=useState('전체'),[status,setStatus]=useState('전체');
 const [selected,setSelected]=useState<string[]>([]),[detail,setDetail]=useState<string|null>(null),[editing,setEditing]=useState<Item|null>(null),[restore,setRestore]=useState<UserState|null>(null);
 const tokenRef=useRef<HTMLInputElement>(null),client=useRef<RepoClient|null>(null);
 useEffect(()=>{
   let cancelled=false;
   let pending:RepoClient|null=null;
   async function restoreEditor(){
     try{
       const token=await readEditorToken();
       if(!token||cancelled)return;
       const candidate=new RepoClient(token);
       pending=candidate;
       const data=await candidate.load();
       if(cancelled)return;
       client.current=candidate;
       pending=null;
       setWorkspace(data);
     }catch(cause){
       if(cancelled)return;
       if(cause instanceof GitHubTokenExpiredError){
         try{await forgetEditorToken();}catch{/* The original error remains visible. */}
       }
       if(!cancelled)setError(cause instanceof GitHubTokenExpiredError?cause.message:'저장된 편집 연결을 복원하지 못했습니다. 필요하면 다시 연결하세요.');
     }finally{
       pending?.destroy();
       if(!cancelled)setRestoringEditor(false);
     }
   }
   void restoreEditor();
   return ()=>{cancelled=true;pending?.destroy();};
 },[]);
 const jobs=useMemo(()=>workspace?merged(workspace):[],[workspace]);const review=jobs.filter(j=>!applied(j));
 const allFiltered=jobs.filter(j=>(`${j.company} ${j.title} ${j.role} ${j.requirements}`).toLowerCase().includes(query.toLowerCase())&&(region==='전체'||String(j.location).includes(region))&&(priority==='전체'||j.priority===priority||workspace?.rankings[j.id]?.priority===priority)&&(status==='전체'||j.status===status));
 const visible=allFiltered.filter(j=>view==='진행 중'?applied(j)&&!closed(j):view==='종료 이력'?closed(j):!applied(j));
 const current=jobs.find(j=>j.id===detail);
 async function connect(e:React.FormEvent){
   e.preventDefault();
   const token=tokenRef.current?.value.trim()||'';
   if(!token||restoringEditor||busy)return;
   if(tokenRef.current)tokenRef.current.value='';
   setBusy(true);
   setError('');
   const candidate=new RepoClient(token);
   try{
     const data=await candidate.load();
     client.current?.destroy();
     client.current=candidate;
     try{await rememberEditorToken(token);}
     catch{setNotice('편집은 연결됐지만 이 브라우저가 토큰 저장을 허용하지 않아 다음에 다시 연결해야 합니다.');}
     setWorkspace(data);
     setShowConnection(false);
   }catch(cause){
     candidate.destroy();
     setError((cause as Error).message);
   }finally{
     setBusy(false);
   }
 }
 async function save(user:UserState){if(!client.current||!editableWorkspace)return;setBusy(true);setError('');setNotice('');try{await client.current.save(user);setWorkspace({...editableWorkspace,user});setNotice('비공개 저장소에 저장하고 재조회했습니다.');setEditing(null);setRestore(null);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function lock(){
   setBusy(true);
   setError('');
   setNotice('');
   client.current?.destroy();
   client.current=null;
   try{await forgetEditorToken();}
   catch{setError('이 브라우저에서 저장된 연결을 삭제하지 못했습니다. 사이트 데이터를 지우면 저장된 연결을 제거할 수 있습니다.');}
   setWorkspace(null);
   setView('대시보드');
   setDetail(null);
   setEditing(null);
   setRestore(null);
   setSelected([]);
   setBusy(false);
 }
 const connection=<form className="connect-card" onSubmit={connect}><span className="pill">편집 권한</span><h2>워크스페이스 연결</h2><p>GitHub 원본에 변경 사항을 저장하려면 연결하세요.</p><label htmlFor="token">GitHub 저장소 접근 토큰</label><input id="token" type="password" ref={tokenRef} required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="저장소에 한정된 토큰"/><p className="hint">Navv6/career-radar에 한정된 fine-grained token · Contents 읽기/쓰기 권한. 연결에 성공하면 이 브라우저에 암호화해 저장합니다. 연결 해제로 저장된 토큰을 지울 수 있습니다.</p><button className="primary" disabled={busy||restoringEditor}>{restoringEditor?'저장된 연결 확인 중…':busy?'연결 확인 중…':'연결하기'}</button></form>;
 if(!workspace)return <main className="gate"><h1>Career Radar</h1><p role="status">{publicError||'공개 워크스페이스를 불러오는 중…'}</p>{publicError&&<>{error&&<p role="alert" className="error">{error}</p>}{connection}</>}</main>;
 return <div className="shell"><aside className="sidebar"><div className="wordmark"><span className="logo">◎</span> CAREER<br/> RADAR</div><span className="eyebrow">WORKSPACE</span><nav aria-label="워크스페이스 메뉴">{views.map((v,i)=><button key={v} aria-label={v} aria-current={view===v?'page':undefined} className={view===v?'active':''} onClick={()=>{setView(v);window.scrollTo(0,0);}}><span>{['◫','▤','◷','▣','⊞','▧','≋','⚙'][i]}</span>{v}{v==='진행 중'&&<b>{jobs.filter(j=>applied(j)&&!closed(j)).length}</b>}</button>)}</nav><div className="sidebar-bottom"><span className="pill">{canEdit?'편집 연결':'공개 워크스페이스'}</span><p>{text(workspace.user.profile.name)}의 워크스페이스</p>{!canEdit&&<button onClick={()=>{setShowConnection(true);window.scrollTo(0,0);}}>편집 권한 연결</button>}</div></aside><main className="content"><header><div><div className="eyebrow">CAREER WORKSPACE / {view}</div><h1>{view==='대시보드'&&canEdit?'다음 기회를 준비하는 오늘':view}</h1><p className="muted">기회는 차분하게 살피고, 다음 단계는 분명하게.</p></div><div className="header-actions"><button disabled={busy} onClick={async()=>{if(!canEdit){window.location.reload();return;}setBusy(true);try{setWorkspace(await client.current!.load());setNotice('최신 데이터를 불러왔습니다.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>새로고침</button>{canEdit?<><button onClick={()=>download({...workspace,exportedAt:new Date().toISOString()},'career-radar-private-backup.json')}>전체 백업</button><button disabled={busy} onClick={lock}>연결 해제</button></>:<button aria-expanded={showConnection} onClick={()=>setShowConnection(open=>!open)}>{showConnection?'편집 연결 접기':'편집 권한 연결'}</button>}</div></header>{error&&!editing&&<div role="alert" className="error">{error}</div>}{notice&&<div role="status" className="notice">{notice}</div>}
  {!canEdit&&showConnection&&<section className="private-workspace-connection">{connection}</section>}
 {view==='대시보드'&&<><section className="welcome"><div><span className="eyebrow">FOCUS ON WHAT FITS</span><h2>경험과 연결되는 기회를 찾아보세요.</h2><p>지원 전 공고와 진행 중인 전형을 나누어 관리합니다.</p><button onClick={()=>setView('채용공고')}>공고 살펴보기</button></div><div className="radar-art" aria-hidden="true"><i/><i/><i/><span>✦</span></div></section><div className="stats"><Stat label="검토할 공고" value={review.length} foot="지원 전 공고"/><Stat label="진행 중" value={jobs.filter(j=>applied(j)&&!closed(j)).length} foot="다음 일정을 확인하세요"/><Stat label="우선 검토" value={review.filter(j=>(j.priority||workspace.rankings[j.id]?.priority)==='A').length} foot="적합도와 확인된 조건 기준"/><Stat label="남은 계획·학습" value={workspace.user.tasks.filter(t=>!t.done).length} foot="한 번에 한 단계씩"/></div><div className="two-col"><section className="panel"><h2>다가오는 일정</h2>{jobs.filter(j=>j.nextActionDate&&!closed(j)).sort((a,b)=>String(a.nextActionDate).localeCompare(String(b.nextActionDate))).map(j=><button className="row" key={j.id} onClick={()=>setDetail(j.id)}><b>{text(j.company)}</b><span>{text(j.nextAction)} · {text(j.nextActionDate)}</span></button>)}{!jobs.some(j=>j.nextActionDate&&!closed(j))&&<p className="muted">등록한 전형 일정이 없습니다.</p>}{workspace.user.tasks.filter(t=>!t.done&&t.kind==='plan').map(t=><div className="row" key={t.id}><b>{text(t.title)}</b><span>{text(t.date)}</span></div>)}</section><section className="panel"><h2>최근 탐색</h2><p>{workspace.scans[0]?.summary ? text(workspace.scans[0].summary) : workspace.scans[0] ? '신규 '+text(workspace.scans[0].added)+'건 · 변경 '+text(workspace.scans[0].updated)+'건' : '탐색 기록 없음'}</p><span className="pill">{text(workspace.scans[0]?.status)}</span><p className="muted">{text(workspace.scans[0]?.at)}</p><button onClick={()=>setView('탐색 기록')}>채널별 결과 확인</button><p className="hint">신규 0건과 탐색 실패를 구분하여 기록합니다.</p></section></div></>}
 {['채용공고','진행 중','종료 이력'].includes(view)&&<><section className="filters"><input aria-label="공고 검색" value={query} onChange={e=>setQuery(e.target.value)} placeholder="회사, 직무, 기술 검색"/><Select label="지역" value={region} values={['전체','서울','경기','인천']} onChange={setRegion}/><Select label="우선순위" value={priority} values={['전체','A','B','C']} onChange={setPriority}/><Select label="검토 상태" value={status} values={['전체','관심','검토 중','보류','지원완료']} onChange={setStatus}/></section><div className="list-heading"><b>{visible.length}개 공고</b><span className="muted">원문 미확인 정보는 추정하지 않습니다.</span></div><div className="job-grid">{visible.map(j=><article className="job-card" key={j.id}><div className="card-top"><span className="company-icon">{text(j.company).slice(0,1)}</span><span className={'priority '+text(j.priority||workspace.rankings[j.id]?.priority)}>우선순위 {text(j.priority||workspace.rankings[j.id]?.priority)}</span></div><p className="muted">{text(j.company)}</p><h2><button className="title-button" onClick={()=>setDetail(j.id)}>{text(j.title)}</button></h2><p>{text(j.location)} · {text(j.employment)}</p><div className="tags"><span>{text(j.experience)}</span><span>{text(j.education)}</span></div><p className="card-summary">{text(j.duties)}</p><div className="card-bottom"><span className="pill">{applied(j)?stage(j):text(j.status)}</span><span className={j.availability==='마감'?'closed':'muted'}>{text(j.availability)}</span></div>{applied(j)&&<p className="hint">다음 일정 {text(j.nextActionDate)}</p>}<div className="card-actions">{canEdit&&<button onClick={()=>setEditing({...j})}>수정</button>}<label><input type="checkbox" aria-label={`${j.company} 비교`} checked={selected.includes(j.id)} onChange={e=>setSelected(e.target.checked?[...selected,j.id].slice(-4):selected.filter(id=>id!==j.id))}/>비교</label>{safeUrl(j.url)&&<a href={safeUrl(j.url)} target="_blank" rel="noopener noreferrer">원문</a>}</div></article>)}</div>{visible.length===0&&<div className="empty">표시할 공고가 없습니다. 필터 또는 전형 상태를 확인하세요.</div>}</>}
 {view==='공고 비교'&&<section className="panel table-wrap"><h2>선택 공고 비교 · 최대 4건</h2>{selected.length?<table><thead><tr><th>항목</th>{selected.map(id=><th key={id}>{text(jobs.find(j=>j.id===id)?.company)}</th>)}</tr></thead><tbody>{['title','location','requirements','experience','education','salary','matches','gaps','priority'].map(k=><tr key={k}><th>{labels[k]||k}</th>{selected.map(id=><td key={id}>{text(jobs.find(j=>j.id===id)?.[k])}</td>)}</tr>)}</tbody></table>:<p>채용공고 카드에서 비교할 공고를 선택하세요.</p>}</section>}
 {view==='계획·학습'&&<section className="panel"><h2>나의 계획과 학습 기록</h2>{workspace.user.tasks.map(t=><div className="task" key={t.id}><label><input type="checkbox" checked={!!t.done} disabled={busy||!canEdit} onChange={e=>save({...workspace.user,tasks:workspace.user.tasks.map(x=>x.id===t.id?{...x,done:e.target.checked}:x)})}/><b>{text(t.title)}</b></label><span className="pill">{t.kind==='learning'?'학습':'계획'}</span><p>{text(t.note)}</p><p className="muted">{text(t.date)}</p></div>)}</section>}
 {view==='탐색 기록'&&<><section className="panel"><h2>운영 일정</h2><p>매일 09:00 · 21:00 KST / 월요일 전체 재검증 / 매 실행 14개 채널 탐색 시도</p><p className="hint">GitHub Actions 예약 실행은 지연될 수 있습니다. 아래 실제 실행 기록으로 상태를 확인하세요.</p></section>{workspace.scans.map((s,i)=><section className="panel scan" key={s.id||i}><div className="list-heading"><b>{text(s.status)}</b><span>{text(s.at)}</span></div><p>{s.summary?text(s.summary):'신규 '+text(s.added)+'건 · 변경 '+text(s.updated)+'건 · 검색 채널 '+text(s.attemptedChannels)+'곳'}</p>{Array.isArray(s.channels)&&<div className="channel-grid">{(s.channels as Record<string,unknown>[]).map(c=><div key={text(c.id)}><b>{text(c.name)}</b><span>{c.remoteSearchCompleted?'검색 완료':'검색 미완료'}</span><small>{(c.failures as string[]||[]).join(', ')||`후보 ${c.discovered} / 검증 ${c.verified}`}</small></div>)}</div>}{Array.isArray(s.failures)&&s.failures.length>0&&<details><summary>검증 실패·보류 {s.failures.length}건</summary><pre>{JSON.stringify(s.failures,null,2)}</pre></details>}</section>)}</>}
 {view==='내 경험·설정'&&<><section className="panel"><h2>내 경험</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save({...workspace.user,profile:{...workspace.user.profile,...Object.fromEntries(f)}});}}>{['name','headline','target','summary','stack','experience','rules','portfolio'].map(k=><label className="field" key={k}>{({name:'이름',headline:'소개',target:'목표 직무',summary:'경험 요약',stack:'기술',experience:'프로젝트 경험',rules:'검토 기준',portfolio:'포트폴리오'})[k]}<textarea name={k} key={canEdit?'edit':'read'} readOnly={!canEdit} defaultValue={String(workspace.user.profile[k]||'')} rows={k==='experience'?4:2}/></label>)}{canEdit&&<button className="primary" disabled={busy}>프로필 저장</button>}</form></section>{canEdit&&<section className="panel"><h2>보존 데이터</h2><p>공고 {jobs.length}건 · 제외 목록 {workspace.exclusions.length}건 · 계획·학습 {workspace.user.tasks.length}건</p><button onClick={()=>download(workspace.user,'career-radar-user-backup.json')}>사용자 수정 백업</button><label className="field">사용자 수정 백업 가져오기<input type="file" accept="application/json" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data.jobs||Array.isArray(data.jobs)||!data.profile||!data.settings||!Array.isArray(data.tasks))throw Error('사용자 수정 백업 형식이 아닙니다.');if(Object.keys(data.jobs).some(id=>!jobs.some(j=>j.id===id)))throw Error('현재 공고에 없는 ID가 있어 복원을 중단했습니다.');setRestore(data);}catch(e){setError((e as Error).message);}}}/></label>{restore&&<div className="notice">사용자 수정 {Object.keys(restore.jobs).length}건, 계획 {restore.tasks.length}건을 현재 사용자 데이터와 교체합니다. 자동 수집 공고는 유지됩니다.<button disabled={busy} onClick={()=>save(restore)}>검토한 백업 적용</button><button onClick={()=>setRestore(null)}>취소</button></div>}<p className="hint">자동 수집 데이터와 사용자 상태·평가·메모는 별도 파일에 저장합니다. 전체 백업은 개인 파일이므로 공개 저장소에 올리지 마세요.</p></section>}</>}
 <footer>CAREER RADAR</footer></main>
 {current&&<WorkspaceDialog key={current.id} label="공고 상세" onDismiss={()=>setDetail(null)}><div className="modal-header"><button type="button" onClick={()=>setDetail(null)}>닫기</button>{canEdit&&<button className="primary" onClick={()=>{setEditing({...current});setDetail(null);}}>정보 · 전형 수정</button>}</div><p className="eyebrow">{text(current.company)}</p><h2>{text(current.title)}</h2><span className="pill">{applied(current)?stage(current):text(current.status)}</span>{details.map(k=><div className="detail-row" key={k}><h3>{labels[k]}</h3><p>{text(current[k])}</p></div>)}<div className="detail-row"><h3>자동 적합도 분석</h3><p>{workspace.rankings[current.id]?JSON.stringify(workspace.rankings[current.id],null,2):'새 시스템에서 아직 평가하지 않았습니다. 기존 사용자 평가를 유지합니다.'}</p></div>{['notes','evaluation','applicationNotes','applyDate','nextAction','nextActionDate'].map(k=><div className="detail-row" key={k}><h3>{labels[k]}</h3><p>{text(current[k])}</p></div>)}<h3>전형 변경 이력</h3>{Array.isArray(current.applicationHistory)?<pre>{JSON.stringify(current.applicationHistory,null,2)}</pre>:<p>이전 전형 변경 시각은 미확인입니다.</p>}</WorkspaceDialog>}
 {canEdit&&editing&&<WorkspaceDialog key={editing.id} label="공고 수정" onDismiss={()=>{if(!busy)setEditing(null);}}><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const patch:Record<string,unknown>=Object.fromEntries(f);if(!patch.applicationStage)delete patch.applicationStage;save(editJob(workspace.user,editing,patch));}}><div className="modal-header modal-edit-actions"><button type="button" disabled={busy} onClick={()=>setEditing(null)}>닫기</button><button className="primary" disabled={busy}>{busy?'저장 중…':'변경 저장'}</button></div>{error&&<div role="alert" className="error">{error}</div>}<h2>{text(editing.company)} 수정</h2><p className="hint">수동 수정한 정보는 자동 수집 결과보다 우선합니다.</p><label className="field">검토 상태<select name="status" defaultValue={text(editing.status)} disabled={applied(editing)}>{['관심','검토 중','보류','지원완료'].map(s=><option key={s}>{s}</option>)}</select></label><label className="field">전형 단계<select aria-label="전형 단계" name="applicationStage" defaultValue={stage(editing)}><option value="">지원 전</option>{stages.map(s=><option key={s}>{s}</option>)}</select></label>{['company','title','location','duties','requirements','preferred','education','experience','employment','salary','notes','evaluation','applicationNotes','nextAction','nextActionDate','applyDate'].map(k=><label className="field" key={k}>{labels[k]}{['nextActionDate','applyDate'].includes(k)?<input type="date" name={k} defaultValue={String(editing[k]||'')}/>:<textarea name={k} defaultValue={String(editing[k]||'')} rows={['notes','evaluation','applicationNotes','requirements','duties'].includes(k)?3:1}/>}</label>)}<label className="field">우선순위<select name="priority" defaultValue={String(editing.priority||'B')}>{['A','B','C'].map(p=><option key={p}>{p}</option>)}</select></label></form></WorkspaceDialog>}
 </div>;
}
function WorkspaceDialog({label,onDismiss,children}:{label:string;onDismiss:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const dialog=ref.current;
   if(!dialog)return;
   dialog.showModal();
   return ()=>dialog.close();
 },[]);
 return <dialog ref={ref} className="modal" aria-label={label} onCancel={event=>{
   event.preventDefault();
   onDismiss();
 }}>{children}</dialog>;
}
function Stat({label,value,foot}:{label:string;value:number;foot:string}){return <section className="stat"><span>{label}</span><strong>{value}<small>건</small></strong><p>{foot}</p></section>}
function Select({label,value,values,onChange}:{label:string;value:string;values:string[];onChange:(v:string)=>void}){return <label className="select-label">{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{values.map(v=><option key={v}>{v}</option>)}</select></label>}
