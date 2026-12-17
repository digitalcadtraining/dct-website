import { useState } from "react";
import { adminApi } from "../../services/api.js";

const money = (v) => "₹" + Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (v) => v ? new Date(v).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }) : "—";
const btn = "rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-40";

export default function MonthlyFinanceReport({ onClose }) {
  const [month, setMonth] = useState(() => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function load(page = 1, scope = "monthly") {
    if (loading || !month) return;
    setLoading(true);
    setErr("");
    try {
      const res = await adminApi.monthlyFinance(month, page, scope);
      if (!res?.data || res.data.month !== month) throw new Error("Could not load the selected month.");
      setReport(res.data);
    } catch (e) {
      setErr(e.message || "Could not load finance report.");
    } finally {
      setLoading(false);
    }
  }

  const s = report?.summary || {};
  return (
    <section className="mb-8 rounded-3xl bg-white border border-gray-100 p-5 shadow-sm">
      <div className="flex justify-between gap-3 items-start">
        <div>
          <h2 className="text-xl font-bold text-dct-dark">Monthly Finance Report</h2>
          <p className="text-sm text-gray-500">Collections and outstanding installments</p>
        </div>
        <button type="button" className={btn} onClick={onClose}>Close</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 my-5">
        <label className="text-sm font-bold" htmlFor="finance-month">Select month</label>
        <input id="finance-month" type="month" value={month} disabled={loading}
          onChange={(e) => { setMonth(e.target.value); setReport(null); setErr(""); }}
          className="border rounded-xl px-3 py-2" />
        <button type="button" disabled={loading || !month} onClick={() => load()}
          className="bg-dct-primary text-white font-bold rounded-xl px-5 py-2 disabled:opacity-50">
          {loading ? "Loading…" : "Load Report"}
        </button>
      </div>
      {err && <p role="alert" className="text-red-600 mb-3">{err}</p>}
      {!report && !loading && <p className="text-sm text-gray-500">No report data is requested until you click Load Report.</p>}
      {report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
            {[
              ["Registration recorded", s.registration_recorded],
              ["EMI collected", s.emi_received],
              ["EMI scheduled", s.emi_scheduled],
              ["Pending this month", s.pending_emi],
              ["Previous overdue", s.previous_overdue],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-gray-50 border p-4">
                <p className="text-sm text-gray-500">{label}</p>
                <p className="text-xl font-bold mt-2">{money(value)}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mb-4">
            Registration is grouped by enrollment month, not verified payment date.
            EMI collections use recorded paid dates. Pending balances reflect current records,
            not historical month-end snapshots. Disabled students are included and marked below.
            Older registration amounts may be estimated or missing.
          </p>
          {(s.registration_missing_count > 0 || s.paid_missing_date > 0) && (
            <p className="text-sm text-amber-700 mb-4">
              Missing registration amounts: {s.registration_missing_count}. Paid EMIs without paid dates (due in selected month): {s.paid_missing_date}. Reconciliation required.
            </p>
          )}
          <div className="flex flex-wrap gap-2 mb-4">
            {[["monthly", "Pending this month"], ["previous", "Previous overdue"]].map(([key, label]) => (
              <button key={key} type="button" disabled={loading} aria-pressed={report.scope === key}
                onClick={() => load(1, key)}
                className={btn + (report.scope === key ? " bg-dct-primary text-white" : " bg-gray-100 text-gray-700")}>
                {label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50"><tr>
                {["Student", "Phone", "Batch", "EMI", "Due date", "Pending", "Status"].map(h => <th key={h} scope="col" className="p-3 whitespace-nowrap">{h}</th>)}
              </tr></thead>
              <tbody>
                {report.pending.map(item => (
                  <tr key={item.id} className="border-b">
                    <td className="p-3 font-semibold">{item.name}{!item.is_active && <span className="block text-xs text-gray-500">Disabled</span>}</td>
                    <td className="p-3"><a className="underline" href={"tel:" + item.phone}>{item.phone}</a></td>
                    <td className="p-3">{item.batch}</td>
                    <td className="p-3">{item.label}</td>
                    <td className="p-3">{date(item.due_date)}</td>
                    <td className="p-3 font-bold">{money(item.amount)}</td>
                    <td className={"p-3 font-bold " + (item.overdue ? "text-red-600" : "text-amber-600")}>{item.overdue ? "Overdue" : "Upcoming"}</td>
                  </tr>
                ))}
                {!report.pending.length && <tr><td colSpan={7} className="p-6 text-center text-gray-500">No pending installments in this selection.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between mt-4 gap-3">
            <button type="button" className={btn} disabled={loading || report.page <= 1} onClick={() => load(report.page - 1, report.scope)}>Previous</button>
            <span className="text-sm">Page {report.page} of {report.total_pages} · {report.total_records} installments</span>
            <button type="button" className={btn} disabled={loading || report.page >= report.total_pages} onClick={() => load(report.page + 1, report.scope)}>Next</button>
          </div>
        </>
      )}
    </section>
  );
}
