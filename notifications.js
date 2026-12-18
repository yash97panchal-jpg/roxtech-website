/** Notify the business mailbox only after a new submission has been stored. */
export async function notifyBusiness(env, kind, reference) {
  if (!env.EMAIL) {
    console.warn('Business email binding unavailable', kind);
    return false;
  }
  const labels = {
    inquiry: 'New project quotation request',
    consultation: 'New consultation booking',
    career: 'New career application',
  };
  const subject = labels[kind];
  if (!subject) return false;
  try {
    await env.EMAIL.send({
      from: { email: 'notifications@notify.roxtech.online', name: 'RoxTech Website' },
      to: 'hello@roxtech.online',
      subject,
      text: subject + '\nReference: ' + reference + '\nSign in to https://roxtech.online/admin to review the submission.',
    });
    return true;
  } catch (error) {
    // Preserve the saved submission if email delivery fails. Do not log contact or résumé data.
    console.error('Business email notification failed', kind, error?.code || error?.name || 'unknown');
    return false;
  }
}
