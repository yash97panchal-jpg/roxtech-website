(() => {
  const panel = document.getElementById('consultation-calendar');
  if (!panel) return;
  const days = panel.querySelector('#rox-consult-days');
  const times = panel.querySelector('#rox-consult-times');
  const status = panel.querySelector('#rox-consult-status');
  const feedback = panel.querySelector('#rox-consult-feedback');
  const form = panel.querySelector('#rox-consult-form');
  const dayMs = 86400000;
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const first = new Date(Date.parse(today) + dayMs);
  const last = new Date(Date.parse(today) + 14 * dayMs);
  const dateKey = date => date.toISOString().slice(0, 10);
  const monthNumber = date => date.getUTCFullYear() * 12 + date.getUTCMonth();
  const dateLabel = new Intl.DateTimeFormat('en-IN', {dateStyle:'full', timeZone:'UTC'});
  const monthLabel = new Intl.DateTimeFormat('en-IN', {month:'long', year:'numeric', timeZone:'UTC'});
  let month = monthNumber(first);
  let date = '';
  let time = '';
  let loadId = 0;
  let submitting = false;
  let loading = false;

  function button(label) {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    return item;
  }

  function renderMonth() {
    const year = Math.floor(month / 12);
    const start = new Date(Date.UTC(year, month % 12, 1));
    const end = new Date(Date.UTC(year, month % 12 + 1, 0));
    panel.querySelector('#rox-consult-month').textContent = monthLabel.format(start);
    days.replaceChildren();
    for (let index = 0; index < start.getUTCDay(); index++) days.append(document.createElement('span'));
    for (let day = 1; day <= end.getUTCDate(); day++) {
      const current = new Date(Date.UTC(year, month % 12, day));
      const item = button(day);
      const key = dateKey(current);
      item.disabled = submitting || current < first || current > last || [0, 6].includes(current.getUTCDay());
      item.setAttribute('aria-label', dateLabel.format(current));
      item.setAttribute('aria-pressed', String(key === date));
      item.addEventListener('click', () => selectDate(key, item));
      days.append(item);
    }
    for (const nav of panel.querySelectorAll('[data-month-step]')) {
      const next = month + Number(nav.dataset.monthStep);
      nav.disabled = submitting || next < monthNumber(first) || next > monthNumber(last);
    }
  }

  async function selectDate(key, trigger) {
    if (submitting) return;
    date = key;
    time = '';
    form.hidden = true;
    feedback.textContent = '';
    times.replaceChildren();
    for (const item of days.querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === trigger));
    status.textContent = 'Checking available times…';
    await loadSlots(key);
  }

  async function loadSlots(key, background = false) {
    if (submitting || (background && loading)) return;
    const id = ++loadId;
    loading = true;
    try {
      const response = await fetch('/api/bookings/availability?date=' + encodeURIComponent(key), {cache:'no-store'});
      const data = await response.json();
      if (id !== loadId) return;
      if (!response.ok || !data.success || !Array.isArray(data.slots)) throw new Error();
      const available = data.slots.filter(slot => !slot.booked && /^\d\d:\d\d$/.test(slot.time)).map(slot => slot.time);
      const current = [...times.children].map(item => item.textContent);
      const message = available.length ? dateLabel.format(new Date(key)) + ' · Select a time (IST)' : 'No times available on this date. Try another weekday.';
      if (status.textContent !== message) status.textContent = message;

      if (!background || available.join(',') !== current.join(',')) {
        if (time && !available.includes(time)) {
          time = '';
          form.hidden = true;
          feedback.textContent = 'That time was just booked. Choose another available time.';
        }
        // Keep existing buttons so focus and the active choice survive a refresh.
        const existing = new Map([...times.children].map(item => [item.textContent, item]));
        for (const [label, item] of existing) if (!available.includes(label)) item.remove();
        for (const [index, slot] of available.entries()) {
          if (existing.has(slot)) continue;
          const item = button(slot);
          item.setAttribute('aria-pressed', 'false');
          item.addEventListener('click', () => {
            if (submitting) return;
            time = slot;
            for (const option of times.children) option.setAttribute('aria-pressed', String(option === item));
            feedback.textContent = '';
            form.hidden = false;
          });
          times.insertBefore(item, times.children[index] ?? null);
        }
      }
    } catch {
      if (id === loadId && !background) status.textContent = 'Could not load times. Select a date to retry or use the project enquiry form below.';
    } finally {
      if (id === loadId) loading = false;
    }
  }

  function refreshVisibleSlots() {
    if (!date || document.hidden || document.hasFocus() === false) return;
    const bounds = status.getBoundingClientRect();
    if (bounds.bottom > 0 && bounds.top < window.innerHeight) void loadSlots(date, true);
  }

  window.setInterval(refreshVisibleSlots, 20000);
  window.addEventListener('focus', refreshVisibleSlots);
  document.addEventListener('visibilitychange', refreshVisibleSlots);

  for (const nav of panel.querySelectorAll('[data-month-step]')) {
    nav.addEventListener('click', () => {
      month += Number(nav.dataset.monthStep);
      renderMonth();
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || !date || !time) return;
    submitting = true;
    ++loadId;
    loading = false;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    renderMonth();
    for (const item of times.children) item.disabled = true;
    feedback.textContent = 'Saving your booking…';
    const fields = Object.fromEntries(new FormData(form));
    let taken = false;
    try {
      const response = await fetch('/api/bookings', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...fields, booking_date:date, booking_time:time})
      });
      const result = await response.json();
      if (response.status === 409) taken = true;
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not save your booking.');
      feedback.textContent = 'Booked for ' + dateLabel.format(new Date(date)) + ' at ' + time + ' IST. Reference: ' + result.id + '.';
      form.reset();
      form.hidden = true;
      date = '';
      time = '';
      times.replaceChildren();
      status.textContent = 'Your booking was saved.';
    } catch (error) {
      feedback.textContent = taken ? 'That time is no longer available. Refreshing availability…' : (error.message || 'Could not save your booking. Please try again.');
    } finally {
      submitting = false;
      submit.disabled = false;
      renderMonth();
      for (const item of times.children) item.disabled = false;
      if (taken) {
        const selected = days.querySelector('[aria-pressed="true"]');
        await selectDate(date, selected);
        feedback.textContent = 'That time was taken. Please choose another available time.';
      }
    }
  });

  renderMonth();
  status.textContent = 'Choose a date to see available times.';
})();
