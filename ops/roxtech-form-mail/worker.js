function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildTextSection(title, rows) {
  const entries = rows.filter(([, v]) => v != null && String(v).trim() !== '');
  if (!entries.length) return '';
  const width = Math.max(...entries.map(([k]) => k.length), 10);
  const body = entries
    .map(([k, v]) => `${k.padEnd(width, ' ')} : ${String(v).trim()}`)
    .join('\n\n');
  return `${title}\n${'-'.repeat(56)}\n\n${body}`;
}

function buildHtmlSection(title, rows) {
  const entries = rows.filter(([, v]) => v != null && String(v).trim() !== '');
  if (!entries.length) return '';
  const items = entries
    .map(([k, v]) => `
      <div style="padding:11px 0;border-bottom:1px solid #EEF2F6;box-sizing:border-box;max-width:100%;">
        <div style="font-size:12px;font-weight:600;color:#64748B;margin-bottom:4px;line-height:1.3;">${esc(k)}</div>
        <div style="font-size:15px;font-weight:500;color:#0F172A;line-height:1.5;word-break:break-word;overflow-wrap:anywhere;">${esc(String(v).trim())}</div>
      </div>`)
    .join('');
  return `
    <div style="margin-top:24px;box-sizing:border-box;max-width:100%;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0AA5E6;margin-bottom:6px;">${esc(title)}</div>
      ${items}
    </div>`;
}

function formatMailContent(job, row) {
  const subject = `RoxTech | New ${job.kind} #${job.id}`;
  const detailsText = (row.note || row.message || '').trim();

  const contactRows = [
    ['Name', row.name],
    ['Email', row.email],
    ['Phone', row.phone],
    ['Company', row.company]
  ];

  const requestRows = [
    ['Request Type', job.kind],
    ['Service', row.service],
    ['Budget', row.budget],
    ['Date', row.booking_date],
    ['Time (IST)', row.booking_time]
  ];

  const metaRows = [
    ['Reference ID', row.id],
    ['Mail Job', `#${job.id}`],
    ['Submitted (UTC)', row.created_at]
  ];

  const textParts = [
    'ROXTECH — INTELLIGENCE TECHNOLOGY (https://roxtech.online/)',
    `NEW ${String(job.kind || 'INQUIRY').toUpperCase()} (#${job.id})`,
    '='.repeat(56),
    '',
    buildTextSection('CONTACT DETAILS', contactRows),
    '',
    buildTextSection('REQUEST DETAILS', requestRows),
    ...(detailsText ? ['', 'PROJECT / CONSULTATION NOTES', '-'.repeat(56), '', detailsText] : []),
    '',
    buildTextSection('RECORD METADATA', metaRows),
    '',
    '='.repeat(56)
  ].filter((part, idx, arr) => !(part === '' && arr[idx - 1] === ''));

  const text = textParts.join('\n');

  const detailsHtml = detailsText
    ? `
      <div style="margin-top:24px;box-sizing:border-box;max-width:100%;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0AA5E6;margin-bottom:10px;">Project / Consultation Notes</div>
        <div style="padding:14px 16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;color:#0F172A;font-size:15px;line-height:1.65;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;box-sizing:border-box;">${esc(detailsText)}</div>
      </div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:16px 10px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;-webkit-text-size-adjust:100%;">
  <div style="width:100%;max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;box-sizing:border-box;">
    <div style="padding:20px 20px;background:#060B13;color:#FFFFFF;box-sizing:border-box;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <tr>
          <td style="width:52px;vertical-align:middle;padding-right:12px;">
            <img src="https://roxtech.online/assets/roxtech-symbol-clean.png" alt="RoxTech Logo" width="44" height="42" style="display:block;border:0;width:44px;height:42px;object-fit:contain;">
          </td>
          <td style="vertical-align:middle;">
            <div style="font-size:20px;font-weight:700;line-height:1.15;letter-spacing:-0.02em;color:#FFFFFF;">Rox<span style="color:#38BDF8;">Tech</span></div>
            <div style="font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#94A3B8;margin-top:3px;">Intelligence Technology</div>
          </td>
        </tr>
      </table>
      <div style="border-top:1px solid #1E293B;padding-top:14px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#38BDF8;margin-bottom:4px;">Client Notification</div>
        <div style="font-size:19px;font-weight:700;line-height:1.3;word-break:break-word;">New ${esc(job.kind)} #${esc(job.id)}</div>
      </div>
    </div>
    <div style="padding:18px 20px 26px;box-sizing:border-box;max-width:100%;">
      ${buildHtmlSection('Contact Details', contactRows)}
      ${buildHtmlSection('Request Details', requestRows)}
      ${detailsHtml}
      ${buildHtmlSection('Record Metadata', metaRows)}
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

async function sendFormatted(binding, to, mail) {
  try {
    return await binding.send({
      from: 'forms@notify.roxtech.online',
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html
    });
  } catch (err) {
    console.error('HTML send failed, falling back to plain text:', err?.message || err);
    return await binding.send({
      from: 'forms@notify.roxtech.online',
      to,
      subject: mail.subject,
      text: mail.text
    });
  }
}

export default {
  async scheduled(event, env) {
    const { DB, EMAIL, PERSONAL_EMAIL } = env;
    const { results } = await DB.prepare(
      "UPDATE form_mail SET due=unixepoch()+300,tries=tries+1 WHERE id IN (SELECT id FROM form_mail WHERE status='pending' AND due<=unixepoch() ORDER BY due LIMIT 8) RETURNING *"
    ).all();

    for (const job of results) {
      const booking = job.kind === 'Consultation';
      const row = job.kind === 'Career application'
        ? await DB.prepare("SELECT id,name,email,phone,message,created_at FROM career_applications WHERE id=? AND created_at=?").bind(job.ref, job.created).first()
        : await DB.prepare("SELECT * FROM " + (booking ? "consultations" : "project_inquiries") + " WHERE id=? AND created_at=?").bind(job.ref, job.created).first();

      let status = 'removed';
      let receipt = null;

      if (row) {
        const mail = formatMailContent(job, row);
        try {
          const res = await sendFormatted(EMAIL, 'hello@roxtech.online', mail);
          status = 'sent';
          receipt = res?.messageId || null;

          if (PERSONAL_EMAIL && String(row.email || '').toLowerCase() === 'yash97panchal@gmail.com') {
            try {
              const pRes = await sendFormatted(PERSONAL_EMAIL, 'yash97panchal@gmail.com', mail);
              if (pRes?.messageId) receipt = `${receipt || ''} | ${pRes.messageId}`.trim();
            } catch (pe) {
              console.error('Personal copy mail failed', job.id, pe?.name || pe);
            }
          }
        } catch (e) {
          status = job.tries >= 10 ? 'failed' : 'pending';
          receipt = String(e?.message || e).slice(0, 160);
          console.error('Mail failed', job.id, e?.name || e);
        }
      }

      await DB.prepare("UPDATE form_mail SET status=?,receipt=?,due=unixepoch()+? WHERE id=?")
        .bind(status, receipt, Math.min(3600, 60 * 2 ** (job.tries - 1)), job.id)
        .run();
    }
  }
};
