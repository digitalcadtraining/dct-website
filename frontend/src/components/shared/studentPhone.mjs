export const COUNTRIES = [
 ['IN','India','+91'],['US','United States','+1'],['MX','Mexico','+52'],['MY','Malaysia','+60'],['CA','Canada','+1'],['GB','United Kingdom','+44'],['AU','Australia','+61'],['AE','United Arab Emirates','+971'],['SA','Saudi Arabia','+966'],['SG','Singapore','+65'],['DE','Germany','+49'],['FR','France','+33'],['ZA','South Africa','+27'],['NG','Nigeria','+234'],['PH','Philippines','+63'],['ID','Indonesia','+62'],['JP','Japan','+81'],['TH','Thailand','+66'],['BR','Brazil','+55'],['NZ','New Zealand','+64'],['QA','Qatar','+974'],
];
export function loginIdentifier(value,country) {
 const s=value.trim();
 if(s.includes('@')) {if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Error('Enter a valid email address.'); return s.toLowerCase();}
 const raw=s.replace(/[\s().\-–—]/g,'');
 if(!/^\+?\d{5,17}$/.test(raw)) throw new Error('Enter your registered mobile number or email.');
 if(raw.startsWith('+')) return raw;
 if(raw.startsWith('00')) return '+'+raw.slice(2);
 const dial=COUNTRIES.find(c=>c[0]===country)?.[2]||'+91';
 if(country==='IN') {
   if(/^91[6-9]\d{9}$/.test(raw)) return '+'+raw;
   const national=raw.replace(/^0(?=[6-9]\d{9}$)/,'');
   if(!/^[6-9]\d{9}$/.test(national)) throw new Error('Enter a 10-digit Indian mobile number or select your country.');
   return dial+national;
 }
 return dial+raw;
}
