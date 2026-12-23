const API_BASE = (window.AINREIS_CONFIG && window.AINREIS_CONFIG.API_BASE) || 'http://localhost:8000/api/v1';

const state = {
  token: localStorage.getItem('ainreis_token') || '',
  tenantId: localStorage.getItem('ainreis_tenant_id') || '',
  clients: [],
  services: [],
  products: [],
  appointments: [],
  transactions: [],
};

const fmtMoney = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const payLabel = (m) => ({ pix: 'PIX', cash: 'Dinheiro', card: 'Cartão', transfer: 'Transferência' }[m] || m);

let toastTimer;
function setAppMsg(text, isError = false) {
  const el = document.getElementById('app-msg');
  if (!el) return;
  if (!text) {
    el.classList.add('hidden');
    return;
  }
  el.textContent = text;
  el.className = isError ? 'toast error' : 'toast';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 4500);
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
  loadAll();
}

function showAuth() {
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('auth-view').classList.remove('hidden');
}

// Toggle ver senha
document.querySelectorAll('.toggle-pass').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    btn.textContent = isPass ? 'Ocultar' : 'Ver';
  });
});

// Toggle painéis + Novo
document.querySelectorAll('[data-toggle]').forEach((btn) => {
  btn.onclick = () => document.getElementById(btn.dataset.toggle).classList.toggle('hidden');
});
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.onclick = () => document.getElementById(btn.dataset.close).classList.add('hidden');
});

// Auth tabs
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

// Navegação horizontal
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach((s) => s.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`sec-${btn.dataset.section}`).classList.remove('hidden');
  };
});

// Renders com filtro
function renderClients() {
  const q = (document.getElementById('search-clients').value || '').toLowerCase();
  const rows = state.clients.filter((c) =>
    `${c.name} ${c.document || ''} ${c.email || ''} ${c.phone || ''}`.toLowerCase().includes(q)
  );
  const tbody = document.getElementById('clients-tbody');
  document.getElementById('badge-clients').textContent = state.clients.length;
  document.getElementById('count-clients').textContent = state.clients.length;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row">Nenhum cliente encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((c) => `
    <tr>
      <td><span class="avatar">${initials(c.name)}</span><strong>${c.name}</strong></td>
      <td>${c.document || '-'}</td>
      <td>${c.phone || '-'}</td>
      <td>${c.email || '-'}</td>
      <td>${c.birth_date || '-'}</td>
      <td>${c.address || '-'}</td>
      <td class="col-action"><button type="button" class="btn-danger-sm" onclick="removeItem('/clients/${c.id}', loadClients, 'Cliente removido.')">Excluir</button></td>
    </tr>
  `).join('');
}

function renderServices() {
  const q = (document.getElementById('search-services').value || '').toLowerCase();
  const rows = state.services.filter((s) => (s.name || '').toLowerCase().includes(q));
  const tbody = document.getElementById('services-tbody');
  document.getElementById('badge-services').textContent = state.services.length;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">Nenhum serviço encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((s) => `
    <tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.duration_minutes} min</td>
      <td><strong>${fmtMoney(s.price)}</strong></td>
      <td class="col-action"><button type="button" class="btn-danger-sm" onclick="removeItem('/services/${s.id}', loadServices, 'Serviço removido.')">Excluir</button></td>
    </tr>
  `).join('');
}

function renderProducts() {
  const q = (document.getElementById('search-products').value || '').toLowerCase();
  const rows = state.products.filter((p) => `${p.name} ${p.sku || ''}`.toLowerCase().includes(q));
  const tbody = document.getElementById('products-tbody');
  document.getElementById('badge-products').textContent = state.products.length;
  document.getElementById('count-products').textContent = state.products.length;
  if (typeof syncTxProductSelect === 'function') syncTxProductSelect();
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhum produto encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((p) => `
    <tr>
      <td><strong>${p.name}</strong></td>
      <td>${p.sku || '-'}</td>
      <td><strong>${fmtMoney(p.price)}</strong></td>
      <td><span class="badge">${p.stock} un.</span></td>
      <td class="col-action"><button type="button" class="btn-danger-sm" onclick="removeItem('/products/${p.id}', loadProducts, 'Produto removido.')">Excluir</button></td>
    </tr>
  `).join('');
}

function renderAppointments() {
  const q = (document.getElementById('search-appts').value || '').toLowerCase();
  const rows = state.appointments.filter((a) =>
    `${a.client?.name || ''} ${a.service?.name || ''}`.toLowerCase().includes(q)
  );
  const tbody = document.getElementById('appointments-tbody');
  document.getElementById('badge-appts').textContent = state.appointments.length;
  document.getElementById('count-appts').textContent = state.appointments.length;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">Nenhum agendamento encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((a) => `
    <tr>
      <td><strong>${a.client?.name || '-'}</strong></td>
      <td>${a.service?.name || '-'}</td>
      <td>${new Date(a.starts_at).toLocaleString('pt-BR')}</td>
      <td><span class="badge">${a.status}</span></td>
    </tr>
  `).join('');
}

function renderTransactions() {
  const q = (document.getElementById('search-tx').value || '').toLowerCase();
  const rows = state.transactions.filter((t) => (t.description || '').toLowerCase().includes(q));
  const tbody = document.getElementById('transactions-tbody');
  document.getElementById('badge-tx').textContent = state.transactions.length;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">Nenhum lançamento encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((t) => `
    <tr>
      <td><span class="badge ${t.type === 'in' ? 'badge-in' : 'badge-out'}">${t.type === 'in' ? 'Entrada' : 'Saída'}</span></td>
      <td><strong>${t.description}</strong></td>
      <td>${payLabel(t.payment_method)}</td>
      <td class="${t.type === 'in' ? 'text-green' : 'text-red'}"><strong>${fmtMoney(t.amount)}</strong></td>
    </tr>
  `).join('');
}

// Excluir item
window.removeItem = async (path, reloadFn, okMsg) => {
  if (!confirm('Tem certeza que deseja excluir este registro?')) return;
  try {
    await api(path, { method: 'DELETE' });
    await reloadFn();
    setAppMsg(okMsg);
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

// Buscas em tempo real
document.getElementById('search-clients').oninput = renderClients;
document.getElementById('search-services').oninput = renderServices;
document.getElementById('search-products').oninput = renderProducts;
document.getElementById('search-appts').oninput = renderAppointments;
document.getElementById('search-tx').oninput = renderTransactions;

// Loads
async function loadClients() {
  const res = await api('/clients');
  state.clients = res.data || [];
  const sel = document.getElementById('appt-client');
  sel.innerHTML = '<option value="">Selecione o cliente</option>' +
    state.clients.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  renderClients();
}

async function loadServices() {
  const res = await api('/services');
  state.services = res.data || [];
  const sel = document.getElementById('appt-service');
  sel.innerHTML = '<option value="">Selecione o serviço</option>' +
    state.services.map((s) => `<option value="${s.id}">${s.name} (${fmtMoney(s.price)})</option>`).join('');
  renderServices();
}

async function loadProducts() {
  const res = await api('/products');
  state.products = res.data || [];
  renderProducts();
}

async function loadAppointments() {
  const res = await api('/appointments');
  state.appointments = res.data || [];
  renderAppointments();
}

async function loadTransactions() {
  const res = await api('/transactions');
  state.transactions = res.data || [];
  document.getElementById('sum-in').textContent = fmtMoney(res.summary.total_in);
  document.getElementById('sum-out').textContent = fmtMoney(res.summary.total_out);
  document.getElementById('sum-balance').textContent = fmtMoney(res.summary.balance);
  renderTransactions();
}

async function loadAll() {
  const results = await Promise.allSettled([
    loadClients(),
    loadServices(),
    loadProducts(),
    loadAppointments(),
    loadTransactions(),
  ]);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) setAppMsg(failed.reason.message || 'Erro ao carregar dados.', true);
}

// Submits
document.getElementById('client-form').onsubmit = async (e) => {
  e.preventDefault();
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
    document.getElementById('client-form-wrap').classList.add('hidden');
    await loadClients();
    setAppMsg('Cliente salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('service-form').onsubmit = async (e) => {
  e.preventDefault();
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
    document.getElementById('service-form-wrap').classList.add('hidden');
    await loadServices();
    setAppMsg('Serviço salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('product-form').onsubmit = async (e) => {
  e.preventDefault();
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
    document.getElementById('product-form-wrap').classList.add('hidden');
    await loadProducts();
    setAppMsg('Produto salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('appt-form').onsubmit = async (e) => {
  e.preventDefault();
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
    document.getElementById('appt-form-wrap').classList.add('hidden');
    await loadAppointments();
    setAppMsg('Agendamento criado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('tx-form').onsubmit = async (e) => {
  e.preventDefault();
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
    document.getElementById('tx-form-wrap').classList.add('hidden');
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
// --- CAIXA DIÁRIO (ABRIR / FECHAR) E VENDA DE PRODUTO ---
function syncTxProductSelect() {
  const sel = document.getElementById('tx-product');
  if (!sel) return;
  sel.innerHTML = '<option value="">Sem produto (avulso / serviço)</option>' +
    state.products.map((p) => `<option value="${p.id}" data-price="${p.price}" data-name="${p.name}" data-stock="${p.stock}">${p.name} — ${fmtMoney(p.price)} (Est: ${p.stock})</option>`).join('');
}

function calcTxFromProduct() {
  const sel = document.getElementById('tx-product');
  const opt = sel.options[sel.selectedIndex];
  const qty = Math.max(1, Number(document.getElementById('tx-qty').value || 1));
  if (opt && opt.value) {
    const price = Number(opt.dataset.price || 0);
    document.getElementById('tx-desc').value = `${qty}x ${opt.dataset.name}`;
    document.getElementById('tx-amount').value = (price * qty).toFixed(2);
  }
}

document.getElementById('tx-product').onchange = calcTxFromProduct;
document.getElementById('tx-qty').oninput = calcTxFromProduct;

async function loadCashRegister() {
  const res = await api('/cash-registers/current');
  const closedView = document.getElementById('cash-closed-view');
  const openView = document.getElementById('cash-open-view');
  if (res.current) {
    closedView.classList.add('hidden');
    openView.classList.remove('hidden');
    document.getElementById('cash-opening-val').textContent = fmtMoney(res.summary.opening_balance);
    document.getElementById('cash-in-val').textContent = fmtMoney(res.summary.total_in);
    document.getElementById('cash-out-val').textContent = fmtMoney(res.summary.total_out);
    document.getElementById('cash-expected-val').textContent = fmtMoney(res.summary.expected_balance);
  } else {
    openView.classList.add('hidden');
    closedView.classList.remove('hidden');
  }

  const hBody = document.getElementById('cash-history-tbody');
  if (hBody) {
    const rows = res.history || [];
    hBody.innerHTML = rows.length
      ? rows.map((h) => {
          const d = Number(h.difference || 0);
          const dCls = d === 0 ? '' : (d > 0 ? 'text-green' : 'text-red');
          return `<tr>
            <td>${h.closed_at ? new Date(h.closed_at).toLocaleString('pt-BR') : '-'}</td>
            <td>${fmtMoney(h.opening_balance)}</td>
            <td>${fmtMoney(h.expected_balance)}</td>
            <td><strong>${fmtMoney(h.closing_balance)}</strong></td>
            <td class="${dCls}"><strong>${fmtMoney(d)}</strong></td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="5" class="empty-row">Nenhum caixa fechado ainda.</td></tr>';
  }
}

document.getElementById('btn-open-cash').onclick = async () => {
  try {
    await api('/cash-registers/open', {
      method: 'POST',
      body: JSON.stringify({
        opening_balance: Number(document.getElementById('cash-open-amount').value || 0),
      }),
    });
    await loadCashRegister();
    setAppMsg('Caixa aberto com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('btn-close-cash').onclick = async () => {
  const rawVal = document.getElementById('cash-close-amount').value;
  if (rawVal === '') {
    setAppMsg('Informe o valor contado no caixa para fechar.', true);
    return;
  }
  try {
    await api('/cash-registers/close', {
      method: 'POST',
      body: JSON.stringify({
        closing_balance: Number(rawVal),
        notes: document.getElementById('cash-close-notes').value.trim() || null,
      }),
    });
    document.getElementById('cash-close-amount').value = '';
    document.getElementById('cash-close-notes').value = '';
    await loadCashRegister();
    setAppMsg('Caixa fechado e registrado no histórico.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

// Substitui renderTransactions para mostrar Produto / Qtd
const _origRenderTx = renderTransactions;
renderTransactions = function () {
  const q = (document.getElementById('search-tx').value || '').toLowerCase();
  const rows = state.transactions.filter((t) =>
    `${t.description || ''} ${t.product?.name || ''}`.toLowerCase().includes(q)
  );
  const tbody = document.getElementById('transactions-tbody');
  document.getElementById('badge-tx').textContent = state.transactions.length;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhum lançamento encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((t) => `
    <tr>
      <td><span class="badge ${t.type === 'in' ? 'badge-in' : 'badge-out'}">${t.type === 'in' ? 'Entrada' : 'Saída'}</span></td>
      <td><strong>${t.description}</strong></td>
      <td>${t.product ? `${t.product.name} (${t.quantity || 1}x)` : '-'}</td>
      <td>${payLabel(t.payment_method)}</td>
      <td class="${t.type === 'in' ? 'text-green' : 'text-red'}"><strong>${fmtMoney(t.amount)}</strong></td>
    </tr>
  `).join('');
};

// Sobrescreve loadProducts para sincronizar o select do Caixa
const _origLoadProducts = loadProducts;
loadProducts = async function () {
  await _origLoadProducts();
  syncTxProductSelect();
};

// Sobrescreve loadTransactions para atualizar resumo do Caixa
const _origLoadTx = loadTransactions;
loadTransactions = async function () {
  await _origLoadTx();
  await loadCashRegister();
};

// Atualiza submit de tx-form para enviar product_id e quantity
document.getElementById('tx-form').onsubmit = async (e) => {
  e.preventDefault();
  const productId = document.getElementById('tx-product').value || null;
  const qty = Number(document.getElementById('tx-qty').value || 1);
  try {
    await api('/transactions', {
      method: 'POST',
      body: JSON.stringify({
        type: document.getElementById('tx-type').value,
        product_id: productId,
        quantity: productId ? qty : null,
        description: document.getElementById('tx-desc').value.trim(),
        amount: Number(document.getElementById('tx-amount').value),
        payment_method: document.getElementById('tx-method').value,
      }),
    });
    e.target.reset();
    document.getElementById('tx-qty').value = 1;
    document.getElementById('tx-form-wrap').classList.add('hidden');
    await Promise.all([loadTransactions(), loadProducts()]);
    setAppMsg(productId ? 'Venda registrada e estoque atualizado!' : 'Lançamento registrado com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};
if (state.products.length && typeof syncTxProductSelect === 'function') syncTxProductSelect();

// --- SUB-ABAS DO CAIXA, SUPRIMENTO/SANGRIA, MEIOS E CONTADOR ---
document.querySelectorAll('.cash-subtab').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.cash-subtab').forEach((b) => b.classList.remove('active'));
    ['current', 'history', 'methods', 'counter'].forEach((t) => {
      document.getElementById(`cashtab-${t}`).classList.add('hidden');
    });
    btn.classList.add('active');
    document.getElementById(`cashtab-${btn.dataset.cashtab}`).classList.remove('hidden');
  };
});

document.getElementById('btn-show-total').onclick = () => {
  const exp = document.getElementById('cash-expected-val').textContent;
  setAppMsg(`Total esperado no caixa aberto: ${exp}`);
};

document.getElementById('btn-toggle-supply').onclick = () => {
  document.getElementById('move-kind').value = 'supply';
  document.getElementById('move-title').textContent = 'Adicionar Dinheiro (Suprimento)';
  document.getElementById('cash-move-wrap').classList.remove('hidden');
};

document.getElementById('btn-toggle-bleed').onclick = () => {
  document.getElementById('move-kind').value = 'bleed';
  document.getElementById('move-title').textContent = 'Retirar Valores (Sangria)';
  document.getElementById('cash-move-wrap').classList.remove('hidden');
};

document.getElementById('cash-move-form').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const kind = document.getElementById('move-kind').value;
    await api('/cash-registers/move', {
      method: 'POST',
      body: JSON.stringify({
        kind,
        amount: Number(document.getElementById('move-amount').value),
        description: document.getElementById('move-desc').value.trim() || null,
      }),
    });
    e.target.reset();
    document.getElementById('cash-move-wrap').classList.add('hidden');
    await loadTransactions();
    setAppMsg(kind === 'supply' ? 'Dinheiro adicionado ao caixa.' : 'Valor retirado do caixa.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

// Contador de dinheiro (cédulas e moedas)
const DENOMS = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05];
function initMoneyCounter() {
  const grid = document.getElementById('money-counter-grid');
  if (!grid) return;
  grid.innerHTML = DENOMS.map((d) => `
    <label>${d >= 1 ? `R$ ${d},00` : `${Math.round(d * 100)} centavos`}
      <input type="number" min="0" value="0" class="denom-input" data-denom="${d}" />
    </label>
  `).join('');
  const calc = () => {
    let sum = 0;
    grid.querySelectorAll('.denom-input').forEach((inp) => {
      sum += Number(inp.value || 0) * Number(inp.dataset.denom);
    });
    document.getElementById('counter-total-val').textContent = fmtMoney(sum);
    return sum;
  };
  grid.querySelectorAll('.denom-input').forEach((inp) => inp.oninput = calc);
  document.getElementById('btn-counter-clear').onclick = () => {
    grid.querySelectorAll('.denom-input').forEach((inp) => inp.value = 0);
    calc();
  };
  document.getElementById('btn-counter-use').onclick = () => {
    document.getElementById('cash-close-amount').value = calc().toFixed(2);
    setAppMsg('Total do contador preenchido no campo de fechamento.');
  };
}
initMoneyCounter();

// Atualiza loadCashRegister para preencher profissional, meios de pagamento e histórico com nome
loadCashRegister = async function () {
  const res = await api('/cash-registers/current');
  document.getElementById('cash-operator-name').textContent =
    res.current?.opened_by_name || res.current_user?.name || '-';

  const closedView = document.getElementById('cash-closed-view');
  const openView = document.getElementById('cash-open-view');
  if (res.current) {
    closedView.classList.add('hidden');
    openView.classList.remove('hidden');
    document.getElementById('cash-opening-val').textContent = fmtMoney(res.summary.opening_balance);
    document.getElementById('cash-in-val').textContent = fmtMoney(res.summary.total_in);
    document.getElementById('cash-out-val').textContent = fmtMoney(res.summary.total_out);
    document.getElementById('cash-expected-val').textContent = fmtMoney(res.summary.expected_balance);
  } else {
    openView.classList.add('hidden');
    closedView.classList.remove('hidden');
  }

  const mBody = document.getElementById('cash-methods-tbody');
  if (mBody) {
    const methods = res.summary?.by_method || [];
    mBody.innerHTML = methods.length
      ? methods.map((m) => `<tr>
          <td><strong>${payLabel(m.method)}</strong></td>
          <td class="text-green">${fmtMoney(m.total_in)}</td>
          <td class="text-red">${fmtMoney(m.total_out)}</td>
          <td><strong>${fmtMoney(m.net)}</strong></td>
        </tr>`).join('')
      : '<tr><td colspan="4" class="empty-row">Abra o caixa para conferir os meios de pagamento.</td></tr>';
  }

  const hBody = document.getElementById('cash-history-tbody');
  if (hBody) {
    const rows = res.history || [];
    hBody.innerHTML = rows.length
      ? rows.map((h) => {
          const d = Number(h.difference || 0);
          const dCls = d === 0 ? '' : (d > 0 ? 'text-green' : 'text-red');
          return `<tr>
            <td><strong>${h.opened_by_name || '-'}</strong></td>
            <td>${h.closed_at ? new Date(h.closed_at).toLocaleString('pt-BR') : '-'}</td>
            <td>${fmtMoney(h.opening_balance)}</td>
            <td>${fmtMoney(h.expected_balance)}</td>
            <td><strong>${fmtMoney(h.closing_balance)}</strong></td>
            <td class="${dCls}"><strong>${fmtMoney(d)}</strong></td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="6" class="empty-row">Nenhum caixa fechado ainda.</td></tr>';
  }
};
// --- CORREÇÃO: ISOLAR LANÇAMENTOS DO CAIXA ATUAL ---
state.companyProfile = null;
state.serviceOrders = [];
state.currentCashTransactions = [];

const _prevLoadCash = loadCashRegister;
loadCashRegister = async function () {
  const res = await api('/cash-registers/current');
  state.currentCashTransactions = res.transactions || [];
  document.getElementById('cash-operator-name').textContent =
    res.current?.opened_by_name || res.current_user?.name || '-';

  const closedView = document.getElementById('cash-closed-view');
  const openView = document.getElementById('cash-open-view');
  if (res.current) {
    closedView.classList.add('hidden');
    openView.classList.remove('hidden');
    document.getElementById('cash-opening-val').textContent = fmtMoney(res.summary.opening_balance);
    document.getElementById('cash-in-val').textContent = fmtMoney(res.summary.total_in);
    document.getElementById('cash-out-val').textContent = fmtMoney(res.summary.total_out);
    document.getElementById('cash-expected-val').textContent = fmtMoney(res.summary.expected_balance);
  } else {
    openView.classList.add('hidden');
    closedView.classList.remove('hidden');
  }

  // Renderiza SOMENTE os lançamentos do caixa aberto atual
  const q = (document.getElementById('search-tx').value || '').toLowerCase();
  const rows = state.currentCashTransactions.filter((t) =>
    `${t.description || ''} ${t.product?.name || ''}`.toLowerCase().includes(q)
  );
  const tbody = document.getElementById('transactions-tbody');
  document.getElementById('badge-tx').textContent = state.currentCashTransactions.length;
  tbody.innerHTML = rows.length
    ? rows.map((t) => `
      <tr>
        <td><span class="badge ${t.type === 'in' ? 'badge-in' : 'badge-out'}">${t.type === 'in' ? 'Entrada' : 'Saída'}</span></td>
        <td><strong>${t.description}</strong></td>
        <td>${t.product ? `${t.product.name} (${t.quantity || 1}x)` : '-'}</td>
        <td>${payLabel(t.payment_method)}</td>
        <td class="${t.type === 'in' ? 'text-green' : 'text-red'}"><strong>${fmtMoney(t.amount)}</strong></td>
      </tr>
    `).join('')
    : '<tr><td colspan="5" class="empty-row">Nenhum lançamento neste caixa aberto.</td></tr>';

  const mBody = document.getElementById('cash-methods-tbody');
  if (mBody) {
    const methods = res.summary?.by_method || [];
    mBody.innerHTML = methods.length
      ? methods.map((m) => `<tr>
          <td><strong>${payLabel(m.method)}</strong></td>
          <td class="text-green">${fmtMoney(m.total_in)}</td>
          <td class="text-red">${fmtMoney(m.total_out)}</td>
          <td><strong>${fmtMoney(m.net)}</strong></td>
        </tr>`).join('')
      : '<tr><td colspan="4" class="empty-row">Abra o caixa para conferir os meios de pagamento.</td></tr>';
  }

  const hBody = document.getElementById('cash-history-tbody');
  if (hBody) {
    const hRows = res.history || [];
    hBody.innerHTML = hRows.length
      ? hRows.map((h) => {
          const d = Number(h.difference || 0);
          const dCls = d === 0 ? '' : (d > 0 ? 'text-green' : 'text-red');
          return `<tr>
            <td><strong>${h.opened_by_name || '-'}</strong></td>
            <td>${h.closed_at ? new Date(h.closed_at).toLocaleString('pt-BR') : '-'}</td>
            <td>${fmtMoney(h.opening_balance)}</td>
            <td>${fmtMoney(h.expected_balance)}</td>
            <td><strong>${fmtMoney(h.closing_balance)}</strong></td>
            <td class="${dCls}"><strong>${fmtMoney(d)}</strong></td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="6" class="empty-row">Nenhum caixa fechado ainda.</td></tr>';
  }
};

renderTransactions = function () { loadCashRegister(); };

// --- PERFIL DA EMPRESA ---
let pendingLogoData = null;
const logoInput = document.getElementById('comp-logo-file');
if (logoInput) {
  logoInput.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      pendingLogoData = reader.result;
      document.getElementById('comp-logo-preview').src = pendingLogoData;
    };
    reader.readAsDataURL(file);
  };
}

async function loadCompanyProfile() {
  try {
    const res = await api('/company-profile');
    state.companyProfile = res.data || null;
    if (state.companyProfile) {
      document.getElementById('comp-name').value = state.companyProfile.name || '';
      document.getElementById('comp-doc').value = state.companyProfile.document || '';
      document.getElementById('comp-phone').value = state.companyProfile.phone || '';
      document.getElementById('comp-email').value = state.companyProfile.email || '';
      document.getElementById('comp-address').value = state.companyProfile.address || '';
      if (state.companyProfile.logo_data) {
        document.getElementById('comp-logo-preview').src = state.companyProfile.logo_data;
      }
    }
  } catch (_) {}
}

document.getElementById('company-form').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const res = await api('/company-profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: document.getElementById('comp-name').value.trim(),
        document: document.getElementById('comp-doc').value.trim() || null,
        phone: document.getElementById('comp-phone').value.trim() || null,
        email: document.getElementById('comp-email').value.trim() || null,
        address: document.getElementById('comp-address').value.trim() || null,
        logo_data: pendingLogoData || state.companyProfile?.logo_data || null,
      }),
    });
    state.companyProfile = res.data;
    setAppMsg('Perfil da empresa salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

// --- ORDENS DE SERVIÇO ---
function toListHtml(text) {
  const lines = (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length ? `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : '<p>-</p>';
}

function renderServiceOrders() {
  const q = (document.getElementById('search-orders').value || '').toLowerCase();
  const rows = state.serviceOrders.filter((o) =>
    `${o.client_name} ${o.equipment_name || ''} ${o.technician || ''}`.toLowerCase().includes(q)
  );
  document.getElementById('badge-orders').textContent = state.serviceOrders.length;
  const tbody = document.getElementById('orders-tbody');
  tbody.innerHTML = rows.length
    ? rows.map((o) => `
      <tr>
        <td><strong>#${String(o.order_number).padStart(4, '0')}</strong></td>
        <td>${o.client_name}</td>
        <td>${o.equipment_name || '-'} ${o.equipment_model ? `(${o.equipment_model})` : ''}</td>
        <td>${o.technician || '-'}</td>
        <td><strong>${fmtMoney(o.total_amount)}</strong></td>
        <td class="col-action" style="white-space:nowrap;">
          <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:0.8rem;" onclick="printServiceOrder('${o.id}')">Imprimir / PDF</button>
          <button type="button" class="btn-danger-sm" onclick="removeItem('/service-orders/${o.id}', loadServiceOrders, 'O.S. removida.')">Excluir</button>
        </td>
      </tr>
    `).join('')
    : '<tr><td colspan="6" class="empty-row">Nenhuma Ordem de Serviço cadastrada.</td></tr>';
}

async function loadServiceOrders() {
  try {
    const res = await api('/service-orders');
    state.serviceOrders = res.data || [];
    renderServiceOrders();
  } catch (_) {}
}

document.getElementById('search-orders').oninput = renderServiceOrders;

document.getElementById('os-form').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/service-orders', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('os-title').value.trim() || 'Manutenção Corretiva',
        client_name: document.getElementById('os-client-name').value.trim(),
        client_document: document.getElementById('os-client-doc').value.trim() || null,
        client_phone: document.getElementById('os-client-phone').value.trim() || null,
        client_address: document.getElementById('os-client-address').value.trim() || null,
        equipment_name: document.getElementById('os-equip-name').value.trim() || null,
        equipment_model: document.getElementById('os-equip-model').value.trim() || null,
        equipment_brand: document.getElementById('os-equip-brand').value.trim() || null,
        service_date: document.getElementById('os-date').value || null,
        technician: document.getElementById('os-tech').value.trim() || null,
        contacts: document.getElementById('os-contacts').value.trim() || null,
        total_amount: Number(document.getElementById('os-total').value || 0),
        diagnosis: document.getElementById('os-diagnosis').value.trim() || null,
        solution: document.getElementById('os-solution').value.trim() || null,
        parts_replaced: document.getElementById('os-parts').value.trim() || null,
      }),
    });
    e.target.reset();
    document.getElementById('os-title').value = 'Manutenção Corretiva';
    document.getElementById('os-form-wrap').classList.add('hidden');
    await loadServiceOrders();
    setAppMsg('Ordem de Serviço criada com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

window.printServiceOrder = (id) => {
  const o = state.serviceOrders.find((x) => x.id === id);
  if (!o) return;
  const logoSrc = state.companyProfile?.logo_data || 'assets/logo-horizontal.png';
  const companyName = state.companyProfile?.name || 'AinReis Management';
  const num = String(o.order_number).padStart(4, '0');
  const dt = o.service_date ? new Date(o.service_date).toLocaleString('pt-BR') : '-';
  const w = window.open('', '_blank', 'width=820,height=900');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Ordem de Serviço ${num}</title>
  <style>
    body{font-family:Arial,sans-serif;color:#111;margin:24px;}
    .head{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
    .head img{max-height:56px;max-width:180px;object-fit:contain;}
    .head h1{margin:0;font-size:20px;text-align:center;flex:1;}
    .bar{background:#525252;color:#fff;font-weight:bold;padding:6px 10px;font-size:13px;}
    table{width:100%;border-collapse:collapse;margin-bottom:10px;}
    td{border:1px solid #d4d4d4;padding:8px 10px;font-size:13px;vertical-align:top;}
    .lbl{font-weight:bold;display:block;font-size:11px;color:#333;margin-bottom:2px;}
    .box{border:1px solid #d4d4d4;padding:8px 14px;min-height:70px;margin-bottom:10px;font-size:13px;}
    .box ul{margin:6px 0 0 18px;padding:0;}
    .foot{background:#f3f4f6;border:1px solid #d4d4d4;padding:10px 12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;}
    @media print{.no-print{display:none;}}
  </style></head><body>
    <div class="head">
      <img src="${logoSrc}" alt="${companyName}" />
      <h1>Ordem de Serviço ${num}<br><span style="font-size:16px;">${o.title}</span></h1>
      <div style="width:120px;text-align:right;font-size:11px;color:#666;">${companyName}</div>
    </div>
    <div class="bar">Cliente</div>
    <table>
      <tr><td style="width:50%"><span class="lbl">Nome</span>${o.client_name}</td><td><span class="lbl">Endereço</span>${o.client_address || '-'}</td></tr>
      <tr><td><span class="lbl">Telefone</span>${o.client_phone || '-'}</td><td><span class="lbl">CPF / CNPJ</span>${o.client_document || '-'}</td></tr>
    </table>
    <div class="bar">Equipamento ou Ativo</div>
    <table>
      <tr><td style="width:50%"><span class="lbl">Nome</span>${o.equipment_name || '-'}</td><td><span class="lbl">Modelo</span>${o.equipment_model || '-'}</td></tr>
      <tr><td colspan="2"><span class="lbl">Marca</span>${o.equipment_brand || '-'}</td></tr>
    </table>
    <div class="bar">Diagnóstico</div>
    <div class="box">${toListHtml(o.diagnosis)}</div>
    <div class="bar">Solução</div>
    <div class="box">${toListHtml(o.solution)}</div>
    <div class="bar">Peças trocadas</div>
    <div class="box">${toListHtml(o.parts_replaced)}</div>
    <div class="foot">
      <div><strong>Data do Serviço:</strong> ${dt}</div>
      <div><strong>Técnico responsável:</strong> ${o.technician || '-'}</div>
      <div><strong>Contatos:</strong> ${o.contacts || state.companyProfile?.phone || '-'}</div>
      <div><strong>Total do Serviço:</strong> ${fmtMoney(o.total_amount)}</div>
    </div>
    <p class="no-print" style="margin-top:16px;text-align:center;"><button onclick="window.print()" style="padding:10px 20px;font-size:14px;cursor:pointer;">Imprimir / Salvar PDF</button></p>
  </body></html>`);
  w.document.close();
};

// Carrega Perfil e Ordens ao iniciar
loadCompanyProfile();
loadServiceOrders();
loadCashRegister();
// --- O.S. AUTOMÁTICA: PUXAR CLIENTES, SERVIÇOS E PRODUTOS ---
function syncOsSelectors() {
  const cSel = document.getElementById('os-client-select');
  if (cSel) {
    const cur = cSel.value;
    cSel.innerHTML = '<option value="">Puxar cliente cadastrado (opcional)...</option>' +
      (state.clients || []).map((c) => `<option value="${c.id}">${c.name}${c.phone ? ` — ${c.phone}` : ''}</option>`).join('');
    if (cur) cSel.value = cur;
  }

  const sSel = document.getElementById('os-service-select');
  if (sSel) {
    sSel.innerHTML = '<option value="">Adicionar serviço cadastrado...</option>' +
      (state.services || []).map((s) => `<option value="${s.id}">${s.name} — ${fmtMoney(s.price)}</option>`).join('');
  }

  const pSel = document.getElementById('os-product-select');
  if (pSel) {
    pSel.innerHTML = '<option value="">Adicionar produto / peça...</option>' +
      (state.products || []).map((p) => `<option value="${p.id}">${p.name} — ${fmtMoney(p.price)} (Est: ${p.stock})</option>`).join('');
  }
}

const osClientSel = document.getElementById('os-client-select');
if (osClientSel) {
  osClientSel.onchange = () => {
    const c = (state.clients || []).find((x) => x.id === osClientSel.value);
    if (!c) return;
    document.getElementById('os-client-name').value = c.name || '';
    document.getElementById('os-client-doc').value = c.document || '';
    document.getElementById('os-client-phone').value = c.phone || '';
    document.getElementById('os-client-address').value = c.address || '';
  };
}

const btnAddSvc = document.getElementById('btn-os-add-service');
if (btnAddSvc) {
  btnAddSvc.onclick = () => {
    const id = document.getElementById('os-service-select').value;
    const s = (state.services || []).find((x) => x.id === id);
    if (!s) return;
    const solEl = document.getElementById('os-solution');
    const line = `${s.name} (${fmtMoney(s.price)})`;
    solEl.value = solEl.value.trim() ? `${solEl.value.trim()}\n${line}` : line;

    const totalEl = document.getElementById('os-total');
    totalEl.value = (Number(totalEl.value || 0) + Number(s.price || 0)).toFixed(2);
    setAppMsg(`Serviço "${s.name}" adicionado à O.S.`);
  };
}

const btnAddProd = document.getElementById('btn-os-add-product');
if (btnAddProd) {
  btnAddProd.onclick = () => {
    const id = document.getElementById('os-product-select').value;
    const p = (state.products || []).find((x) => x.id === id);
    if (!p) return;
    const qty = Math.max(1, Number(document.getElementById('os-product-qty').value || 1));
    const sub = Number(p.price || 0) * qty;

    const partsEl = document.getElementById('os-parts');
    const line = `${qty}x ${p.name} (${fmtMoney(sub)})`;
    partsEl.value = partsEl.value.trim() ? `${partsEl.value.trim()}\n${line}` : line;

    const totalEl = document.getElementById('os-total');
    totalEl.value = (Number(totalEl.value || 0) + sub).toFixed(2);
    document.getElementById('os-product-qty').value = 1;
    setAppMsg(`Peça "${qty}x ${p.name}" adicionada à O.S.`);
  };
}

// Mantém os seletores sempre atualizados quando carregar Clientes, Serviços ou Produtos
const _osOrigClients = loadClients;
loadClients = async function () { await _osOrigClients(); syncOsSelectors(); };

const _osOrigServices = loadServices;
loadServices = async function () { await _osOrigServices(); syncOsSelectors(); };

const _osOrigProducts = loadProducts;
loadProducts = async function () { await _osOrigProducts(); syncOsSelectors(); };

// Sincroniza imediatamente ao abrir a página ou clicar na aba Ordem de Serviço
syncOsSelectors();
const osNavBtn = document.querySelector('.nav-btn[data-section="orders"]');
if (osNavBtn) {
  osNavBtn.addEventListener('click', syncOsSelectors);
}
// --- AUTOCOMPLETE AUTOMÁTICO NO CAMPO "Nome do Cliente" DA O.S. ---
function fillOsClientFields(c) {
  if (!c) return;
  document.getElementById('os-client-name').value = c.name || '';
  document.getElementById('os-client-doc').value = c.document || '';
  document.getElementById('os-client-phone').value = c.phone || '';
  document.getElementById('os-client-address').value = c.address || '';
  const sel = document.getElementById('os-client-select');
  if (sel) sel.value = c.id || '';
}

function syncOsClientDatalist() {
  const nameInput = document.getElementById('os-client-name');
  if (!nameInput) return;
  let dl = document.getElementById('os-clients-datalist');
  if (!dl) {
    dl = document.createElement('datalist');
    dl.id = 'os-clients-datalist';
    document.body.appendChild(dl);
    nameInput.setAttribute('list', 'os-clients-datalist');
  }
  dl.innerHTML = (state.clients || [])
    .map((c) => `<option value="${c.name}"></option>`)
    .join('');
}

const osNameInput = document.getElementById('os-client-name');
if (osNameInput) {
  osNameInput.addEventListener('input', () => {
    const val = osNameInput.value.trim().toLowerCase();
    if (!val) return;
    const match = (state.clients || []).find((c) => (c.name || '').trim().toLowerCase() === val);
    if (match) fillOsClientFields(match);
  });
}

// Reaproveita syncOsSelectors para sempre atualizar o datalist também
const _prevSyncOs = syncOsSelectors;
syncOsSelectors = function () {
  _prevSyncOs();
  syncOsClientDatalist();
};

syncOsSelectors();
// --- MENU DE PERFIL (AVATAR -> EMPRESA / SAIR) ---
function syncTopbarAvatar() {
  const img = document.getElementById('topbar-avatar-img');
  const txt = document.getElementById('topbar-avatar-initials');
  if (!img || !txt) return;

  const logo = state.companyProfile?.logo_data;
  if (logo) {
    img.src = logo;
    img.classList.remove('hidden');
    txt.classList.add('hidden');
  } else {
    const label = state.companyProfile?.name || document.getElementById('cash-operator-name')?.textContent || 'AR';
    txt.textContent = initials(label);
    img.classList.add('hidden');
    txt.classList.remove('hidden');
  }
}

const profileBtn = document.getElementById('btn-profile-menu');
const profileDropdown = document.getElementById('profile-dropdown');
const openCompanyBtn = document.getElementById('menu-open-company');

if (profileBtn && profileDropdown) {
  profileBtn.onclick = (e) => {
    e.stopPropagation();
    profileDropdown.classList.toggle('hidden');
  };
  document.addEventListener('click', (e) => {
    if (!profileDropdown.contains(e.target) && !profileBtn.contains(e.target)) {
      profileDropdown.classList.add('hidden');
    }
  });
}

if (openCompanyBtn) {
  openCompanyBtn.onclick = () => {
    profileDropdown.classList.add('hidden');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach((s) => s.classList.add('hidden'));
    document.getElementById('sec-company').classList.remove('hidden');
  };
}

// Atualiza o avatar sempre que carregar ou salvar o Perfil da Empresa
const _origLoadCompany = loadCompanyProfile;
loadCompanyProfile = async function () {
  await _origLoadCompany();
  syncTopbarAvatar();
};

const compFormEl = document.getElementById('company-form');
if (compFormEl) {
  const _origCompSubmit = compFormEl.onsubmit;
  compFormEl.onsubmit = async (e) => {
    await _origCompSubmit(e);
    syncTopbarAvatar();
  };
}

syncTopbarAvatar();
// --- CLICAR NA FOTO ABRE DIRETO A TELA EMPRESA ---
const directProfileBtn = document.getElementById('btn-profile-menu');
if (directProfileBtn) {
  directProfileBtn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach((s) => s.classList.add('hidden'));
    document.getElementById('sec-company').classList.remove('hidden');
  };
}

// Re-vincula o botão Sair que agora fica no final da tela Empresa
const logoutBtnBottom = document.getElementById('btn-logout');
if (logoutBtnBottom) {
  logoutBtnBottom.onclick = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (_) {}
    clearSession();
    showAuth();
  };
}
// --- FECHAMENTO MENSAL NO DASHBOARD ---
function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function renderMonthlyClosing() {
  const filterEl = document.getElementById('dash-month-filter');
  if (!filterEl) return;
  if (!filterEl.value) filterEl.value = getCurrentMonthStr();

  const targetMonth = filterEl.value; // YYYY-MM
  const txs = (state.transactions || []).filter((t) => {
    const rawDate = t.paid_at || t.created_at || '';
    return rawDate.slice(0, 7) === targetMonth;
  });

  const totalIn = txs.filter((t) => t.type === 'in').reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const totalOut = txs.filter((t) => t.type === 'out').reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const balance = totalIn - totalOut;

  document.getElementById('month-in').textContent = fmtMoney(totalIn);
  document.getElementById('month-out').textContent = fmtMoney(totalOut);
  const balEl = document.getElementById('month-balance');
  balEl.textContent = fmtMoney(balance);
  balEl.className = balance < 0 ? 'text-red' : 'text-green';
  document.getElementById('month-count').textContent = txs.length;

  const tbody = document.getElementById('month-methods-tbody');
  if (tbody) {
    const methods = ['pix', 'cash', 'card', 'transfer'].map((m) => {
      const mIn = txs.filter((t) => t.payment_method === m && t.type === 'in').reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const mOut = txs.filter((t) => t.payment_method === m && t.type === 'out').reduce((acc, t) => acc + Number(t.amount || 0), 0);
      return { method: m, mIn, mOut, net: mIn - mOut };
    });

    tbody.innerHTML = txs.length
      ? methods.map((row) => `
          <tr>
            <td><strong>${payLabel(row.method)}</strong></td>
            <td class="text-green">${fmtMoney(row.mIn)}</td>
            <td class="text-red">${fmtMoney(row.mOut)}</td>
            <td><strong>${fmtMoney(row.net)}</strong></td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" class="empty-row">Nenhum lançamento encontrado neste mês.</td></tr>';
  }
}

const dashMonthEl = document.getElementById('dash-month-filter');
if (dashMonthEl) {
  if (!dashMonthEl.value) dashMonthEl.value = getCurrentMonthStr();
  dashMonthEl.onchange = renderMonthlyClosing;
}

// Atualiza o fechamento mensal sempre que carregar transações ou clicar na aba Resumo
const _monthlyOrigLoadTx = loadTransactions;
loadTransactions = async function () {
  await _monthlyOrigLoadTx();
  renderMonthlyClosing();
};

const dashNavBtn = document.querySelector('.nav-btn[data-section="dashboard"]');
if (dashNavBtn) {
  dashNavBtn.addEventListener('click', renderMonthlyClosing);
}

renderMonthlyClosing();
// --- COPIAR LINK PÚBLICO DE AGENDAMENTO ---
const copyBookBtn = document.getElementById('btn-copy-booking-link');
if (copyBookBtn) {
  copyBookBtn.onclick = async () => {
    const url = `${window.location.origin}/agendar.html?empresa=${state.tenantId}`;
    try {
      await navigator.clipboard.writeText(url);
      setAppMsg('Link de agendamento copiado! Envie para seus clientes.');
    } catch (_) {
      prompt('Copie o link de agendamento:', url);
    }
  };
}
// --- GESTÃO DE EQUIPE / PROFISSIONAIS ---
const roleLabel = (r) => ({
  owner: 'Proprietário',
  admin: 'Administrador',
  manager: 'Gerente',
  staff: 'Profissional',
}[r] || r || 'Profissional');

async function loadTeamUsers() {
  const tbody = document.getElementById('team-tbody');
  if (!tbody) return;
  try {
    const res = await api('/team/users');
    const rows = res.data || res || [];
    tbody.innerHTML = rows.length
      ? rows.map((u) => `
          <tr>
            <td><span class="avatar">${initials(u.name)}</span><strong>${u.name}</strong></td>
            <td>${u.email}</td>
            <td><span class="badge">${roleLabel(u.role || u.pivot?.role)}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="3" class="empty-row">Nenhum profissional cadastrado ainda.</td></tr>';
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="3" class="empty-row">${err.message}</td></tr>`;
  }
}

const teamForm = document.getElementById('team-form');
if (teamForm) {
  teamForm.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/team/users', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('team-name').value.trim(),
          email: document.getElementById('team-email').value.trim(),
          password: document.getElementById('team-password').value,
          role: document.getElementById('team-role').value,
        }),
      });
      e.target.reset();
      await loadTeamUsers();
      setAppMsg('Profissional cadastrado com sucesso! Ele já pode fazer login.');
    } catch (err) {
      setAppMsg(err.message, true);
    }
  };
}

// Carrega a equipe sempre que abrir a tela Empresa
const _teamProfileBtn = document.getElementById('btn-profile-menu');
if (_teamProfileBtn) {
  _teamProfileBtn.addEventListener('click', loadTeamUsers);
}
// --- EDIÇÃO INLINE (CLIENTES, SERVIÇOS E PRODUTOS) ---
const editingIds = { client: null, service: null, product: null };

function resetFormEdit(kind, formId, btnText) {
  editingIds[kind] = null;
  const form = document.getElementById(formId);
  if (form) {
    form.reset();
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.textContent = btnText;
  }
}

window.editClient = (id) => {
  const c = state.clients.find((x) => x.id === id);
  if (!c) return;
  editingIds.client = id;
  document.getElementById('client-name').value = c.name || '';
  document.getElementById('client-document').value = c.document || '';
  document.getElementById('client-email').value = c.email || '';
  document.getElementById('client-phone').value = c.phone || '';
  document.getElementById('client-birth-date').value = c.birth_date || '';
  document.getElementById('client-address').value = c.address || '';
  const form = document.getElementById('client-form');
  form.querySelector('button[type="submit"]').textContent = 'Atualizar cliente';
  document.getElementById('client-form-wrap').classList.remove('hidden');
  document.getElementById('client-name').focus();
};

window.editService = (id) => {
  const s = state.services.find((x) => x.id === id);
  if (!s) return;
  editingIds.service = id;
  document.getElementById('service-name').value = s.name || '';
  document.getElementById('service-duration').value = s.duration_minutes || 30;
  document.getElementById('service-price').value = s.price || 0;
  const form = document.getElementById('service-form');
  form.querySelector('button[type="submit"]').textContent = 'Atualizar serviço';
  document.getElementById('service-form-wrap').classList.remove('hidden');
  document.getElementById('service-name').focus();
};

window.editProduct = (id) => {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  editingIds.product = id;
  document.getElementById('product-name').value = p.name || '';
  document.getElementById('product-sku').value = p.sku || '';
  document.getElementById('product-price').value = p.price || 0;
  document.getElementById('product-stock').value = p.stock ?? 0;
  const form = document.getElementById('product-form');
  form.querySelector('button[type="submit"]').textContent = 'Atualizar produto';
  document.getElementById('product-form-wrap').classList.remove('hidden');
  document.getElementById('product-name').focus();
};

// Re-escreve renderizações para incluir botão Editar ao lado de Excluir
const _origRenderClientsEdit = renderClients;
renderClients = function () {
  _origRenderClientsEdit();
  const tbody = document.getElementById('clients-tbody');
  if (!tbody) return;
  const q = (document.getElementById('search-clients').value || '').toLowerCase();
  const rows = state.clients.filter((c) =>
    `${c.name} ${c.document || ''} ${c.email || ''} ${c.phone || ''}`.toLowerCase().includes(q)
  );
  if (!rows.length) return;
  tbody.innerHTML = rows.map((c) => `
    <tr>
      <td><span class="avatar">${initials(c.name)}</span><strong>${c.name}</strong></td>
      <td>${c.document || '-'}</td>
      <td>${c.phone || '-'}</td>
      <td>${c.email || '-'}</td>
      <td>${c.birth_date || '-'}</td>
      <td>${c.address || '-'}</td>
      <td class="col-action" style="white-space:nowrap;">
        <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:0.8rem;" onclick="editClient('${c.id}')">Editar</button>
        <button type="button" class="btn-danger-sm" onclick="removeItem('/clients/${c.id}', loadClients, 'Cliente removido.')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

const _origRenderServicesEdit = renderServices;
renderServices = function () {
  _origRenderServicesEdit();
  const tbody = document.getElementById('services-tbody');
  if (!tbody) return;
  const q = (document.getElementById('search-services').value || '').toLowerCase();
  const rows = state.services.filter((s) => (s.name || '').toLowerCase().includes(q));
  if (!rows.length) return;
  tbody.innerHTML = rows.map((s) => `
    <tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.duration_minutes} min</td>
      <td><strong>${fmtMoney(s.price)}</strong></td>
      <td class="col-action" style="white-space:nowrap;">
        <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:0.8rem;" onclick="editService('${s.id}')">Editar</button>
        <button type="button" class="btn-danger-sm" onclick="removeItem('/services/${s.id}', loadServices, 'Serviço removido.')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

const _origRenderProductsEdit = renderProducts;
renderProducts = function () {
  _origRenderProductsEdit();
  const tbody = document.getElementById('products-tbody');
  if (!tbody) return;
  const q = (document.getElementById('search-products').value || '').toLowerCase();
  const rows = state.products.filter((p) => `${p.name} ${p.sku || ''}`.toLowerCase().includes(q));
  if (!rows.length) return;
  tbody.innerHTML = rows.map((p) => `
    <tr>
      <td><strong>${p.name}</strong></td>
      <td>${p.sku || '-'}</td>
      <td><strong>${fmtMoney(p.price)}</strong></td>
      <td><span class="badge">${p.stock} un.</span></td>
      <td class="col-action" style="white-space:nowrap;">
        <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:0.8rem;" onclick="editProduct('${p.id}')">Editar</button>
        <button type="button" class="btn-danger-sm" onclick="removeItem('/products/${p.id}', loadProducts, 'Produto removido.')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

// Submits com suporte a PATCH (editar) ou POST (novo)
document.getElementById('client-form').onsubmit = async (e) => {
  e.preventDefault();
  const isEdit = Boolean(editingIds.client);
  try {
    await api(isEdit ? `/clients/${editingIds.client}` : '/clients', {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify({
        name: document.getElementById('client-name').value.trim(),
        document: document.getElementById('client-document').value.trim() || null,
        email: document.getElementById('client-email').value.trim() || null,
        phone: document.getElementById('client-phone').value.trim() || null,
        birth_date: document.getElementById('client-birth-date').value || null,
        address: document.getElementById('client-address').value.trim() || null,
      }),
    });
    resetFormEdit('client', 'client-form', 'Salvar cliente');
    document.getElementById('client-form-wrap').classList.add('hidden');
    await loadClients();
    setAppMsg(isEdit ? 'Cliente atualizado com sucesso.' : 'Cliente salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('service-form').onsubmit = async (e) => {
  e.preventDefault();
  const isEdit = Boolean(editingIds.service);
  try {
    await api(isEdit ? `/services/${editingIds.service}` : '/services', {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify({
        name: document.getElementById('service-name').value.trim(),
        duration_minutes: Number(document.getElementById('service-duration').value),
        price: Number(document.getElementById('service-price').value),
      }),
    });
    resetFormEdit('service', 'service-form', 'Salvar serviço');
    document.getElementById('service-form-wrap').classList.add('hidden');
    await loadServices();
    setAppMsg(isEdit ? 'Serviço atualizado com sucesso.' : 'Serviço salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

document.getElementById('product-form').onsubmit = async (e) => {
  e.preventDefault();
  const isEdit = Boolean(editingIds.product);
  try {
    await api(isEdit ? `/products/${editingIds.product}` : '/products', {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify({
        name: document.getElementById('product-name').value.trim(),
        sku: document.getElementById('product-sku').value.trim() || null,
        price: Number(document.getElementById('product-price').value),
        stock: Number(document.getElementById('product-stock').value || 0),
      }),
    });
    resetFormEdit('product', 'product-form', 'Salvar produto');
    document.getElementById('product-form-wrap').classList.add('hidden');
    await loadProducts();
    setAppMsg(isEdit ? 'Produto atualizado com sucesso.' : 'Produto salvo com sucesso.');
  } catch (err) {
    setAppMsg(err.message, true);
  }
};

// Atualiza tabelas imediatamente
renderClients();
renderServices();
renderProducts();
// --- CONTROLE DE ACESSO POR PERFIL (RBAC NO FRONTEND) ---
function applyRolePermissions(userRole) {
  const role = (userRole || 'owner').toLowerCase();
  const isManager = ['owner', 'admin', 'manager'].includes(role);

  // Esconde Fechamento Mensal e cards financeiros gerais de quem é apenas Profissional
  const dashMonthPanel = document.getElementById('dash-month-filter')?.closest('.panel');
  if (dashMonthPanel) dashMonthPanel.classList.toggle('hidden', !isManager);

  const sumInCard = document.getElementById('sum-in')?.closest('.card');
  const sumOutCard = document.getElementById('sum-out')?.closest('.card');
  const sumBalCard = document.getElementById('sum-balance')?.closest('.card');
  [sumInCard, sumOutCard, sumBalCard].forEach((el) => {
    if (el) el.classList.toggle('hidden', !isManager);
  });

  // Esconde gestão de Equipe e edição de dados da Empresa de quem é apenas Profissional
  const teamPanel = document.getElementById('team-form')?.closest('.panel');
  if (teamPanel) teamPanel.classList.toggle('hidden', !['owner', 'admin'].includes(role));

  const compSaveBtn = document.querySelector('#company-form button[type="submit"]');
  if (compSaveBtn) compSaveBtn.classList.toggle('hidden', !['owner', 'admin'].includes(role));
}

async function syncCurrentUserRole() {
  try {
    const me = await api('/auth/me');
    const role = me?.user?.role || me?.role || me?.membership?.role || 'owner';
    state.userRole = role;
    applyRolePermissions(role);
  } catch (_) {}
}

// Re-aplica sempre que abrir o app
const _rbacOrigShowApp = showApp;
showApp = function () {
  _rbacOrigShowApp();
  syncCurrentUserRole();
};

if (state.token && state.tenantId) syncCurrentUserRole();
// --- ROTINA DE TRABALHO, INTERVALO 30 MIN E EXCEÇÕES/FERIADOS ---
function renderExceptions(list) {
  const tbody = document.getElementById('exceptions-tbody');
  if (!tbody) return;
  tbody.innerHTML = (list && list.length)
    ? list.map((ex) => `
        <tr>
          <td><strong>${ex.date}</strong></td>
          <td>${ex.is_closed ? '<span class="badge badge-out">Fechado</span>' : `<span class="badge badge-in">${ex.start_time} às ${ex.end_time}</span>`}</td>
          <td>${ex.reason || '-'}</td>
          <td class="col-action"><button type="button" class="btn-danger-sm" onclick="removeItem('/schedule-exceptions/${ex.id}', loadCompanyProfile, 'Exceção removida.')">Excluir</button></td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" class="empty-row">Nenhum feriado ou horário especial cadastrado.</td></tr>';
}

const _routineOrigLoadCompany = loadCompanyProfile;
loadCompanyProfile = async function () {
  try {
    const res = await api('/company-profile');
    state.companyProfile = res.data || null;
    if (state.companyProfile) {
      document.getElementById('comp-name').value = state.companyProfile.name || '';
      document.getElementById('comp-doc').value = state.companyProfile.document || '';
      document.getElementById('comp-phone').value = state.companyProfile.phone || '';
      document.getElementById('comp-email').value = state.companyProfile.email || '';
      document.getElementById('comp-address').value = state.companyProfile.address || '';
      if (state.companyProfile.logo_data) {
        document.getElementById('comp-logo-preview').src = state.companyProfile.logo_data;
      }
      if (document.getElementById('work-start')) {
        document.getElementById('work-start').value = state.companyProfile.work_start || '09:00';
        document.getElementById('work-end').value = state.companyProfile.work_end || '21:00';
        document.getElementById('slot-interval').value = String(state.companyProfile.slot_interval || 30);
        const days = (state.companyProfile.work_days || '1,2,3,4,5,6').split(',');
        document.querySelectorAll('.work-day-cb').forEach((cb) => {
          cb.checked = days.includes(cb.value);
        });
      }
    }
    renderExceptions(res.exceptions || []);
    if (typeof syncTopbarAvatar === 'function') syncTopbarAvatar();
  } catch (_) {}
};

const routineForm = document.getElementById('schedule-routine-form');
if (routineForm) {
  routineForm.onsubmit = async (e) => {
    e.preventDefault();
    const checkedDays = Array.from(document.querySelectorAll('.work-day-cb:checked')).map((cb) => cb.value).join(',');
    try {
      await api('/company-profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('comp-name').value.trim() || state.companyProfile?.name || 'Minha Empresa',
          work_start: document.getElementById('work-start').value,
          work_end: document.getElementById('work-end').value,
          slot_interval: Number(document.getElementById('slot-interval').value),
          work_days: checkedDays,
        }),
      });
      await loadCompanyProfile();
      setAppMsg('Rotina de trabalho salva com sucesso!');
    } catch (err) {
      setAppMsg(err.message, true);
    }
  };
}

const excForm = document.getElementById('exception-form');
if (excForm) {
  excForm.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/schedule-exceptions', {
        method: 'POST',
        body: JSON.stringify({
          date: document.getElementById('exc-date').value,
          is_closed: document.getElementById('exc-closed').value === '1',
          start_time: document.getElementById('exc-start').value,
          end_time: document.getElementById('exc-end').value,
          reason: document.getElementById('exc-reason').value.trim() || null,
        }),
      });
      e.target.reset();
      await loadCompanyProfile();
      setAppMsg('Data especial / feriado salvo!');
    } catch (err) {
      setAppMsg(err.message, true);
    }
  };
}

// Bloqueia data/hora no passado também no agendamento interno
const apptInput = document.getElementById('appt-start');
if (apptInput) {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  apptInput.min = now.toISOString().slice(0, 16);
}

// --- AGENDA DE ALTO DESEMPENHO (VERSÃO SEGURA) ---
function apptStatusBadgeSafe(st) {
  const map = {
    scheduled: { label: 'Agendado', cls: '' },
    confirmed: { label: 'Confirmado', cls: 'badge-in' },
    completed: { label: 'Concluído', cls: 'badge-in' },
    cancelled: { label: 'Cancelado (Livre)', cls: 'badge-out' },
  };
  const info = map[st] || { label: st || 'Agendado', cls: '' };
  return `<span class="badge ${info.cls}">${info.label}</span>`;
}

window.updateApptStatus = async (id, status) => {
  try {
    const res = await api(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (typeof loadAppointments === 'function') await loadAppointments();
    if (typeof setAppMsg === 'function') setAppMsg(res.message || 'Status atualizado.');
  } catch (err) {
    if (typeof setAppMsg === 'function') setAppMsg(err.message, true);
  }
};

window.openApptWhatsapp = (phone, name, startsAt, serviceName) => {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return setAppMsg('Este cliente não possui telefone cadastrado.', true);
  const full = digits.length <= 11 ? `55${digits}` : digits;
  const dt = startsAt ? new Date(startsAt).toLocaleString('pt-BR') : '';
  const msg = encodeURIComponent(`Olá ${name || ''}! Passando para confirmar seu agendamento de ${serviceName || 'serviço'} em ${dt}.`);
  window.open(`https://wa.me/${full}?text=${msg}`, '_blank');
};

renderAppointments = function () {
  const tbody = document.getElementById('appointments-tbody');
  if (!tbody) return;
  const q = (document.getElementById('search-appointments')?.value || '').toLowerCase();
  const list = state.appointments || [];
  const rows = list.filter((a) => {
    const txt = `${a.client?.name || ''} ${a.service?.name || ''} ${a.status || ''}`.toLowerCase();
    return txt.includes(q);
  });

  const badge = document.getElementById('badge-appointments');
  if (badge) badge.textContent = list.length;

  tbody.innerHTML = rows.length
    ? rows.map((a) => {
        const dt = a.starts_at ? new Date(a.starts_at).toLocaleString('pt-BR') : '-';
        const cName = a.client?.name || '-';
        const cPhone = a.client?.phone || '';
        const sName = a.service?.name || '-';
        const isCancelled = a.status === 'cancelled';
        return `
          <tr style="${isCancelled ? 'opacity:0.65;' : ''}">
            <td><strong>${cName}</strong></td>
            <td>${sName}</td>
            <td>${dt}</td>
            <td>${apptStatusBadgeSafe(a.status)}</td>
            <td class="col-action" style="white-space:nowrap;">
              ${cPhone ? `<button type="button" class="btn-ghost" style="padding:4px 8px;font-size:0.78rem;" onclick="openApptWhatsapp('${cPhone}','${cName.replace(/'/g, '')}','${a.starts_at}','${sName.replace(/'/g, '')}')">WhatsApp</button>` : ''}
              ${!isCancelled && a.status !== 'completed' ? `<button type="button" class="btn-ghost" style="padding:4px 8px;font-size:0.78rem;" onclick="updateApptStatus('${a.id}','completed')">Concluir</button>` : ''}
              ${!isCancelled ? `<button type="button" class="btn-danger-sm" style="padding:4px 8px;font-size:0.78rem;" onclick="updateApptStatus('${a.id}','cancelled')">Cancelar</button>` : `<button type="button" class="btn-ghost" style="padding:4px 8px;font-size:0.78rem;" onclick="updateApptStatus('${a.id}','scheduled')">Reativar</button>`}
            </td>
          </tr>
        `;
      }).join('')
    : '<tr><td colspan="5" class="empty-row">Nenhum agendamento encontrado.</td></tr>';
};

if (typeof state !== 'undefined' && state.token && state.tenantId && typeof loadAppointments === 'function') {
  loadAppointments();
}
// --- ESTOQUE INTUITIVO: ENTRADA/SAÍDA RÁPIDA + HISTÓRICO DE MOVIMENTAÇÕES ---
let stockMoveType = 'in';

function stockHistKey() {
  return `ainreis_stock_hist_${state.tenantId || 'default'}`;
}

function getStockHistory() {
  try {
    return JSON.parse(localStorage.getItem(stockHistKey()) || '[]');
  } catch (_) {
    return [];
  }
}

function saveStockMove(move) {
  const list = getStockHistory();
  list.unshift(move);
  localStorage.setItem(stockHistKey(), JSON.stringify(list.slice(0, 200)));
}

function syncStockProductSelect() {
  const sel = document.getElementById('sq-product');
  if (!sel) return;
  sel.innerHTML = '<option value="">Selecione o produto *</option>' +
    (state.products || []).map((p) => `<option value="${p.id}">${p.name} (Atual: ${p.stock} un.)</option>`).join('');
}

function renderStockHistory() {
  const tbody = document.getElementById('stock-history-tbody');
  if (!tbody) return;
  const rows = getStockHistory();
  tbody.innerHTML = rows.length
    ? rows.map((r) => `
        <tr>
          <td><span class="badge ${r.type === 'in' ? 'badge-in' : 'badge-out'}">${r.type === 'in' ? '+ Entrada' : '- Saída'}</span></td>
          <td>${new Date(r.at).toLocaleString('pt-BR')}</td>
          <td><strong>${r.productName}</strong></td>
          <td><strong>${r.type === 'in' ? '+' : '-'}${r.qty} un.</strong></td>
          <td>${r.reason}</td>
          <td>${r.note || '-'}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="6" class="empty-row">Nenhuma movimentação registrada ainda.</td></tr>';
}

function openStockQuick(type) {
  stockMoveType = type;
  syncStockProductSelect();
  document.getElementById('stock-quick-panel').classList.remove('hidden');
  document.getElementById('stock-quick-title').textContent = type === 'in' ? '+ Entrada de Estoque' : '- Saída de Estoque';
  const btn = document.getElementById('sq-submit-btn');
  btn.textContent = type === 'in' ? 'Confirmar Entrada' : 'Confirmar Saída';
  btn.style.background = type === 'in' ? '#0284c7' : '#b91c1c';
}

const btnStockIn = document.getElementById('btn-stock-in');
const btnStockOut = document.getElementById('btn-stock-out');
const btnCloseSq = document.getElementById('btn-close-stock-quick');
if (btnStockIn) btnStockIn.onclick = () => openStockQuick('in');
if (btnStockOut) btnStockOut.onclick = () => openStockQuick('out');
if (btnCloseSq) btnCloseSq.onclick = () => document.getElementById('stock-quick-panel').classList.add('hidden');

// Sub-abas: Estoque por produto vs Movimentações
const tabStockProd = document.getElementById('tab-stock-products');
const tabStockHist = document.getElementById('tab-stock-history');
if (tabStockProd && tabStockHist) {
  const prodWrap = document.getElementById('products-tbody')?.closest('.table-wrap');
  const histWrap = document.getElementById('stock-history-wrap');

  tabStockProd.onclick = () => {
    tabStockProd.style.borderBottomColor = 'var(--accent)';
    tabStockProd.style.color = 'var(--text)';
    tabStockHist.style.borderBottomColor = 'transparent';
    tabStockHist.style.color = 'var(--muted)';
    if (prodWrap) prodWrap.classList.remove('hidden');
    if (histWrap) histWrap.classList.add('hidden');
  };

  tabStockHist.onclick = () => {
    tabStockHist.style.borderBottomColor = 'var(--accent)';
    tabStockHist.style.color = 'var(--text)';
    tabStockProd.style.borderBottomColor = 'transparent';
    tabStockProd.style.color = 'var(--muted)';
    if (prodWrap) prodWrap.classList.add('hidden');
    if (histWrap) histWrap.classList.remove('hidden');
    renderStockHistory();
  };
}

// Submit da Entrada / Saída rápida
const sqForm = document.getElementById('stock-quick-form');
if (sqForm) {
  sqForm.onsubmit = async (e) => {
    e.preventDefault();
    const productId = document.getElementById('sq-product').value;
    const qty = Number(document.getElementById('sq-qty').value || 0);
    const reason = document.getElementById('sq-reason').value;
    const note = document.getElementById('sq-note').value.trim();

    const prod = (state.products || []).find((p) => p.id === productId);
    if (!prod || qty <= 0) return setAppMsg('Selecione um produto e uma quantidade válida.', true);

    const newStock = stockMoveType === 'in'
      ? Number(prod.stock || 0) + qty
      : Math.max(0, Number(prod.stock || 0) - qty);

    try {
      await api(`/products/${prod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: newStock }),
      });
      saveStockMove({
        type: stockMoveType,
        at: new Date().toISOString(),
        productName: prod.name,
        qty,
        reason,
        note,
      });
      e.target.reset();
      document.getElementById('stock-quick-panel').classList.add('hidden');
      await loadProducts();
      renderStockHistory();
      setAppMsg(`Estoque atualizado! ${prod.name}: ${newStock} un.`);
    } catch (err) {
      setAppMsg(err.message, true);
    }
  };
}
// --- FORCAR TELA DE LOGIN AO ABRIR PELO ATALHO (?login=1) ---
const forceLoginParam = new URLSearchParams(window.location.search).get('login');
if (forceLoginParam === '1') {
  if (typeof clearSession === 'function') {
    clearSession();
  } else {
    localStorage.removeItem('ainreis_token');
    localStorage.removeItem('ainreis_tenant_id');
    localStorage.clear();
  }
  window.history.replaceState({}, document.title, window.location.pathname);
  if (typeof showAuth === 'function') showAuth();
}