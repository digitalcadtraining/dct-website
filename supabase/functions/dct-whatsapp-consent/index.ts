import { createClient } from "npm:@supabase/supabase-js@2";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") return json({ success: false, message: "Method not allowed" }, 405);
    const secret = Deno.env.get("DCT_CONSENT_SECRET");
    if (!secret || req.headers.get("x-dct-consent-secret") !== secret)
      return json({ success: false, message: "Unauthorized" }, 401);
    const body = await req.json();
    const action = String(body.action || "");
    if (!["test", "activate", "stop"].includes(action))
      return json({ success: false, message: "Invalid action" }, 400);
    const raw = typeof body.phone === "string" ? body.phone.trim().replace(/[\s().-]/g, "") : "";
    if (!/^\+?[0-9]{6,17}$/.test(raw)) return json({ success:false,message:"Invalid WhatsApp number" },400);
    if (action === "test") return json({ success:true,message:"AiSensy connection successful",consent_saved:false });
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth:{persistSession:false,autoRefreshToken:false} });
    const {data:students,error:lookupError} = await supabase.rpc("dct_whatsapp_lookup",{p_phone:raw,p_include_history:action === "stop"});
    if(lookupError) throw new Error("Student lookup failed");
    if(action === "stop") {
      const destinations = [...new Set((students??[]).map((s:{destination:string})=>s.destination))];
      if(destinations.length>1) return json({success:false,message:"Ambiguous number; contact DCT support"},409);
      if(destinations.length===1) {
        const {error} = await supabase.rpc("dct_onboarding_decline",{p_destination:destinations[0]});
        if(error) throw new Error("Unable to stop updates");
      }
      return json({success:true,message:"WhatsApp updates stopped"});
    }
    if(!students?.length) return json({success:false,message:"Registered student not found"},404);
    if(students.length!==1) return json({success:false,message:"Contact DCT support"},409);
    const student = students[0];
    const destination = student.destination;
    // Broader consent eligibility is controlled by the SQL rollout setting.
    // The separate mission/countdown eligibility is deliberately unchanged.
    const { data: eligible, error: eligibilityError } = await supabase.rpc("dct_student_onboarding_can_activate", { p_student_id: student.student_id });
    if (eligibilityError) throw new Error("Enrollment lookup failed");
    if (eligible !== true) return json({ success: false, message: "No eligible confirmed enrollment" }, 403);
    const { error: consentError } = await supabase.from("dct_whatsapp_consent").upsert({
      student_id: student.student_id, destination, consent_source: "AiSensy student activation message v1",
      consented_at: new Date().toISOString(), revoked_at: null,
    }, { onConflict: "student_id" });
    if (consentError) throw new Error("Consent could not be saved");
    // The database trigger queues eligible new-enrollment messages transactionally.
    return json({ success: true, message: "WhatsApp updates activated", consent_saved: true });
  } catch (error) {
    console.error("DCT consent error:", error instanceof Error ? error.message : "Unknown error");
    return json({ success: false, message: "Unable to process request" }, 500);
  }
});
