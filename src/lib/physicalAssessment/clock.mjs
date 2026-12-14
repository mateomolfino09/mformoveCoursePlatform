import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import PhysicalAssessmentMail from '../../models/physicalAssessmentMailModel.js';
import PhysicalAssessmentNotice from '../../models/physicalAssessmentNoticeModel.js';
import PhysicalAssessmentWindow from '../../models/physicalAssessmentWindowModel.js';

function shiftDate(value, milliseconds) {
  if (!value) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Date(date.getTime() - milliseconds);
}

export async function shiftAssessmentClock({ userId, productId, days }) {
  const amount = Math.min(400, Math.max(0, Math.round(Number(days) || 0)));
  const milliseconds = amount * 24 * 60 * 60 * 1000;
  const filter = { userId, productId };
  const [attempts, mails, notices, windows] = await Promise.all([
    PhysicalAssessment.find(filter),
    PhysicalAssessmentMail.find(filter),
    PhysicalAssessmentNotice.find(filter),
    PhysicalAssessmentWindow.find(filter),
  ]);
  for (const attempt of attempts) {
    attempt.startedAt = shiftDate(attempt.startedAt, milliseconds);
    attempt.completedAt = shiftDate(attempt.completedAt, milliseconds);
    await attempt.save();
  }
  for (const mail of mails) {
    mail.sentAt = shiftDate(mail.sentAt, milliseconds);
    mail.anchorAt = shiftDate(mail.anchorAt, milliseconds);
    await mail.save();
  }
  for (const notice of notices) {
    notice.activatedAt = shiftDate(notice.activatedAt, milliseconds);
    notice.dismissedAt = shiftDate(notice.dismissedAt, milliseconds);
    await notice.save();
  }
  for (const window of windows) {
    window.opensAt = shiftDate(window.opensAt, milliseconds);
    await window.save();
  }
  return { days: amount, attempts: attempts.length, mails: mails.length };
}
