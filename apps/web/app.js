const API_BASE = 'http://localhost:8000/api/v1';

const state = {
  token: localStorage.getItem('ainreis_token') || '',
  tenantId: localStorage.getItem('ainreis_tenant_id') || '',
};

const fmtMoney = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function setAppMsg(text, isError = false) {
  const el = document.getElementById('app-msg');
  if (!el) return;
  el.textContent = text;
  el.style.color = isError ? '#b91c1c' : '#15803d';
}

async function api(path, options = {}) {
  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
  if (state.tenantId) headers['X-Tenant-Id'] = state.tenantId;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const firstErr = data.errors ? Object.values(data.errors).flat()[0] : null;
    throw new Error(firstErr || data.message || `Erro ${res.status}`);
  }
  return data;
}

function saveSession(payload) {
  state.token = payload.token;
  state.tenantId = payload.tenant.id;
  localStorage.setItem('ainreis_token', state.token);
  localStorage.setItem('ainreis_tenant_id', state.tenantId);
}

function clearSession() {
  state.token = '';
  state.tenantId = '';
  localStorage.removeItem('ainreis_token');
  localStorage.removeItem('ainreis_tenant_id');
}

function showApp() {
  document.getElementById('auth-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  setAppMsg('');
  loadAll();
}

function showAuth() {
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('auth-view').classList.remove('hidden');
}

document.querySelectorAll('.toggle-pass').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    btn.textContent = isPass ? 'Ocultar' : 'Ver';
  });
});

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authMsg = document.getElementById('auth-msg');

tabLogin.onclick = () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
  authMsg.textContent = '';
};
tabRegister.onclick = () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  authMsg.textContent = '';
};

loginForm.onsubmit = async (e) => {
  e.preventDefault();
  authMsg.textContent = '';
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('login-email').value,
        password: document.getElementById('login-password').value,
      }),
    });
    saveSession(data);
    showApp();
  } catch (err) {
    authMsg.textContent = err.message;
  }
};

registerForm.onsubmit = async (e) => {
  e.preventDefault();
  authMsg.textContent = '';
  const pass = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-password-confirm').value;
  if (pass !== confirm) {
    authMsg.textContent = 'As senhas não coincidem.';
    return;
  }
  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        company_name: document.getElementById('reg-company').value,
        segment_slug: 'barbershop',
        plan_slug: 'starter',
        name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: pass,
      }),
    });
    saveSession(data);
    showApp();
  } catch (err) {
    authMsg.textContent = err.message;
  }
};

document.getElementById('btn-logout').onclick = async () => {
  try { await api('/auth/logout', { method: 'POST' }); } catch (_) {}
  clearSession();
  showAuth();
};

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach((s) => s.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`sec-${btn.dataset.section}`).classList.remove('hidden');
    setAppMsg('');
  };
});

async function loadClients() {
  const res = await api('/clients');
  const ul = document.getElementById('clients-list');
  const sel = document.getElementById('appt-client');
  ul.innerHTML = '';
  sel.innerHTML = '<option value="">Cliente</option>';
  res.data.forEach((c) => {
    const details = [c.document, c.email, c.phone, c.birth_date, c.address].filter(Boolean).join(' • ');
    ul.innerHTML += `<li><div><strong>${c.name}</strong><div class="meta">${details}</div></div></li>`;
    sel.innerHTML += `<option value="${c.id}">${c.name}</option>`;
  });
}

async function loadServices() {
  const res = await api('/services');
  const ul = document.getElementById('services-list');
  const sel = document.getElementById('appt-service');
  ul.innerHTML = '';
  sel.innerHTML = '<option value="">Serviço</option>';
  res.data.forEach((s) => {
    ul.innerHTML += `<li><strong>${s.name}</strong><span class="meta">${s.duration_minutes} min • ${fmtMoney(s.price)}</span></li>`;
    sel.innerHTML += `<option value="${s.id}">${s.name} (${fmtMoney(s.price)})</option>`;
  });
}

async function loadProducts() {
  const res = await api('/products');
  const ul = document.getElementById('products-list');
  ul.innerHTML = '';
  res.data.forEach((p) => {
    const sku = p.sku ? `SKU: ${p.sku} • ` : '';
    ul.innerHTML += `<li><div><strong>${p.name}</strong><div class="meta">${sku}Estoque: ${p.stock}</div></div><strong>${fmtMoney(p.price)}</strong></li>`;
  });
}

async function loadAppointments() {
  const res = await api('/appointments');
  const ul = document.getElementById('appointments-list');
  ul.innerHTML = '';
  res.data.forEach((a) => {
    const dt = new Date(a.starts_at).toLocaleString('pt-BR');
    ul.innerHTML += `<li><div><strong>${a.client?.name || ''}</strong><div class="meta">${a.service?.name || ''} • ${dt}</div></div><span class="badge">${a.status}</span></li>`;
  });
}

async function loadTransactions() {
  const res = await api('/transactions');
  document.getElementById('sum-in').textContent = fmtMoney(res.summary.total_in);
  document.getElementById('sum-out').textContent = fmtMoney(res.summary.total_out);
  document.getElementById('sum-balance').textContent = fmtMoney(res.summary.balance);
  const ul = document.getElementById('transactions-list');
  ul.innerHTML = '';
  res.data.forEach((t) => {
    ul.innerHTML += `<li><div><strong>${t.description}</strong><div class="meta">${t.payment_method} • ${t.type === 'in' ? 'Entrada' : 'Saída'}</div></div><strong>${fmtMoney(t.amount)}</strong></li>`;
  });
}

async function loadAll() {
  const tasks = [loadClients(), loadServices(), loadProducts(), loadAppointments(), loadTransactions()];
  const results = await Promise.allSettled(tasks);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) setAppMsg(failed.reason.message || 'Erro ao carregar dados.', true);
}

document.getElementById('client-form').onsubmit = async (e) => {
  e.preventDefault();
  setAppMsg('');
  try {
    await api('/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('client-name').value.trim(),
        document: document.getElementById('client-document').value.trim() || null,
        email: document.getElementById('client-email').value.trim() || null,
        phone: document.getElementById('client-phone').value.trim() || null,
        birth_date: document.getElementById('client-birth-date').value || null,
        address: document.getElementById('client-address').value.trim() || null,
      }),
    });
    e.target.reset();
    await loadClients();
    setAppMsg('Cliente adicionado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('service-form').onsubmit = async (e) => {
  e.preventDefault();
  setAppMsg('');
  try {
    await api('/services', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('service-name').value.trim(),
        duration_minutes: Number(document.getElementById('service-duration').value),
        price: Number(document.getElementById('service-price').value),
      }),
    });
    e.target.reset();
    await loadServices();
    setAppMsg('Serviço adicionado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('product-form').onsubmit = async (e) => {
  e.preventDefault();
  setAppMsg('');
  try {
    await api('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('product-name').value.trim(),
        sku: document.getElementById('product-sku').value.trim() || null,
        price: Number(document.getElementById('product-price').value),
        stock: Number(document.getElementById('product-stock').value || 0),
      }),
    });
    e.target.reset();
    await loadProducts();
    setAppMsg('Produto cadastrado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('appt-form').onsubmit = async (e) => {
  e.preventDefault();
  setAppMsg('');
  try {
    await api('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        client_id: document.getElementById('appt-client').value,
        service_id: document.getElementById('appt-service').value,
        starts_at: document.getElementById('appt-start').value,
      }),
    });
    e.target.reset();
    await loadAppointments();
    setAppMsg('Agendamento criado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('tx-form').onsubmit = async (e) => {
  e.preventDefault();
  setAppMsg('');
  try {
    await api('/transactions', {
      method: 'POST',
      body: JSON.stringify({
        type: document.getElementById('tx-type').value,
        description: document.getElementById('tx-desc').value.trim(),
        amount: Number(document.getElementById('tx-amount').value),
        payment_method: document.getElementById('tx-method').value,
      }),
    });
    e.target.reset();
    await loadTransactions();
    setAppMsg('Lançamento registrado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

if (state.token && state.tenantId) {
  showApp();
} else {
  showAuth();
}