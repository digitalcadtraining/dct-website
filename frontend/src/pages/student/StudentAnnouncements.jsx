import {useEffect,useState} from "react";
import {useParams,useNavigate} from "react-router-dom";
import AppShell from "../../components/layout/AppShell.jsx";
import {PageWrapper} from "../../components/ui/index.jsx";
import {api} from "../../services/api.js";
const base="/announcements/student";
export default function StudentAnnouncements(){
 const {id}=useParams(),navigate=useNavigate();
 const [rows,setRows]=useState([]),[detail,setDetail]=useState(null),[err,setErr]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;setLoading(true);setErr("");setDetail(null);
 (id?api.post(base+"/"+encodeURIComponent(id)+"/open",{},"student"):api.get(base,"student")).then(r=>{if(active){if(id)setDetail(r.data);else setRows(r.data||[])}}).catch(e=>{if(active)setErr(e.message)}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[id]);
 const ack=async()=>{setBusy(true);setErr("");try{const r=await api.post(base+"/"+encodeURIComponent(id)+"/ack",{},"student");setDetail(d=>d?.id===id?{...d,acknowledged_at:r.data.acknowledged_at}:d)}catch(e){setErr(e.message)}finally{setBusy(false)}};
 return <AppShell><PageWrapper><h1 className="mb-1 text-2xl font-black text-dct-dark">Batch Announcements</h1><p className="mb-5 text-sm text-gray-600">Official training updates from DCT.</p>{err&&<p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-red-700">{err}</p>}{id&&<button className="mb-4 text-sm font-bold text-dct-primary" onClick={()=>navigate("/student/announcements")}>← All announcements</button>}{loading?<p>Loading announcements…</p>:id?detail&&<article className="rounded-2xl border bg-white p-5 shadow-sm"><p className="text-xs text-gray-500">{detail.batch_name} · {new Date(detail.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p><h2 className="my-3 text-xl font-black">{detail.title}</h2><p className="whitespace-pre-wrap break-words text-sm leading-7">{detail.body}</p><button disabled={busy||Boolean(detail.acknowledged_at)} className="mt-5 rounded-xl bg-dct-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-60" onClick={ack}>{detail.acknowledged_at?"✓ Acknowledged":busy?"Saving…":"I have read and understood"}</button></article>:<div className="space-y-3">{rows.length===0&&!err&&<p className="rounded-xl bg-white p-4 text-sm">No announcements yet.</p>}{rows.map(a=><button key={a.id} onClick={()=>navigate("/student/announcements/"+encodeURIComponent(a.id))} className="w-full rounded-2xl border bg-white p-4 text-left shadow-sm"><p className="text-xs text-gray-500">{a.batch_name} · {new Date(a.created_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</p><p className="mt-2 font-black">{a.title}</p><p className="mt-1 text-sm text-dct-primary">{a.acknowledged_at?"✓ Acknowledged":a.opened_at?"Awaiting acknowledgment":"New update"}</p></button>)}</div>}</PageWrapper></AppShell>
}
