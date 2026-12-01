import {useEffect,useState,useRef} from "react";
import {api} from "../../services/api.js";
export default function BatchWhatsAppModal({batch,onClose}){
 const path="/admin/batches/"+encodeURIComponent(batch.id)+"/whatsapp-update";
 const [preview,setPreview]=useState(null),[report,setReport]=useState(null),[busy,setBusy]=useState(true),[sending,setSending]=useState(false),[err,setErr]=useState(""),[confirmed,setConfirmed]=useState(false),[finished,setFinished]=useState(false);
 const runId=useRef(crypto.randomUUID()),lock=useRef(false);
 const load=async()=>{setBusy(true);setErr("");try{const [p,r]=await Promise.all([api.get(path+"/preview","admin"),api.get(path+"/latest","admin")]);setPreview(p.data);setReport(r.data||null);}catch(e){setErr(e.message||"Could not check recipients.");}finally{setBusy(false);}};
 useEffect(()=>{load()},[path]);
 const send=async()=>{
  if(lock.current||!preview?.enabled||!preview.selected||!confirmed||finished)return;
  if(!window.confirm("Send "+preview.selected+" WhatsApp message(s) using the current AiSensy flow?"))return;
  lock.current=true;setSending(true);setErr("");
  try{const r=await api.post(path+"/send",{run_id:runId.current,signature:preview.signature},"admin");setReport(r.data);setFinished(true);}
  catch(e){setErr((e.message||"Send outcome uncertain.")+" Check the latest report before any new send.");setFinished(true);try{const r=await api.get(path+"/latest","admin");setReport(r.data||null)}catch(_){}}
  finally{lock.current=false;setSending(false);}
 };
 return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><section role="dialog" aria-modal="true" aria-label="Send WhatsApp update" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
 <h2 className="text-xl font-black text-gray-900">Send WhatsApp Update</h2><p className="mt-1 text-sm text-gray-600">{batch.name}</p>
 <p className="mt-3 text-sm">Edit and publish your actual reply message in AiSensy Flow Builder first. This button only triggers the approved WhatsApp campaign.</p>
 {err&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
 {busy?<p className="mt-4 text-sm">Checking recipients…</p>:preview&&<div className="mt-4 space-y-3"><div className="rounded-xl bg-gray-50 p-3 text-sm"><p><strong>{preview.selected}</strong> recipients will be targeted · {preview.eligible}/{preview.total} have eligible WhatsApp consent</p><p className="mt-1 text-gray-600">Mode: {preview.mode.toUpperCase()} · {preview.campaign}</p>{!preview.enabled&&<p className="mt-1 font-bold text-red-700">Sending is disabled or not configured on Render.</p>}{preview.mode==="test"&&<p className="mt-1 text-blue-700">Only the configured test number can receive this send.</p>}<details className="mt-2"><summary>View recipients and exclusions</summary><div className="mt-2 max-h-40 overflow-auto">{preview.students.map((s,i)=><p key={i}>{s.name} — {s.selected?"Selected":s.status==="ELIGIBLE"?"Not selected in current mode":s.status}</p>)}</div></details></div>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={sending||finished} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I have updated and published the AiSensy reply flow and verified this audience.</span></label>
 <button type="button" disabled={sending||finished||!preview.enabled||!preview.selected||preview.selected>100||!confirmed} onClick={send} className="w-full rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{sending?"Submitting messages…":finished?"Send attempt finished":"Send WhatsApp Update ("+preview.selected+")"}</button>{preview.selected>100&&<p className="text-xs text-red-700">This version supports up to 100 recipients per send.</p>}</div>}
 {report&&<div className="mt-4 rounded-xl border p-3 text-sm"><div className="flex justify-between gap-2"><strong>{finished?"Send result":"Latest send"}</strong><button type="button" disabled={sending} className="text-blue-700 underline" onClick={async()=>{try{const r=await api.get(path+"/latest","admin");setReport(r.data||null)}catch(e){setErr(e.message)}}}>Refresh</button></div><p>{report.accepted}/{report.total} API accepted · {report.needs_review} need review · {report.skipped} skipped</p><p className="text-xs text-gray-500">API accepted is not WhatsApp delivered or read.</p><details className="mt-2"><summary>Individual send results</summary><div className="mt-2 max-h-40 overflow-auto">{report.students.map((s,i)=><p key={i}>{s.student_name} — {s.status}{s.reason?" · "+s.reason:""}</p>)}</div></details></div>}
 <button type="button" disabled={sending} onClick={onClose} className="mt-4 w-full rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50">Close</button></section></div>
}
