const drawer = document.querySelector('.drawer');
const trigger = document.querySelector('.menu-trigger');
if (drawer && trigger && typeof drawer.showModal === 'function') {
  document.documentElement.classList.add('has-drawer');
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    drawer.showModal();
    document.documentElement.classList.add('drawer-open');
  });
  drawer.querySelector('.menu-close').addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer || event.target.closest('a[href]')) drawer.close();
  });
  drawer.addEventListener('close', () => {
    document.documentElement.classList.remove('drawer-open');
    trigger.focus({ preventScroll: true });
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (event) => {
    if (event.matches && drawer.open) drawer.close();
  });
}

const submenus = [...document.querySelectorAll('.submenu')];
document.addEventListener('click', (event) => {
  for (const details of submenus) {
    if (details.open && (!details.contains(event.target) || event.target.closest('a[href]'))) details.open = false;
  }
});
document.addEventListener('keydown', (event) => {
  const details = submenus.find((menu) => menu.open && menu.contains(document.activeElement));
  if (event.key === 'Escape' && details) {
    event.preventDefault();
    details.open = false;
    details.querySelector('summary').focus();
  }
});

function expandHash() {
  const id = location.hash.slice(1);
  const question = id && document.getElementById(id);
  if (question instanceof HTMLDetailsElement && question.closest('.accordion')) question.open = true;
}
expandHash();
window.addEventListener('hashchange', expandHash);
document.querySelector('[data-receipt]')?.focus();


const contents = document.querySelector('.contents-nav');
if (contents) {
  const links = [...contents.querySelectorAll('a[href^="#"]')];
  function selectHeading() {
    const active = links.find((link) => link.hash === location.hash) || links[0];
    for (const link of links) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  selectHeading();
  window.addEventListener('hashchange', selectHeading);
}

const form = document.querySelector('[data-inquiry]');
if (form) {
  const submit = form.querySelector('button[type=submit]');
  const labelElement = submit.querySelector('span') || submit;
  const label = labelElement.textContent;
  const feedback = form.querySelector('.form-error');
  const announcer = form.querySelector('[role=status]');
  const fields = [...form.querySelectorAll('input, select, textarea')];
  const draftKey = 'a-smiling-leash:language-draft';
  let pending = false;
  let lastSignature;
  let idempotencyKey;
  const values = () => Object.fromEntries(fields.map((field) => [field.name, field.value]));

  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
    sessionStorage.removeItem(draftKey);
    if (saved?.path === location.pathname && saved.expires > Date.now()) {
      for (const field of fields) {
        if (typeof saved.fields?.[field.name] === 'string') field.value = saved.fields[field.name];
      }
    }
  } catch {
    // Some privacy settings disable session storage.
  }

  for (const link of document.querySelectorAll('[data-language]')) {
    link.addEventListener('click', (event) => {
      const target = new URL(link.href);
      const data = values();
      if (data.service) target.searchParams.set('service', data.service);
      else target.searchParams.delete('service');
      link.href = target.href;
      if (Object.entries(data).some(([key, value]) => key !== 'service' && value)) {
        try {
          sessionStorage.setItem(draftKey, JSON.stringify({ path: target.pathname, fields: data, expires: Date.now() + 60000 }));
        } catch {
          if (!window.confirm(form.dataset.unsaved)) event.preventDefault();
        }
      }
    });
    const update = () => {
      const target = new URL(link.href);
      if (form.elements.service.value) target.searchParams.set('service', form.elements.service.value);
      else target.searchParams.delete('service');
      link.href = target.href;
    };
    form.elements.service.addEventListener('change', update);
    update();
  }

  function mark(field, error) {
    const note = document.getElementById(field.id + '-error');
    note.hidden = !error;
    if (error) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function show(message, errors = []) {
    feedback.replaceChildren(document.createTextNode(message));
    if (errors.length) {
      const list = document.createElement('ul');
      for (const field of errors) {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = '#' + field.id;
        link.textContent = document.getElementById(field.id + '-error').textContent;
        li.append(link);
        list.append(li);
      }
      feedback.append(list);
    }
    feedback.hidden = false;
    if (errors.length) errors[0].focus();
    else feedback.focus();
  }

  function invalid(field) {
    const value = field.value.trim();
    if (field.required && !value) return true;
    if (field.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return true;
    if (field.name === 'phone' && value && (!/^[+0-9().\s\-]+$/.test(value) || !/[0-9]/.test(value))) return true;
    return !field.validity.valid;
  }

  for (const field of fields) {
    field.addEventListener('input', () => {
      if (field.hasAttribute('aria-invalid')) mark(field, invalid(field));
    });
  }

  form.noValidate = true;
  submit.disabled = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (pending) return;
    feedback.hidden = true;
    const errors = fields.filter(invalid);
    for (const field of fields) mark(field, errors.includes(field));
    if (errors.length) return show(form.dataset.check, errors);
    if (form.dataset.enabled !== 'true') return show(form.dataset.unavailable);

    const data = values();
    const signature = JSON.stringify(data);
    if (signature !== lastSignature) {
      idempotencyKey = crypto.randomUUID();
      lastSignature = signature;
    }
    pending = true;
    submit.disabled = true;
    labelElement.textContent = form.dataset.sending;
    announcer.textContent = form.dataset.sending;
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, idempotencyKey }), signal: AbortSignal.timeout(12000)
      });
      const result = await response.json();
      if (response.ok && result.redirect === location.pathname.replace(/contact-us\/$/, 'thank-you/')) {
        location.assign(result.redirect);
      } else if (response.status === 422 && Array.isArray(result.fields)) {
        const invalidFields = fields.filter((field) => result.fields.includes(field.name));
        for (const field of invalidFields) mark(field, true);
        show(form.dataset.check, invalidFields);
      } else {
        show(form.dataset.failure);
      }
    } catch {
      show(form.dataset.failure);
    } finally {
      pending = false;
      submit.disabled = false;
      labelElement.textContent = label;
      announcer.textContent = '';
    }
  });
}
