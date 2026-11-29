const { prisma } = require('../config/db');
const { success, error } = require('../utils/response');
const { parseForCountry, storedIdentity, matchingUsers, aliases } = require('../utils/phoneIdentity');

async function updateStudentProfile(req,res,next) {
  try {
    const body=req.body||{};
    const hasName=Object.prototype.hasOwnProperty.call(body,'name');
    const hasPhone=Object.prototype.hasOwnProperty.call(body,'phone');
    if(!hasName&&!hasPhone) return error(res,400,'Enter a name or phone number.');
    const name=hasName&&typeof body.name==='string'?body.name.trim().replace(/\s+/g,' '):null;
    if(hasName&&(!name||name.length>120||/[\x00-\x1f\x7f]/.test(name))) return error(res,400,'Enter a valid student name (1–120 characters).');
    const result=await prisma.$transaction(async tx=>{
      const student=await tx.user.findFirst({where:{id:req.params.id,role:'STUDENT'},include:{international_profile:true}});
      if(!student) return {status:404,message:'Student not found.'};
      const data={};
      if(hasName) data.name=name;
      if(hasPhone) {
        const country=student.international_profile?.country_code||'IN';
        const raw=typeof body.phone==='string'?body.phone.trim():'';
        // Admin enters a full number with + for foreign accounts (UI supplies that format).
        const identity=parseForCountry(raw,country,{stored:false});
        if(!identity) return {status:400,message:'Enter a valid phone for the student’s existing country. Use +country code for a full international number.'};
        const matches=await matchingUsers(tx,identity);
        if(matches.some(u=>u.id!==student.id)) return {status:409,message:'This phone number belongs to another account.'};
        data.phone=identity.storage;
        const old=storedIdentity(student);
        if(old?.full!==identity.full) {
          const keys=[...new Set([student.phone,...(old?aliases(old):[]),...aliases(identity)])];
          await tx.otpVerification.deleteMany({where:{purpose:'PASSWORD_RESET',phone:{in:keys}}});
          const tables=await tx.$queryRaw`SELECT to_regclass('public.dct_whatsapp_consent')::text AS name`;
          if(tables[0]?.name) await tx.$executeRaw`UPDATE public.dct_whatsapp_consent SET revoked_at=NOW() WHERE student_id=${student.id} AND revoked_at IS NULL`;
          // The administrator verifies ownership. Preserve the existing account verification flag.
        }
      }
      const updated=await tx.user.update({where:{id:student.id},data,select:{id:true,name:true,phone:true,email:true,role:true,is_active:true}});
      return {student:updated};
    },{isolationLevel:'Serializable'});
    if(result.status) return error(res,result.status,result.message);
    return success(res,200,'Student details updated.',result.student);
  } catch(e) {
    if(e.code==='P2002'||e.code==='P2034') return error(res,409,'Phone already in use or another update occurred. Refresh and retry.');
    return next(e);
  }
}
module.exports={updateStudentProfile};
