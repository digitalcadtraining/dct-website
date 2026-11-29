import { useState } from 'react';
import { adminApi } from '../../services/api.js';
export default function EditStudentProfileModal({student,onClose,onSaved}) {
 const foreign=Boolean(student.international_profile);
 const initialPhone=foreign&&!String(student.phone).startsWith('+')?'+'+student.phone:student.phone||'';
 const [name,setName]=useState(student.name||'');
 const [phone,setPhone]=useState(initialPhone);
 const [busy,setBusy]=useState(false);
 const [err,setErr]=useState('');
 async function submit(e) {
  e.preventDefault(); setErr('');
  if(!name.trim()||!phone.trim()) return setErr('Name and phone number are required.');
  const changed=phone.trim()!==String(initialPhone).trim();
  if(changed&&foreign&&!phone.trim().startsWith('+')) return setErr('Enter the full international number starting with +.');
  if(changed&&!window.confirm('Confirm you have verified that this new number belongs to this student. They will need to activate WhatsApp updates again if their number changes.')) return;
  setBusy(true);
  try {await adminApi.updateStudentProfile(student.id,{name:name.trim(),...(changed?{phone:phone.trim()}: {})}); await onSaved();}
  catch(e){setErr(e.message||'Could not update student.');}finally{setBusy(false);}
 }
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={()=>!busy&&onClose()}>
  <form role="dialog" aria-modal="true" aria-labelledby="edit-student-title" onClick={e=>e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
   <h2 id="edit-student-title" className="text-lg font-bold text-dct-dark">Edit student details</h2>
   <p className="mt-1 text-xs text-gray-500">Only name and mobile number can be changed here.</p>
   <label className="mt-4 block text-sm font-semibold">Student name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3"/></label>
   <label className="mt-4 block text-sm font-semibold">Mobile number ({foreign?student.international_profile.dial_code:'+91'})<input required type="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-gray-200 px-3"/></label>
   <p className="mt-2 text-xs text-gray-500">Verify ownership before changing the number. Email, password, course, payments and batch remain unchanged.</p>
   {err&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
   <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="rounded-xl border px-4 py-2 text-sm">Cancel</button><button disabled={busy} type="submit" className="rounded-xl bg-dct-primary px-4 py-2 text-sm font-bold text-white">{busy?'Saving…':'Save changes'}</button></div>
  </form>
 </div>;
}
