import { signIn, signUp, signOut, onAuthChange } from './auth.js';
import {
  getTransactions,
  createTransaction,
  deleteTransaction,
  getGoals,
  createGoal,
  updateGoalAmount
} from './db.js';

const authView = document.getElementById('auth-view');
const appView = document.getElementById('app-view');
const authForm = document.getElementById('auth-form');
const authMessage = document.getElementById('auth-message');
const btnRegister = document.getElementById('btn-register');
const btnLogout = document.getElementById('btn-logout');
const btnExport = document.getElementById('btn-export');
const userEmailEl = document.getElementById('user-email');

const txForm = document.getElementById('tx-form');
const txTbody = document.getElementById('tx-tbody');
const filterMonth = document.getElementById('filter-month');
const filterType = document.getElementById('filter-type');

const goalForm = document.getElementById('goal-form');
const goalsList = document.getElementById('goals-list');

const kpiBalance = document.getElementById('kpi-balance');
const kpiIngresos = document.getElementById('kpi-ingresos');
const kpiGastos = document.getElementById('kpi-gastos');
const kpiAhorro = document.getElementById('kpi-ahorro');

let transactions = [];
let goals = [];
let chartInstance = null;

const today = new Date();
document.getElementById('tx-date').value = today.toISOString().split('T')[0];
filterMonth.value = today.toISOString().slice(0, 7);

function formatMoney(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.textContent = 'Verificando acceso...';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  const { error } = await signIn(email, password);
  if (error) authMessage.textContent = error.message;
});

btnRegister.addEventListener('click', async () => {
  authMessage.textContent = 'Creando cuenta...';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  const { error } = await signUp(email, password);
  authMessage.textContent = error
    ? error.message
    : 'Cuenta registrada. Revisa tu correo si tienes confirmación activa o inicia sesión.';
});

btnLogout.addEventListener('click', async () => {
  await signOut();
});

onAuthChange(async (session) => {
  if (session?.user) {
    authView.classList.add('hidden');
    appView.classList.remove('hidden');
    userEmailEl.textContent = session.user.email;
    authMessage.textContent = '';
    await refreshAll();
  } else {
    appView.classList.add('hidden');
    authView.classList.remove('hidden');
  }
});

async function refreshAll() {
  [transactions, goals] = await Promise.all([getTransactions(), getGoals()]);
  renderDashboard();
  renderGoals();
}

function getFilteredTransactions() {
  const selectedMonth = filterMonth.value;
  const selectedType = filterType.value;

  return transactions.filter((item) => {
    const matchMonth = !selectedMonth || item.fecha?.startsWith(selectedMonth);
    const matchType = selectedType === 'todos' || item.tipo === selectedType;
    return matchMonth && matchType;
  });
}

function renderDashboard() {
  const filtered = getFilteredTransactions();

  let ingresosMes = 0;
  let gastosMes = 0;

  transactions.forEach((item) => {
    const monto = Number(item.monto) || 0;
    if (item.fecha?.startsWith(filterMonth.value)) {
      if (item.tipo === 'ingreso') ingresosMes += monto;
      if (item.tipo === 'gasto') gastosMes += monto;
    }
  });

  const balance = ingresosMes - gastosMes;
  const ahorroPct =
    ingresosMes > 0 ? Math.max(0, Math.round(((ingresosMes - gastosMes) / ingresosMes) * 100)) : 0;

  kpiBalance.textContent = formatMoney(balance);
  kpiIngresos.textContent = formatMoney(ingresosMes);
  kpiGastos.textContent = formatMoney(gastosMes);
  kpiAhorro.textContent = `${ahorroPct}%`;

  txTbody.innerHTML = filtered.length
    ? filtered
        .map(
          (item) => `
        <tr>
          <td>${item.fecha}</td>
          <td>${item.descripcion}</td>
          <td>${item.categoria}</td>
          <td>${item.tipo === 'ingreso' ? 'Ingreso' : 'Gasto'}</td>
          <td class="right ${item.tipo === 'ingreso' ? 'positive' : 'negative'}">
            ${item.tipo === 'ingreso' ? '+' : '-'}${formatMoney(item.monto)}
          </td>
          <td class="right">
            <button class="btn-delete" data-id="${item.id}">Eliminar</button>
          </td>
        </tr>
      `
        )
        .join('')
    : `<tr><td colspan="6">No hay movimientos para el filtro seleccionado.</td></tr>`;

  document.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteTransaction(btn.dataset.id);
      transactions = await getTransactions();
      renderDashboard();
    });
  });

  renderExpenseChart(filtered.filter((t) => t.tipo === 'gasto'));
}

function renderExpenseChart(expenses) {
  const ctx = document.getElementById('expense-chart');
  const totalsByCategory = {};

  expenses.forEach((item) => {
    totalsByCategory[item.categoria] =
      (totalsByCategory[item.categoria] || 0) + Number(item.monto || 0);
  });

  const labels = Object.keys(totalsByCategory);
  const values = Object.values(totalsByCategory);

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels.length ? labels : ['Sin gastos'],
      datasets: [
        {
          data: values.length ? values : [1],
          backgroundColor: ['#3b6ea5', '#4b82bd', '#6c8ebf', '#5b7c8d', '#7c8b99', '#8c9ba5'],
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#9aa5b1' }
        }
      }
    }
  });
}

function renderGoals() {
  goalsList.innerHTML = goals.length
    ? goals
        .map((goal) => {
          const actual = Number(goal.monto_actual) || 0;
          const objetivo = Number(goal.monto_objetivo) || 1;
          const pct = Math.min(100, Math.round((actual / objetivo) * 100));

          return `
          <div class="goal-item">
            <div class="goal-top">
              <span>${goal.nombre}</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <div class="goal-footer">
              <span>${formatMoney(actual)} / ${formatMoney(objetivo)}</span>
              <button class="btn btn-secondary btn-abonar" data-id="${goal.id}" data-actual="${actual}">
                + $50.000
              </button>
            </div>
          </div>
        `;
        })
        .join('')
    : '<p class="status-msg">Aún no has creado metas de ahorro.</p>';

  document.querySelectorAll('.btn-abonar').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextVal = Number(btn.dataset.actual) + 50000;
      await updateGoalAmount(btn.dataset.id, nextVal);
      goals = await getGoals();
      renderGoals();
    });
  });
}

txForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    descripcion: document.getElementById('tx-desc').value.trim(),
    monto: Number(document.getElementById('tx-amount').value),
    tipo: document.getElementById('tx-type').value,
    categoria: document.getElementById('tx-category').value,
    fecha: document.getElementById('tx-date').value
  };

  await createTransaction(payload);
  txForm.reset();
  document.getElementById('tx-date').value = today.toISOString().split('T')[0];
  transactions = await getTransactions();
  renderDashboard();
});

goalForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    nombre: document.getElementById('goal-name').value.trim(),
    monto_objetivo: Number(document.getElementById('goal-target').value),
    monto_actual: 0
  };

  await createGoal(payload);
  goalForm.reset();
  goals = await getGoals();
  renderGoals();
});

filterMonth.addEventListener('change', renderDashboard);
filterType.addEventListener('change', renderDashboard);

btnExport.addEventListener('click', () => {
  const rows = getFilteredTransactions();
  const csvLines = [
    ['Fecha', 'Descripcion', 'Categoria', 'Tipo', 'Monto'].join(','),
    ...rows.map((r) =>
      [r.fecha, `"${r.descripcion.replace(/"/g, '""')}"`, r.categoria, r.tipo, r.monto].join(',')
    )
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `movimientos-${filterMonth.value || 'todos'}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});