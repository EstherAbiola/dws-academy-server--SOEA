import express from "express";
import { plural } from "../utils/plural.js";
import crypto from "crypto";
import { Op } from "sequelize";
import User from "../models/User.js";
import Course from "../models/Course.js";
import Programme from "../models/Programme.js";
import ProgrammeEnrollment from "../models/ProgrammeEnrollment.js";
import ProgrammePayment from "../models/ProgrammePayment.js";
import {
  protect,
  adminOnly,
  strictAdminOnly,
  superAdminOnly,
} from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { verifyPaystackTransaction } from "../config/paystack.js";
import {
  INTAKES,
  MODULE_COUNT,
  adminEnrolLearner,
  creditProgrammePayment,
  ensureProgrammes,
  handleProgrammeCharge,
  notifyAfterPayment,
  pauseEnrolment,
  paystackPageUrl,
  programmeSummary,
  resumeEnrolment,
  startDashboardPayment,
  syncProgrammeAccess,
  updateAccessSettings,
  editProgrammeEnrolment,
} from "../services/programmes.js";
import { runDailyJob } from "../services/dailyJob.js";
import { ensureModuleQuizzes } from "../services/quizBank.js";
import * as notify from "../services/notifications.js";
import { addMonths } from "../services/programmes.js";

const router = express.Router();

const payLimiter = rateLimit({
  name: "programme-pay",
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: "Too many payment attempts. Wait a few minutes and try again.",
});

function publicProgramme(p) {
  return {
    slug: p.slug,
    name: p.name,
    durationMonths: p.durationMonths,
    price: p.price,
    instalmentCount: p.instalmentCount,
    instalmentAmount: p.instalmentAmount,
    payInFullUrl: paystackPageUrl(p.paystackPages.full),
    payMonthlyUrl: paystackPageUrl(p.paystackPages.instalment),
  };
}

// GET /api/programmes — the plans and their Paystack links, for the website.
router.get("/", async (_req, res, next) => {
  try {
    let programmes = await Programme.findAll({ where: { active: true }, order: [["price", "ASC"]] });
    if (!programmes.length) programmes = await ensureProgrammes();
    res.json({ programmes: programmes.map(publicProgramme), intakes: INTAKES });
  } catch (err) {
    next(err);
  }
});

// ── Learner ──────────────────────────────────────────────────────────────────

// GET /api/programmes/my — the signed-in learner's programme(s) and progress.
router.get("/my", protect, async (req, res, next) => {
  try {
    const enrolments = await ProgrammeEnrollment.findAll({
      where: { userId: req.user.id, status: { [Op.ne]: "cancelled" } },
      include: [{ model: Programme }],
      order: [["createdAt", "ASC"]],
    });
    const summaries = [];
    for (const pe of enrolments) summaries.push(await programmeSummary(pe, pe.Programme));
    res.json({ enrolments: summaries });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/my/:id/pay — { which: "next" | "balance" } → Paystack checkout.
router.post("/my/:id/pay", protect, payLimiter, async (req, res, next) => {
  try {
    const pe = await ProgrammeEnrollment.findOne({
      where: { id: req.params.id, userId: req.user.id },
      include: [{ model: Programme }],
    });
    if (!pe || pe.status === "cancelled") {
      return res.status(404).json({ error: "Programme not found" });
    }
    const user = await User.findByPk(req.user.id);
    const which = req.body?.which === "balance" ? "balance" : "next";
    const started = await startDashboardPayment({ pe, programme: pe.Programme, user, which });
    res.json(started);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// GET /api/programmes/verify/:reference — after Paystack sends the learner back.
router.get("/verify/:reference", protect, async (req, res, next) => {
  try {
    const payment = await ProgrammePayment.findOne({
      where: { reference: req.params.reference },
      include: [{ model: ProgrammeEnrollment }],
    });
    if (!payment || payment.ProgrammeEnrollment.userId !== req.user.id) {
      return res.status(404).json({ error: "Payment not found" });
    }
    if (payment.status !== "success") {
      const data = await verifyPaystackTransaction(payment.reference);
      if (data.status === "success") await handleProgrammeCharge(data);
    }
    await payment.reload();
    res.json({ status: payment.status, amount: payment.amount });
  } catch (err) {
    next(err);
  }
});

// ── Admin ────────────────────────────────────────────────────────────────────

function learnerRow(pe) {
  const programme = pe.Programme;
  return {
    id: pe.id,
    user: pe.User ? { id: pe.User.id, name: pe.User.name, email: pe.User.email } : null,
    phone: pe.phone,
    programme: programme ? { slug: programme.slug, name: programme.name, price: programme.price } : null,
    intake: pe.intake,
    paymentMode: pe.paymentMode,
    status: pe.status,
    amountPaid: Number(pe.amountPaid),
    instalmentsPaid: pe.instalmentsPaid,
    instalmentCount: programme?.instalmentCount,
    nextDueAt: pe.nextDueAt,
    source: pe.source,
    instalmentsGranted: pe.instalmentsGranted,
    manualBilling: pe.manualBilling,
    createdAt: pe.createdAt,
  };
}

// GET /api/programmes/admin/learners
router.get("/admin/learners", protect, adminOnly, async (_req, res, next) => {
  try {
    const rows = await ProgrammeEnrollment.findAll({
      include: [
        { model: User, attributes: ["id", "name", "email"] },
        { model: Programme },
      ],
      order: [["createdAt", "DESC"]],
    });
    const soon = Date.now() + 7 * 86400000;
    const live = rows.filter((r) => r.status !== "cancelled");
    res.json({
      learners: rows.map(learnerRow),
      stats: {
        total: live.length,
        paidInFull: live.filter((r) => r.status === "paid").length,
        dueThisWeek: live.filter(
          (r) => r.status === "active" && r.nextDueAt && new Date(r.nextDueAt).getTime() <= soon,
        ).length,
        paused: live.filter((r) => r.status === "paused").length,
        collected: live.reduce((sum, r) => sum + Number(r.amountPaid), 0),
      },
      programmes: (await Programme.findAll({ order: [["price", "ASC"]] })).map(publicProgramme),
      intakes: INTAKES,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/programmes/admin/learners/:id
router.get("/admin/learners/:id", protect, adminOnly, async (req, res, next) => {
  try {
    const pe = await ProgrammeEnrollment.findByPk(req.params.id, {
      include: [
        { model: User, attributes: ["id", "name", "email"] },
        { model: Programme },
        { model: ProgrammePayment },
      ],
      order: [[ProgrammePayment, "createdAt", "DESC"]],
    });
    if (!pe) return res.status(404).json({ error: "Not found" });
    res.json({
      learner: learnerRow(pe),
      summary: await programmeSummary(pe, pe.Programme),
      payments: pe.ProgrammePayments.map((p) => ({
        id: p.id,
        reference: p.reference,
        kind: p.kind,
        amount: p.amount,
        status: p.status,
        paidAt: p.paidAt,
        channel: p.channel,
        note: p.note,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/learners — enrol someone who paid before.
router.post("/admin/learners", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      programmeSlug,
      intake,
      amountPaid,
      paidAt,
      note,
      sendWelcome,
      instalmentsGranted,
      manualBilling,
    } = req.body || {};
    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }
    const result = await adminEnrolLearner({
      name,
      email,
      phone,
      programmeSlug,
      intake,
      amountPaid,
      paidAt,
      note,
      adminId: req.user.id,
      sendWelcome: sendWelcome !== false,
      instalmentsGranted,
      manualBilling,
    });
    res.status(201).json({
      message: `${result.user.name} is enrolled on the ${result.programme.name}.`,
      accountCreated: result.accountCreated,
      id: result.pe.id,
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

async function loadForAdmin(id) {
  const pe = await ProgrammeEnrollment.findByPk(id, {
    include: [{ model: Programme }, { model: User }],
  });
  return pe;
}

// POST /api/programmes/admin/learners/:id/payments — record a payment by hand.
router.post("/admin/learners/:id/payments", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe) return res.status(404).json({ error: "Not found" });
    const amount = Math.round(Number(req.body?.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Enter the amount received" });
    }
    const result = await creditProgrammePayment({
      pe,
      programme: pe.Programme,
      reference: `admin-${pe.id.slice(0, 8)}-${Date.now()}`,
      kind: "admin",
      amount,
      paidAt: req.body?.paidAt ? new Date(req.body.paidAt) : new Date(),
      recordedBy: req.user.id,
      note: String(req.body?.note || ""),
    });
    await notifyAfterPayment({ user: pe.User, programme: pe.Programme, result, amount });
    res.json({ message: "Payment recorded", learner: learnerRow({ ...result.pe.get(), User: pe.User, Programme: pe.Programme }) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/programmes/admin/learners/:id — correct programme, intake, phone, name, total paid.
router.patch("/admin/learners/:id", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe) return res.status(404).json({ error: "Not found" });
    const { programmeSlug, intake, phone, name, amountPaid } = req.body || {};
    const { programme } = await editProgrammeEnrolment(pe, {
      programmeSlug,
      intake,
      phone,
      name,
      amountPaid,
      adminId: req.user.id,
    });
    res.json({ message: `Saved. They are on the ${programme.name}.`, status: pe.status });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

// POST /api/programmes/admin/learners/:id/resend-welcome — sends the welcome email again,
// with the learner's current programme and payments (for example after an edit).
router.post("/admin/learners/:id/resend-welcome", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe || !pe.User) return res.status(404).json({ error: "Not found" });
    const summary = await programmeSummary(pe, pe.Programme);
    const sent = await notify.programmeWelcome({
      user: pe.User,
      programme: pe.Programme,
      pe,
      summary,
      amount: summary.amountPaid,
      // Someone who has never signed in still needs the "set your password" line.
      accountCreated: !pe.User.lastActiveAt,
    });
    if (sent?.failed) {
      return res.status(502).json({ error: `The email could not be sent: ${sent.message}` });
    }
    res.json({ message: `Welcome email sent again to ${pe.User.email}.` });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/programmes/admin/learners/:id/access — { instalmentsGranted, manualBilling }
router.patch("/admin/learners/:id/access", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe) return res.status(404).json({ error: "Not found" });
    const opened = await updateAccessSettings(pe, pe.Programme, {
      instalmentsGranted: req.body?.instalmentsGranted,
      manualBilling: req.body?.manualBilling,
    });
    res.json({ message: "Access updated", opened: opened.length, status: pe.status });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/learners/:id/resume — lift a pause (optionally extend).
router.post("/admin/learners/:id/resume", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe) return res.status(404).json({ error: "Not found" });
    const extendDays = Math.max(0, Math.min(60, Number(req.body?.extendDays) || 0));
    await resumeEnrolment(pe, pe.Programme, { extendDays });
    res.json({ message: "Access restored", status: pe.status });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/learners/:id/pause
router.post("/admin/learners/:id/pause", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const pe = await loadForAdmin(req.params.id);
    if (!pe) return res.status(404).json({ error: "Not found" });
    await pauseEnrolment(pe, pe.Programme);
    res.json({ message: "Access paused", status: pe.status });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/load-quizzes — add the end-of-module quizzes to any
// programme course that has none (after courses are tagged, for example).
router.post("/admin/load-quizzes", protect, strictAdminOnly, async (_req, res, next) => {
  try {
    const added = await ensureModuleQuizzes();
    res.json({ added, message: added.length ? `Added or updated ${plural(added.length, "quiz", "quizzes")}` : "Every module already has a quiz" });
  } catch (err) {
    next(err);
  }
});

// GET /api/programmes/admin/modules — every course and its programme module number.
router.get("/admin/modules", protect, adminOnly, async (_req, res, next) => {
  try {
    const courses = await Course.findAll({
      attributes: ["id", "title", "status", "programmeModule", "thumbnail"],
      order: [["title", "ASC"]],
    });
    res.json({ courses, moduleCount: MODULE_COUNT });
  } catch (err) {
    next(err);
  }
});

// PUT /api/programmes/admin/modules — { courseId, programmeModule: 1-11 | null }
router.put("/admin/modules", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const { courseId } = req.body || {};
    const raw = req.body?.programmeModule;
    const value = raw === null || raw === "" || raw === undefined ? null : Number(raw);
    if (value !== null && !(Number.isInteger(value) && value >= 1 && value <= MODULE_COUNT)) {
      return res.status(400).json({ error: `Choose a module from 1 to ${MODULE_COUNT}` });
    }
    const course = await Course.findByPk(courseId);
    if (!course) return res.status(404).json({ error: "Course not found" });
    await course.update({ programmeModule: value });

    // Give everyone already on a programme the course if their payments cover it.
    const enrolments = await ProgrammeEnrollment.findAll({
      where: { status: { [Op.ne]: "cancelled" } },
      include: [{ model: Programme }],
    });
    for (const pe of enrolments) await syncProgrammeAccess(pe, pe.Programme);

    res.json({ id: course.id, programmeModule: course.programmeModule });
  } catch (err) {
    next(err);
  }
});

/**
 * The key the daily GitHub Actions schedule sends. It is derived from JWT_SECRET,
 * which both the server and the workflow already have, so no new secret is needed
 * and the key never appears in the repository.
 */
export function dailyJobKey() {
  return crypto
    .createHash("sha256")
    .update(`${process.env.JWT_SECRET || ""}:soea-daily-job`)
    .digest("hex");
}

// POST /api/programmes/cron/daily — called once a day by .github/workflows/daily-job.yml
router.post("/cron/daily", async (req, res, next) => {
  try {
    const given = String(req.headers["x-daily-job-key"] || "");
    const expected = dailyJobKey();
    if (
      !process.env.JWT_SECRET ||
      given.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))
    ) {
      return res.status(401).json({ error: "Not allowed" });
    }
    res.json(await runDailyJob(new Date()));
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/test-emails — sends one of every email to the signed-in
// admin (and the team note to the team inbox), with sample details, so the team can
// see exactly what learners receive.
router.post("/admin/test-emails", protect, strictAdminOnly, async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, { attributes: ["id", "name", "email"] });
    const programme =
      (await Programme.findOne({ where: { slug: "professional-year" } })) ||
      (await ensureProgrammes()).find((p) => p.slug === "professional-year");
    const now = new Date();
    const pe = {
      id: "sample",
      userId: user.id,
      amountPaid: programme.instalmentAmount,
      instalmentsPaid: 1,
      instalmentsGranted: 0,
      status: "active",
      paymentMode: "instalment",
      intake: "Intake 1 · 19 January 2027",
      startedAt: now,
      nextDueAt: addMonths(now, 1),
    };
    const summary = await programmeSummary(pe, programme);
    const sample = { id: "sample-course", title: "The Eventpreneur" };
    const next = { id: "sample-next", title: "Business Strategy and Operations" };
    const results = {
      welcome: await notify.programmeWelcome({ user, programme, pe, summary, amount: programme.instalmentAmount, accountCreated: true }),
      paymentReceived: await notify.programmePaymentReceived({
        user,
        programme,
        pe,
        summary: { ...summary, amountPaid: programme.instalmentAmount * 2, nextAmountDue: programme.instalmentAmount },
        amount: programme.instalmentAmount,
        result: { newModules: [4, 5, 6, 7], fullyPaid: false, resumed: false },
      }),
      dueSoon: await notify.programmeDueSoon({ user, programme, pe, summary }),
      overdue: await notify.programmeOverdue({ user, programme, summary }),
      cardFailed: await notify.programmePaymentFailed({ user, programme, summary }),
      paused: await notify.programmePaused({ user, programme, summary }),
      courseEnrolled: await notify.courseEnrolled({ user, course: sample }),
      courseCompleted: await notify.courseCompleted({ user, course: sample, nextCourse: next }),
      nudge3: await notify.inactivityNudge({ user, days: 3, course: sample }),
      nudge7: await notify.inactivityNudge({ user, days: 7, course: sample }),
      finishSigningUp: await notify.finishSigningUp({ user, step: 1 }),
      finishCheckout: await notify.finishCheckout({ user, course: sample }),
      teamNote: await notify.teamNote({
        subject: `New programme enrolment: ${user.name} (test)`,
        intro: `This is a test sent by ${user.name}. Real team notes look like this.`,
        rows: [
          ["Name", user.name],
          ["Email", user.email],
          ["Programme", programme.name],
          ["This payment", `₦${programme.instalmentAmount.toLocaleString("en-NG")}`],
          ["Paid so far", `₦${programme.instalmentAmount.toLocaleString("en-NG")} of ₦${programme.price.toLocaleString("en-NG")}`],
          ["Next due", addMonths(new Date(), 1).toDateString()],
          ["Status", "Active"],
        ],
      }),
    };
    const failed = Object.entries(results)
      .filter(([, r]) => r?.failed)
      .map(([name, r]) => ({ name, message: r.message }));
    res.json({
      sentTo: user.email,
      teamInbox: (await import("../config/email.js")).TEAM_EMAIL(),
      total: Object.keys(results).length,
      failed,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/programmes/admin/run-daily — run the reminders job now (for testing).
router.post("/admin/run-daily", protect, superAdminOnly, async (_req, res, next) => {
  try {
    res.json(await runDailyJob(new Date()));
  } catch (err) {
    next(err);
  }
});

export default router;
