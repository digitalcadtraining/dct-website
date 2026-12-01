import {useEffect,useState} from "react";
import AppShell from "../../components/layout/AppShell.jsx";
import {PageWrapper} from "../../components/ui/index.jsx";
import {api} from "../../services/api.js";
const base="/announcements/admin";
const date=v=>v?new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}):"—";
const btn="rounded-xl bg-dct-primary px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
export default function AdminAnnouncements(){
 const [batches,setBatches]=useState([]),[history,setHistory]=useState([]),[batch,setBatch]=useState(""),[title,setTitle]=useState(""),[body,setBody]=useState(""),[preview,setPreview]=useState(null),[report,setReport]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState(""),[notice,setNotice]=useState(""),[requestId,setRequestId]=useState(()=>crypto.randomUUID());
 const refresh=async()=>{const r=await api.get(base+"/history","admin");setHistory(r.data||[])};
 useEffect(()=>{Promise.all([api.get(base+"/batches","admin"),api.get(base+"/history","admin")]).then(([b,h])=>{setBatches(b.data||[]);setHistory(h.data||[])}).catch(e=>setErr(e.message))},[]);
 const action=async f=>{setBusy(true);setErr("");setNotice("");try{await f()}catch(e){setErr(e.message||"Request failed.")}finally{setBusy(false)}};
 const resetDraft=()=>{setTitle("");setBody("");setPreview(null);setRequestId(crypto.randomUUID())};
 const publish=()=>action(async()=>{
 if(!preview||preview.batch_id!==batch||!title.trim()||!body.trim())return;
 if(!window.confirm("Publish this portal announcement to "+preview.total+" students? No WhatsApp messages will be sent."))return;
 const r=await api.post(base+"/publish",{id:requestId,batch_id:batch,title,body,expected_count:preview.total},"admin");
 resetDraft();setNotice("Published successfully. WhatsApp is not sent in this release.");await refresh();
 const detail=await api.get(base+"/history/"+encodeURIComponent(r.data.id),"admin");setReport(detail.data);
 });
 return <AppShell><PageWrapper>
 <div className="mb-6"><p className="text-xs font-bold uppercase tracking-widest text-dct-primary">DCT Smart Announcements</p><h1 className="text-2xl font-black text-dct-dark">Batch Announcements</h1><p className="text-sm text-gray-600">Publish an update to a batch and track student acknowledgments.</p></div>
 <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">Portal-only release. WhatsApp delivery is not enabled. No delivery or read statistics are inferred.</div>
 {err&&<p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}{notice&&<p role="status" className="mb-3 rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
 <div className="grid gap-5 lg:grid-cols-2">
 <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-black text-lg">New batch update</h2>
 <label className="block text-sm font-bold">Batch<select disabled={busy} value={batch} onChange={e=>{setBatch(e.target.value);setPreview(null);setRequestId(crypto.randomUUID())}} className="mt-1 w-full rounded-xl border p-3 font-normal"><option value="">Select batch</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name} · {b.course_name} · {b.status}</option>)}</select></label>
 <label className="block text-sm font-bold">Title<input disabled={busy} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
 <label className="block text-sm font-bold">Announcement<textarea disabled={busy} rows={6} maxLength={4000} value={body} onChange={e=>setBody(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
 <button className="rounded-xl border px-4 py-2 text-sm font-bold" disabled={!batch||busy} onClick={()=>action(async()=>{setPreview(null);const r=await api.get(base+"/batches/"+encodeURIComponent(batch)+"/preview","admin");setPreview(r.data)})}>Preview audience</button>
 {preview&&<div className="rounded-xl bg-gray-50 p-3 text-sm"><strong>{preview.total} eligible portal students</strong><p className="mt-1 text-gray-600">Active, verified students with paid enrollment.</p><details className="mt-2"><summary>View audience</summary><div className="max-h-40 overflow-auto">{preview.students.map(s=><p key={s.student_id}>{s.student_name}</p>)}</div></details></div>}
 <button className={btn+" w-full"} disabled={busy||!preview?.total||!title.trim()||!body.trim()} onClick={publish}>{busy?"Processing…":"Publish to batch dashboard"}</button>
 </section>
 <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-2"><h2 className="font-black text-lg">Announcement history</h2><button disabled={busy} className="text-sm font-bold text-dct-primary" onClick={()=>action(refresh)}>Refresh</button></div><div className="mt-3 max-h-96 space-y-2 overflow-auto">{history.length===0&&<p className="text-sm text-gray-500">No announcements yet.</p>}{history.map(a=><button key={a.id} disabled={busy} className="w-full rounded-xl border p-3 text-left hover:bg-blue-50" onClick={()=>action(async()=>{const r=await api.get(base+"/history/"+encodeURIComponent(a.id),"admin");setReport(r.data)})}><p className="font-bold">{a.title}</p><p className="text-xs text-gray-600">{a.batch_name} · {date(a.created_at)}</p><p className="mt-1 text-sm text-green-700">{a.acknowledged}/{a.total} acknowledged · {a.opened} opened</p></button>)}</div></section></div>
 {report&&<section className="mt-5 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black">{report.title}</h2><p className="text-xs text-gray-600">{report.batch_name} · {date(report.created_at)}</p></div><button className="text-sm font-bold text-dct-primary" disabled={busy} onClick={()=>action(async()=>{const r=await api.get(base+"/history/"+encodeURIComponent(report.id),"admin");setReport(r.data);await refresh()})}>Refresh report</button></div><p className="my-3 whitespace-pre-wrap break-words text-sm">{report.body}</p><div className="grid grid-cols-3 gap-2 text-center">{[[report.students.length,"Audience"],[report.students.filter(s=>s.opened_at).length,"Opened"],[report.students.filter(s=>s.acknowledged_at).length,"Acknowledged"]].map(([n,label])=><div key={label} className="rounded-xl bg-gray-50 p-3"><p className="text-xl font-black">{n}</p><p className="text-xs">{label}</p></div>)}</div><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Student</th><th className="p-2">Opened (IST)</th><th className="p-2">Acknowledged (IST)</th></tr></thead><tbody>{report.students.map(s=><tr key={s.student_id} className="border-b"><td className="p-2">{s.student_name}</td><td className="p-2">{date(s.opened_at)}</td><td className="p-2">{date(s.acknowledged_at)}</td></tr>)}</tbody></table></div></section>}
 </PageWrapper></AppShell>
}
