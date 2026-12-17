const { prisma } = require("../config/db");
const { success, error } = require("../utils/response");
const { monthBounds } = require("../utils/financeMonth");

const PAGE_SIZE = 50;
const sum = (result) => Number(result?._sum?.amount || 0);

async function monthlyFinance(req, res, next) {
  try {
    const month = req.query.month;
    const page = Number(req.query.page ?? 1);
    const scope = req.query.scope ?? "monthly";
    const bounds = monthBounds(month);
    if (!bounds || !Number.isInteger(page) || page < 1 || page > 10000 ||
        !["monthly", "previous"].includes(scope)) {
      return error(res, 400, "Select a valid month, page and report scope.");
    }
    const { start, end } = bounds;
    const now = new Date();
    const base = {
      enrollment: {
        student: { role: "STUDENT" },
        OR: [{ discount_code: null }, { discount_code: { not: "CAD_TOOL_ACCESS" } }],
      },
    };
    const unpaid = { ...base, status: { not: "PAID" }, paid_at: null };
    const monthly = { ...unpaid, due_date: { gte: start, lt: end } };
    const previous = { ...unpaid, due_date: { lt: new Date(Math.min(+start, +now)) } };
    const selected = scope === "previous" ? previous : monthly;
    const installments = prisma.enrollmentInstallment;

    // One consistent read snapshot; no financial data is written.
    const [registration, received, scheduled, pending, overdue, missingDate, count, rows] =
      await prisma.$transaction([
        prisma.$queryRaw`
          SELECT COALESCE(SUM(e.registration_amount), 0) AS amount,
                 COUNT(*) FILTER (WHERE e.registration_amount IS NULL)::int AS missing_count
          FROM enrollments e JOIN users u ON u.id = e.student_id
          WHERE u.role = 'STUDENT' AND e.payment_status = 'PAID'
            AND e.discount_code IS DISTINCT FROM 'CAD_TOOL_ACCESS'
            AND e.enrolled_at >= ${start} AND e.enrolled_at < ${end}
        `,
        installments.aggregate({ where: { ...base, paid_at: { gte: start, lt: end } }, _sum: { amount: true } }),
        installments.aggregate({ where: { ...base, due_date: { gte: start, lt: end } }, _sum: { amount: true } }),
        installments.aggregate({ where: monthly, _sum: { amount: true } }),
        installments.aggregate({ where: previous, _sum: { amount: true } }),
        installments.count({ where: { ...base, status: "PAID", paid_at: null, due_date: { gte: start, lt: end } } }),
        installments.count({ where: selected }),
        installments.findMany({
          where: selected, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
          orderBy: [{ due_date: "asc" }, { id: "asc" }],
          select: {
            id: true, label: true, amount: true, due_date: true,
            enrollment: { select: {
              student: { select: { id: true, name: true, phone: true, is_active: true } },
              batch: { select: { name: true } },
            } },
          },
        }),
      ], { isolationLevel: "RepeatableRead" });
    return success(res, 200, "Monthly finance report.", {
      month, scope, page, total_records: count, total_pages: Math.max(1, Math.ceil(count / PAGE_SIZE)),
      summary: {
        registration_recorded: Number(registration[0]?.amount || 0),
        registration_missing_count: Number(registration[0]?.missing_count || 0),
        emi_received: sum(received), emi_scheduled: sum(scheduled),
        pending_emi: sum(pending), previous_overdue: sum(overdue),
        paid_missing_date: missingDate,
      },
      pending: rows.map((item) => ({
        id: item.id, student_id: item.enrollment.student.id,
        name: item.enrollment.student.name, phone: item.enrollment.student.phone,
        is_active: item.enrollment.student.is_active, batch: item.enrollment.batch.name,
        label: item.label, amount: Number(item.amount), due_date: item.due_date,
        overdue: +new Date(item.due_date) < +now,
      })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { monthlyFinance };
