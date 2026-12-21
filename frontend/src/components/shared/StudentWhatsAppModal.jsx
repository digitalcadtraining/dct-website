import {useEffect,useState} from 'react';
import {adminApi} from '../../services/api.js';
const labels={ACTIVE:'Activated',NOT_ACTIVATED:'Not activated',STOPPED:'Stopped — fresh student YES required',NUMBER_CHANGED:'Number changed — verify fresh permission',NUMBER_HOLD:'Invalid or unsupported number — on hold',NUMBER_CONFLICT:'Number linked to another account'};
const sources=[['WHATSAPP_REPLY','Student WhatsApp reply'],['ADMISSION_CONVERSATION','Admission conversation'],['SIGNED_CONSENT','Written consent'],['PHONE_CONVERSATION','Phone conversation']];
export default function StudentWhatsAppModal({student,onClose}){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[msg,setMsg]=useState('');
 const [permission,setPermission]=useState(''),[source,setSource]=useState('');
 const load=async()=>{setLoading(true);setErr('');setPermission('');setSource('');try{const r=await adminApi.studentWhatsApp(student.id);setData(r.data);}catch(e){setErr(e.message||'Could not load WhatsApp status.');}finally{setLoading(false);}};
 useEffect(()=>{let active=true;adminApi.studentWhatsApp(student.id).then(r=>{if(active)setData(r.data);}).catch(e=>{if(active)setErr(e.message||'Could not load WhatsApp status.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[student.id]);
 async function submit(action){
   if(busy||!data)return;
   if(action==='activate'&&(!data.can_activate||permission!=='recurring'||!source))return;
   if(action==='queue'&&(!data.can_queue||permission!=='invitation'||!source))return;
   if(action==='deactivate'&&(!data.can_deactivate||!window.confirm('Stop WhatsApp updates and cancel any pending invitation for this student?')))return;
   setBusy(true);setErr('');setMsg('');
   try{const r=await adminApi.updateStudentWhatsApp(student.id,{action,destination:data.destination,permission_verified:action!=='deactivate',permission_source:source});setData(r.data);setMsg(r.message);setPermission('');setSource('');}
   catch(e){setErr(e.message||'Could not update WhatsApp status.');}finally{setBusy(false);}
 }
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={()=>!busy&&onClose()}>
  <section role="dialog" aria-modal="true" aria-labelledby="student-wa-title" onClick={e=>e.stopPropagation()} className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
   <h2 id="student-wa-title" className="text-lg font-bold text-dct-dark">WhatsApp Updates</h2>
   <p className="mt-1 text-sm text-gray-600">{student.name}</p>
   {loading?<p className="mt-4 text-sm text-gray-500">Checking live status…</p>:data&&<>
     <div className="mt-4 space-y-2 rounded-xl bg-gray-50 p-3 text-sm">
       <div className="flex justify-between gap-3"><span>Registered number</span><strong>{data.destination||data.registered_phone||'Unavailable'}</strong></div>
       <div className="flex justify-between gap-3"><span>Country</span><strong>{data.country_code||'IN'}</strong></div>
       <div className="flex justify-between gap-3"><span>Updates</span><strong className={data.status==='ACTIVE'?'text-green-700':'text-amber-700'}>{labels[data.status]||data.status}</strong></div>
       <div className="flex justify-between gap-3"><span>Eligible paid enrollment</span><strong>{data.eligible?'Eligible':'Not eligible'}</strong></div>
       <div className="flex justify-between gap-3"><span>Invitation</span><strong>{data.invitation_status||'Not queued'}</strong></div>
       {data.consented_at&&<div className="text-xs text-gray-500">Last consent: {new Date(data.consented_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</div>}
     </div>
     {data.status==='NUMBER_HOLD'&&<p className="mt-3 text-xs text-amber-700">Check the registered phone and country profile. The number must match the supported country and use a valid international format.</p>}
     {data.status==='STOPPED'&&<p className="mt-3 text-xs text-amber-700">Respect the previous opt-out. The student must activate again through their own YES response.</p>}
     {(data.can_activate||data.can_queue)&&<div className="mt-4 space-y-3 rounded-xl border border-gray-200 p-3 text-sm">
       <p className="font-semibold">Verify permission for this exact number</p>
       {data.can_activate&&<label className="flex gap-2 items-start"><input type="radio" name="wa-permission" checked={permission==='recurring'} onChange={()=>{setPermission('recurring');setSource('');}}/><span>Student explicitly agreed to recurring DCT WhatsApp training updates.</span></label>}
       {data.can_queue&&<label className="flex gap-2 items-start"><input type="radio" name="wa-permission" checked={permission==='invitation'} onChange={()=>{setPermission('invitation');setSource('');}}/><span>Student agreed only to receive one invitation. They must click YES later.</span></label>}
       {permission&&<label className="block text-xs font-semibold">Permission source<select value={source} onChange={e=>setSource(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-2 text-sm"><option value="">Select source</option>{sources.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
       {data.can_activate&&<button type="button" disabled={busy||permission!=='recurring'||!source} onClick={()=>submit('activate')} className="w-full rounded-xl bg-green-700 px-3 py-3 font-bold text-white disabled:opacity-50">Activate WhatsApp Updates</button>}
       {data.can_queue&&<button type="button" disabled={busy||permission!=='invitation'||!source} onClick={()=>submit('queue')} className="w-full rounded-xl border border-dct-primary px-3 py-3 font-bold text-dct-primary disabled:opacity-50">Queue One-time Invitation</button>}
     </div>}
     {data.can_deactivate&&<button type="button" disabled={busy} onClick={()=>submit('deactivate')} className="mt-3 w-full rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Deactivate Updates / Cancel Invitation</button>}
     <p className="mt-3 text-xs text-gray-500">Activation saves permission; eligible onboarding messages and countdowns use their respective schedules. Queueing does not send instantly. No login, batch or payment records are changed.</p>
   </>}
   {err&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
   {msg&&<p role="status" className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">{msg}</p>}
   <div className="mt-4 flex justify-end gap-2"><button type="button" disabled={busy||loading} onClick={load} className="rounded-lg border px-3 py-2 text-sm">Refresh</button><button type="button" disabled={busy} onClick={onClose} className="rounded-lg bg-gray-100 px-3 py-2 text-sm">Close</button></div>
  </section>
 </div>;
}

