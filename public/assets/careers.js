const form = document.getElementById('career-application');
const button = form.querySelector('button[type="submit"]');
const status = document.getElementById('application-status');
const confirmation = document.getElementById('application-confirmation');
const resume = form.elements.resume;
let requestId = crypto.randomUUID();

form.addEventListener('input', () => {
  requestId = crypto.randomUUID();
  status.textContent = '';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (resume.files[0].size > 1024 * 1024) {
    status.textContent = 'Your résumé must be 1 MB or smaller.';
    resume.focus();
    return;
  }

  const data = new FormData(form);
  data.set('request_id', requestId);
  button.disabled = true;
  status.textContent = 'Sending your application…';
  try {
    const response = await fetch(form.action, { method: 'POST', body: data });
    const result = await response.json();
    if (!response.ok || !result.success) {
      status.textContent = result.message || 'Your application could not be sent. Please try again.';
      return;
    }
    const reference = document.getElementById('application-reference');
    reference.textContent = `Reference ${result.reference}`;
    form.reset();
    requestId = crypto.randomUUID();
    status.textContent = 'Your application was sent.';
    confirmation.showModal();
  } catch {
    status.textContent = 'We could not confirm your submission. Please try again.';
  } finally {
    button.disabled = false;
  }
});

button.disabled = false;
