// Produces a public snapshot from explicitly selected workspace fields.
export const project = (j,u,r,s,f)=>{
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
const cleanUrl=value=>{
 const m=typeof value==='string'&&value.match(/^(https:\/\/[a-z0-9.-]+\/[^?#\s]*)(?:\?([^#\s]*))?/i);
 if(!m)return null;
 const [,base,q]=m;
 const keys=/^https:\/\/[^/]*\.saramin\.co\.kr\//i.test(base)?['rec_idx']:/^https:\/\/[^/]*\.work24\.go\.kr\//i.test(base)?['infoTypeCd','infoTypeGroup','wantedAuthNo']:[];
 const parts=(q??'').split('&').filter(p=>keys.some(k=>p.startsWith(k+'='))&&/^[A-Za-z_]+=[A-Za-z0-9_]+$/.test(p));
 return base+(parts.length?'?'+parts.join('&'):'');
};
const jobs=j.map(source=>{
 const row=pick(source,f.jobs);
 row.url=cleanUrl(row.url);
 if(Array.isArray(row.sources))row.sources=row.sources.map(x=>({label:x.label,url:cleanUrl(x.url)})).filter(x=>x.url);
 return row;
});
const ids=new Set(jobs.map(x=>x.id));
const userJobs=Object.fromEntries(Object.entries(u.jobs).filter(([id])=>ids.has(id)).map(([id,value])=>{
 const entry=pick(value,f.userJobs);
 if(Array.isArray(entry.applicationHistory))entry.applicationHistory=entry.applicationHistory.map(h=>pick(h,f.history));
 return [id,entry];
}));
const rankings=Object.fromEntries(Object.entries(r).filter(([id])=>ids.has(id)).map(([id,value])=>[id,pick(value,f.rankings)]));
const scans=s.map(row=>pick(row,f.scans));
const profile=pick(u.profile,f.profile);
const snapshot={schemaVersion:1,workspace:{jobs,user:{jobs:userJobs,profile,tasks:u.tasks.map(t=>pick(t,f.tasks)),settings:{}},rankings,scans,exclusions:[]}};
const content=JSON.stringify(snapshot,null,2)+"\n";
const sensitive=/(?:github_pat_[\w]{20,}|gh[pousr]_[\w]{20,}|sk-(?:proj-)?[\w-]{20,}|AKIA[A-Z0-9]{16}|-----BEGIN [^-]*PRIVATE KEY-----|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|01[016789][ -]?\d{3,4}[ -]?\d{4})/;
if(sensitive.test(content))throw Error("Public snapshot contains credential or contact information");
return content;
};
