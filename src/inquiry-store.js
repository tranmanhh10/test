import { cmsIdentity } from './cms-http.js';

export async function inquiryTestUser(request, env) {
  if (env.INQUIRY_MODE !== 'staging' || !env.DB || !env.INQUIRY_RECEIPT_SECRET || env.INQUIRY_RECEIPT_SECRET.length < 32) return null;
  const user = cmsIdentity(request);
  if (!user) return null;
  const row = await env.DB.prepare("SELECT user_id FROM memberships WHERE user_id=? AND role='admin'").bind(user).first();
  return row?.user_id ?? null;
}

export async function insertTestInquiry(db, fields, submissionKey, fingerprint, rateSubject, locale, user) {
  const id = crypto.randomUUID();
  const { service, name, email, phone, message } = fields;
  const [, found] = await db.batch([
    db.prepare(`INSERT INTO inquiries (id,submission_key,fingerprint,rate_subject,locale,service_id,name,email,phone,message)
      SELECT ?,?,?,?,?,?,?,?,?,?
      WHERE EXISTS (SELECT 1 FROM memberships WHERE user_id=? AND role='admin')
      AND (SELECT count(*) FROM inquiries WHERE rate_subject=? AND created_at>=datetime('now','-10 minutes'))<8
      ON CONFLICT(submission_key) DO NOTHING`).bind(id, submissionKey, fingerprint, rateSubject, locale, service || null, name, email, phone || null, message, user, rateSubject),
    db.prepare(`SELECT fingerprint FROM inquiries WHERE submission_key=? AND rate_subject=?
      AND EXISTS (SELECT 1 FROM memberships WHERE user_id=? AND role='admin')`).bind(submissionKey, rateSubject, user)
  ]);
  const existing = found.results[0];
  if (!existing) return 'rate-limited';
  return existing.fingerprint === fingerprint ? 'accepted' : 'conflict';
}
