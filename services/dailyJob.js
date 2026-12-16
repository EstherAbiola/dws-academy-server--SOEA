import { Op } from "sequelize";
import User from "../models/User.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Programme from "../models/Programme.js";
import ProgrammeEnrollment from "../models/ProgrammeEnrollment.js";
import EmailLog from "../models/EmailLog.js";
import * as notify from "./notifications.js";
import {
  isOverdueForPause,
  pauseEnrolment,
  programmeSummary,
} from "./programmes.js";

/**
 * Runs once a day (see serverless.yml): payment reminders, overdue notices,
 * pausing access for missed payments, and "we miss you" nudges. Every email is
 * recorded in EmailLog first, so running the job twice in a day sends nothing twice.
 */

const DAY = 86400000;
const DUE_SOON_DAYS = 3;
const NUDGE_DAYS = [3, 7];
// Don't nudge people who have been away longer than this: they get no more emails.
const NUDGE_MAX_DAYS = 30;

async function once({ key, kind, user }, send) {
  const [, created] = await EmailLog.findOrCreate({
    where: { key },
    defaults: { key, kind, userId: user?.id || null, to: user?.email || "" },
  });
  if (!created) return false;
  await send();
  return true;
}

export async function runDailyJob(now = new Date()) {
  const counts = { dueSoon: 0, overdue: 0, paused: 0, nudges: 0 };
  const programmes = new Map(
    (await Programme.findAll()).map((p) => [p.id, p]),
  );

  const owing = await ProgrammeEnrollment.findAll({
    where: { status: "active", nextDueAt: { [Op.ne]: null } },
    include: [{ model: User }],
  });

  for (const pe of owing) {
    const programme = programmes.get(pe.programmeId);
    const user = pe.User;
    if (!programme || !user) continue;
    const due = new Date(pe.nextDueAt).getTime();
    const instalment = pe.instalmentsPaid + 1;

    if (isOverdueForPause(pe, now)) {
      await pauseEnrolment(pe, programme);
      const summary = await programmeSummary(pe, programme);
      await once({ key: `paused:${pe.id}:${instalment}`, kind: "paused", user }, async () => {
        await notify.programmePaused({ user, programme, summary });
        await notify.teamNote({
          subject: `Access paused: ${user.name}`,
          lines: [
            `${user.name} (${user.email}${pe.phone ? `, ${pe.phone}` : ""}) hasn't paid instalment ${instalment} of the ${programme.name}, which was due ${new Date(pe.nextDueAt).toDateString()}.`,
            `Their lessons are paused until it's paid. Paid so far: ₦${Number(pe.amountPaid).toLocaleString("en-NG")}.`,
          ],
        });
      });
      counts.paused += 1;
      continue;
    }

    if (now.getTime() >= due + DAY) {
      const sent = await once(
        { key: `overdue:${pe.id}:${instalment}`, kind: "overdue", user },
        async () => {
          const summary = await programmeSummary(pe, programme);
          await notify.programmeOverdue({ user, programme, summary });
        },
      );
      if (sent) counts.overdue += 1;
      continue;
    }

    if (due - now.getTime() <= DUE_SOON_DAYS * DAY) {
      const sent = await once(
        { key: `due-soon:${pe.id}:${instalment}`, kind: "due_soon", user },
        async () => {
          const summary = await programmeSummary(pe, programme);
          await notify.programmeDueSoon({ user, programme, pe, summary });
        },
      );
      if (sent) counts.dueSoon += 1;
    }
  }

  counts.nudges = await sendNudges(now);
  console.log(JSON.stringify({ scope: "daily_job", event: "done", ...counts }));
  return counts;
}

async function sendNudges(now) {
  // Learners with something unfinished that they can still open.
  const open = await Enrollment.findAll({
    where: { isCompleted: false, accessPaused: false },
    include: [
      {
        model: User,
        where: { role: "user", isBlocked: false, deactivatedAt: null },
        attributes: ["id", "name", "email", "lastActiveAt", "createdAt"],
      },
      { model: Course, attributes: ["id", "title"] },
    ],
    order: [["updatedAt", "DESC"]],
  });

  const byUser = new Map();
  for (const e of open) {
    if (!byUser.has(e.userId)) byUser.set(e.userId, { user: e.User, latest: e, joined: e.createdAt });
    const entry = byUser.get(e.userId);
    if (e.createdAt > entry.joined) entry.joined = e.createdAt;
  }

  let sent = 0;
  for (const { user, latest, joined } of byUser.values()) {
    const lastSeen = user.lastActiveAt || joined;
    if (!lastSeen) continue;
    const days = Math.floor((now.getTime() - new Date(lastSeen).getTime()) / DAY);
    if (days > NUDGE_MAX_DAYS) continue;
    const step = [...NUDGE_DAYS].reverse().find((d) => days >= d);
    if (!step) continue;
    const seenOn = new Date(lastSeen).toISOString().slice(0, 10);
    const didSend = await once(
      { key: `nudge-${step}:${user.id}:${seenOn}`, kind: `nudge_${step}`, user },
      () => notify.inactivityNudge({ user, days, course: latest.Course }),
    );
    if (didSend) sent += 1;
  }
  return sent;
}
