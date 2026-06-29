const cashFlowForm = document.getElementById('cashFlowForm');
const salaryInput = document.getElementById('salaryInput');
const expenseNameInput = document.getElementById('expenseNameInput');
const expenseAmountInput = document.getElementById('expenseAmountInput');
const errorMessage = document.getElementById('errorMessage');

const salaryDisplay = document.getElementById('salaryDisplay');
const expenseDisplay = document.getElementById('expenseDisplay');
const balanceDisplay = document.getElementById('balanceDisplay');
const expenseList = document.getElementById('expenseList');
const expenseCount = document.getElementById('expenseCount');
const alertBox = document.getElementById('alertBox');
const currencySelect = document.getElementById('currencySelect');
const downloadReportBtn = document.getElementById('downloadReportBtn');
const clearAllBtn = document.getElementById('clearAllBtn');

let totalSalary = Number(localStorage.getItem('cashFlowSalary')) || 0;
let expenses = JSON.parse(localStorage.getItem('cashFlowExpenses')) || [];
let selectedCurrency = localStorage.getItem('cashFlowCurrency') || 'INR';
let conversionRate = 1;
let cashFlowChart;

currencySelect.value = selectedCurrency;

function saveData() {
  localStorage.setItem('cashFlowSalary', totalSalary);
  localStorage.setItem('cashFlowExpenses', JSON.stringify(expenses));
  localStorage.setItem('cashFlowCurrency', selectedCurrency);
}

function getTotalExpenses() {
  return expenses.reduce((total, item) => total + item.amount, 0);
}

function formatMoney(amount) {
  const currencySymbols = {
    INR: '₹',
    USD: '$',
    EUR: '€'
  };

  return `${currencySymbols[selectedCurrency]}${(amount * conversionRate).toFixed(2)}`;
}

function showError(message) {
  errorMessage.textContent = message;
}

function clearInputs() {
  expenseNameInput.value = '';
  expenseAmountInput.value = '';
}

function checkLowBalance(balance) {
  if (totalSalary > 0 && balance < totalSalary * 0.1) {
    alertBox.classList.remove('hidden');
    balanceDisplay.classList.add('low-balance');
  } else {
    alertBox.classList.add('hidden');
    balanceDisplay.classList.remove('low-balance');
  }
}

function renderExpenses() {
  expenseList.innerHTML = '';

  if (expenses.length === 0) {
    expenseList.innerHTML = '<p class="empty-text">No expenses added yet.</p>';
    expenseCount.textContent = '0 expenses added';
    return;
  }

  expenses.forEach((expense) => {
    const li = document.createElement('li');

    li.innerHTML = `
      <div>
        <span class="expense-name">${expense.name}</span>
        <span class="expense-date">Added on ${expense.date}</span>
      </div>
      <div class="expense-actions">
        <strong>${formatMoney(expense.amount)}</strong>
        <button class="delete-btn" onclick="deleteExpense(${expense.id})">🗑</button>
      </div>
    `;

    expenseList.appendChild(li);
  });

  expenseCount.textContent = `${expenses.length} expense${expenses.length > 1 ? 's' : ''} added`;
}

function updateChart(totalExpenses, remainingBalance) {
  const chartCanvas = document.getElementById('cashFlowChart');

  if (cashFlowChart) {
    cashFlowChart.destroy();
  }

  cashFlowChart = new Chart(chartCanvas, {
    type: 'pie',
    data: {
      labels: ['Remaining Balance', 'Total Expenses'],
      datasets: [{
        data: [Math.max(remainingBalance, 0), totalExpenses],
        backgroundColor: ['#22c55e', '#ef4444']
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  });
}

function renderDashboard() {
  const totalExpenses = getTotalExpenses();
  const remainingBalance = totalSalary - totalExpenses;

  salaryDisplay.textContent = formatMoney(totalSalary);
  expenseDisplay.textContent = formatMoney(totalExpenses);
  balanceDisplay.textContent = formatMoney(remainingBalance);

  renderExpenses();
  updateChart(totalExpenses, remainingBalance);
  checkLowBalance(remainingBalance);
}

function validateForm(salary, expenseName, expenseAmount) {
  if (!salary || salary < 0) {
    return 'Please enter a valid total salary.';
  }

  if (!expenseName.trim()) {
    return 'Please enter the expense name.';
  }

  if (!expenseAmount || expenseAmount < 0) {
    return 'Please enter a valid expense amount.';
  }

  return '';
}

cashFlowForm.addEventListener('submit', function (event) {
  event.preventDefault();

  const salary = Number(salaryInput.value);
  const expenseName = expenseNameInput.value;
  const expenseAmount = Number(expenseAmountInput.value);

  const validationMessage = validateForm(salary, expenseName, expenseAmount);

  if (validationMessage) {
    showError(validationMessage);
    return;
  }

  showError('');
  totalSalary = salary;

  const newExpense = {
    id: Date.now(),
    name: expenseName.trim(),
    amount: expenseAmount,
    date: new Date().toLocaleDateString()
  };

  expenses.push(newExpense);
  saveData();
  clearInputs();
  renderDashboard();
});

function deleteExpense(id) {
  expenses = expenses.filter((expense) => expense.id !== id);
  saveData();
  renderDashboard();
}

async function updateCurrencyRate() {
  selectedCurrency = currencySelect.value;

  if (selectedCurrency === 'INR') {
    conversionRate = 1;
    saveData();
    renderDashboard();
    return;
  }

  try {
    const response = await fetch(`https://api.frankfurter.app/latest?amount=1&from=INR&to=${selectedCurrency}`);
    const data = await response.json();
    conversionRate = data.rates[selectedCurrency];
  } catch (error) {
    showError('Currency API is not available right now. Showing INR values.');
    conversionRate = 1;
    selectedCurrency = 'INR';
    currencySelect.value = 'INR';
  }

  saveData();
  renderDashboard();
}

currencySelect.addEventListener('change', updateCurrencyRate);

function downloadReport() {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();
  const totalExpenses = getTotalExpenses();
  const remainingBalance = totalSalary - totalExpenses;

  pdf.setFontSize(18);
  pdf.text('Cash Flow Report', 20, 20);

  pdf.setFontSize(12);
  pdf.text(`Total Salary: ${formatMoney(totalSalary)}`, 20, 35);
  pdf.text(`Total Expenses: ${formatMoney(totalExpenses)}`, 20, 45);
  pdf.text(`Remaining Balance: ${formatMoney(remainingBalance)}`, 20, 55);

  pdf.text('Expense List:', 20, 75);

  let y = 85;
  expenses.forEach((expense, index) => {
    pdf.text(`${index + 1}. ${expense.name} - ${formatMoney(expense.amount)}`, 20, y);
    y += 10;
  });

  if (expenses.length === 0) {
    pdf.text('No expenses added.', 20, 85);
  }

  pdf.save('cash-flow-report.pdf');
}

downloadReportBtn.addEventListener('click', downloadReport);

clearAllBtn.addEventListener('click', function () {
  const isConfirmed = confirm('Are you sure you want to clear all data?');

  if (!isConfirmed) return;

  totalSalary = 0;
  expenses = [];
  salaryInput.value = '';
  saveData();
  renderDashboard();
});

updateCurrencyRate();
