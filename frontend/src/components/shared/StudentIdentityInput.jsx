import { COUNTRIES } from "./studentPhone.mjs";
export { loginIdentifier } from "./studentPhone.mjs";

export default function StudentIdentityInput({value,onChange,country,onCountryChange,disabled=false}) {
 const isEmail=value.includes('@');
 return <div>
  <label htmlFor="dct-student-identity" className="block text-sm font-semibold text-dct-dark mb-1.5">Email or mobile number</label>
  <div className="flex gap-2">
   {!isEmail&&<select name="country" aria-label="Country calling code" title="Country calling code" value={country} onChange={e=>onCountryChange(e.target.value)} disabled={disabled} className="w-[105px] shrink-0 rounded-xl border border-gray-200 bg-white px-2 text-sm text-dct-dark">
    {COUNTRIES.map(([code,name,dial])=><option key={code} value={code}>{code} {dial} — {name}</option>)}
   </select>}
   <input id="dct-student-identity" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)} placeholder="Mobile number or email" className="min-w-0 flex-1 h-12 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
  </div>
  <p className="mt-1.5 text-xs text-gray-500">Use your registered number or email. India is selected by default. Spaces and hyphens are accepted.</p>
 </div>;
}
