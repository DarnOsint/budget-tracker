const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Housing', 'Entertainment', 'Health', 'Shopping', 'Bills', 'Education', 'Other'];
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'];
const COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#3b82f6','#8b5cf6','#ec4899','#6b7280','#14b8a6','#f43f5e','#a855f7'];

let transactions = JSON.parse(localStorage.getItem('budget_transactions') || '[]');
let currentType = 'expense';

const $ = id => document.getElementById(id);

// Set default month filter to current month
const now = new Date();
$('filter-month').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
$('date').value = now.toISOString().split('T')[0];

// Populate categories
function populateCategories() {
    const cats = currentType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    $('category').innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
}
populateCategories();

// Type toggle
document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentType = btn.dataset.type;
        populateCategories();
    });
});

// Modal
$('add-btn').addEventListener('click', () => {
    $('modal-overlay').classList.remove('hidden');
    $('amount').focus();
});

$('cancel-btn').addEventListener('click', () => {
    $('modal-overlay').classList.add('hidden');
    $('transaction-form').reset();
    $('date').value = now.toISOString().split('T')[0];
});

$('modal-overlay').addEventListener('click', e => {
    if (e.target === $('modal-overlay')) {
        $('cancel-btn').click();
    }
});

// Save transaction
$('transaction-form').addEventListener('submit', e => {
    e.preventDefault();
    const transaction = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        type: currentType,
        amount: parseFloat($('amount').value),
        category: $('category').value,
        date: $('date').value,
        note: $('note').value.trim()
    };
    transactions.push(transaction);
    save();
    render();
    $('cancel-btn').click();
});

// Delete
function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    save();
    render();
}

// Save to localStorage
function save() {
    localStorage.setItem('budget_transactions', JSON.stringify(transactions));
}

// Get filtered transactions
function getFiltered() {
    const month = $('filter-month').value;
    if (!month) return transactions;
    return transactions.filter(t => t.date.startsWith(month));
}

// Render
function render() {
    const filtered = getFiltered();

    const income = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const balance = income - expenses;

    $('total-income').textContent = `$${income.toFixed(2)}`;
    $('total-expenses').textContent = `$${expenses.toFixed(2)}`;
    $('net-balance').textContent = `$${balance.toFixed(2)}`;
    $('net-balance').style.color = balance >= 0 ? 'var(--green)' : 'var(--red)';

    // Transactions list
    const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date));
    if (sorted.length === 0) {
        $('transactions-list').innerHTML = '';
        $('no-transactions').style.display = 'block';
    } else {
        $('no-transactions').style.display = 'none';
        $('transactions-list').innerHTML = sorted.map(t => `
            <div class="transaction-item">
                <div class="left">
                    <span class="category-tag">${t.category}</span>
                    <span class="note">${t.note || t.category}</span>
                    <span class="date">${new Date(t.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
                <div class="right">
                    <span class="amount ${t.type}">${t.type === 'income' ? '+' : '-'}$${t.amount.toFixed(2)}</span>
                    <button class="delete-btn" onclick="deleteTransaction('${t.id}')" title="Delete">✕</button>
                </div>
            </div>
        `).join('');
    }

    drawPieChart(filtered);
}

// Pie Chart
function drawPieChart(data) {
    const canvas = $('pie-chart');
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const cx = size / 2, cy = size / 2, r = size / 2 - 10;

    ctx.clearRect(0, 0, size, size);

    const expenseData = data.filter(t => t.type === 'expense');
    const byCategory = {};
    expenseData.forEach(t => {
        byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });

    const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((s, e) => s + e[1], 0);

    if (total === 0) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No expenses', cx, cy);
        $('chart-legend').innerHTML = '';
        return;
    }

    let startAngle = -Math.PI / 2;
    entries.forEach(([cat, amount], i) => {
        const slice = (amount / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, startAngle, startAngle + slice);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();
        startAngle += slice;
    });

    // Center circle (donut)
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`$${total.toFixed(0)}`, cx, cy + 6);

    // Legend
    $('chart-legend').innerHTML = entries.map(([cat, amount], i) => `
        <div class="legend-item">
            <span class="legend-color" style="background:${COLORS[i % COLORS.length]}"></span>
            <span class="legend-label">${cat}</span>
            <span class="legend-value">$${amount.toFixed(2)} (${((amount/total)*100).toFixed(0)}%)</span>
        </div>
    `).join('');
}

// Export CSV
$('export-btn').addEventListener('click', () => {
    const filtered = getFiltered();
    if (filtered.length === 0) return alert('No transactions to export');
    const header = 'Date,Type,Category,Amount,Note\n';
    const rows = filtered.map(t => `${t.date},${t.type},${t.category},${t.amount},"${t.note || ''}"`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `budget-${$('filter-month').value || 'all'}.csv`;
    a.click();
});

// Filter change
$('filter-month').addEventListener('change', render);

// Initial render
render();
