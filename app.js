/**
 * বাঁশগাড়ি মানবতার দেওয়াল - Transparency Dashboard App Logic
 */

// ডেমো ডাটা (ছবিতে থাকা এক্সেল শিটের অবিকল রূপ)
const DEFAULT_DATA = {
  status: "success",
  lastUpdated: new Date().toISOString(),
  summary: {
    totalDeposit: 13950,
    totalExpense: 0,
    currentBalance: 13950
  },
  deposits: [
    { id: 1, donor: "আমিনুল ইসলাম", receiver: "Rejaul", amount: 5100, date: "2026-11-15" },
    { id: 2, donor: "অলিউল্লাহ ভাই", receiver: "Rejaul", amount: 3000, date: "2026-11-16" },
    { id: 3, donor: "বিজয় কর্মকার", receiver: "Rejaul", amount: 3150, date: "2026-11-17" },
    { id: 4, donor: "তানভীর হাসান", receiver: "Arman", amount: 2700, date: "2026-11-18" }
  ],
  expenses: [
    // শিটে খরচ বর্তমানে শূন্য
  ],
  receivers: [
    { sl: 1, name: "Rejaul", received: 11250, expense: 0, balance: 11250 },
    { sl: 2, name: "Arman", received: 2700, expense: 0, balance: 2700 },
    { sl: 3, name: "Faruk", received: 0, expense: 0, balance: 0 },
    { sl: 4, name: "Fayez", received: 0, expense: 0, balance: 0 }
  ]
};

// স্টেট ম্যানেজমেন্ট (ডিফল্টভাবে 'combined' ট্যাব ওপেন হবে)
let currentData = { ...DEFAULT_DATA };
let activeTab = 'combined';
let combinedSubView = 'sideBySide'; // 'sideBySide' or 'cashbook'
let charts = {};

// লোকাল স্টোরেজ কি
const STORAGE_KEY_URL = 'manobota_sheet_api_url';
const STORAGE_KEY_CACHED_DATA = 'manobota_cached_data';

// টাকার ফরম্যাট হেল্পার
function formatTaka(amount) {
  const num = Number(amount) || 0;
  return '৳ ' + num.toLocaleString('en-IN');
}

// তারিখ সুন্দর করে দেখানোর হেল্পার
function formatDateDisplay(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch (e) {
    return dateStr;
  }
}

// অ্যাপ ইনিশিয়ালাইজেশন
document.addEventListener('DOMContentLoaded', () => {
  const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
  const cachedData = localStorage.getItem(STORAGE_KEY_CACHED_DATA);

  if (savedUrl) {
    const scriptInput = document.getElementById('scriptUrlInput');
    if (scriptInput) scriptInput.value = savedUrl;
  }

  if (cachedData) {
    try {
      currentData = JSON.parse(cachedData);
    } catch (e) {
      currentData = { ...DEFAULT_DATA };
    }
  }

  // ইভেন্ট লিসেনার সেটআপ
  setupEventListeners();

  // যদি API URL থাকে তবে লাইভ ফেচ করার চেষ্টা করা হবে
  if (savedUrl) {
    fetchLiveData(savedUrl, false);
  } else {
    renderAll();
  }
});

// ইভেন্ট লিসেনারস
function setupEventListeners() {
  // ট্যাব সুইচিং
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      switchTab(target);
    });
  });

  // পাশাপাশি ভিউ বনাম ক্যাশবহি ভিউ টগল বাটন
  const viewSideBySideBtn = document.getElementById('viewSideBySideBtn');
  const viewCashbookBtn = document.getElementById('viewCashbookBtn');
  const sideBySideContainer = document.getElementById('sideBySideContainer');
  const cashbookContainer = document.getElementById('cashbookContainer');

  if (viewSideBySideBtn && viewCashbookBtn) {
    viewSideBySideBtn.addEventListener('click', () => {
      combinedSubView = 'sideBySide';
      viewSideBySideBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white transition-all flex items-center gap-1.5";
      viewCashbookBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all flex items-center gap-1.5";
      sideBySideContainer.classList.remove('hidden');
      sideBySideContainer.classList.add('grid');
      cashbookContainer.classList.add('hidden');
    });

    viewCashbookBtn.addEventListener('click', () => {
      combinedSubView = 'cashbook';
      viewCashbookBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 text-white transition-all flex items-center gap-1.5";
      viewSideBySideBtn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all flex items-center gap-1.5";
      sideBySideContainer.classList.add('hidden');
      sideBySideContainer.classList.remove('grid');
      cashbookContainer.classList.remove('hidden');
      renderCashbook();
    });
  }

  // পাশাপাশি ভিউয়ের সার্চ ইনপুটস
  const sideSearchDeposit = document.getElementById('sideSearchDeposit');
  if (sideSearchDeposit) {
    sideSearchDeposit.addEventListener('input', renderSideDeposits);
  }

  const sideSearchExpense = document.getElementById('sideSearchExpense');
  if (sideSearchExpense) {
    sideSearchExpense.addEventListener('input', renderSideExpenses);
  }

  // রিফ্রেশ বাটন
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
      if (savedUrl) {
        fetchLiveData(savedUrl, true);
      } else {
        showToast('কোনো শিট লিঙ্ক যুক্ত নেই! ডেমো ডাটা রিলোড হচ্ছে।', 'info');
        currentData = { ...DEFAULT_DATA };
        renderAll();
      }
    });
  }

  // অন্যান্য ট্যাবের সার্চ ও ফিল্টার
  const searchDeposit = document.getElementById('searchDeposit');
  if (searchDeposit) searchDeposit.addEventListener('input', renderDepositsTable);

  const receiverFilter = document.getElementById('receiverFilter');
  if (receiverFilter) receiverFilter.addEventListener('change', renderDepositsTable);

  const searchExpense = document.getElementById('searchExpense');
  if (searchExpense) searchExpense.addEventListener('input', renderExpensesTable);

  // সেটিংস মডাল ওপেন/ক্লোজ
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const saveUrlBtn = document.getElementById('saveUrlBtn');
  const resetDemoBtn = document.getElementById('resetDemoBtn');

  if (settingsBtn && settingsModal) {
    settingsBtn.addEventListener('click', () => {
      settingsModal.classList.remove('hidden');
      settingsModal.classList.add('flex');
    });
  }

  if (closeSettingsBtn && settingsModal) {
    closeSettingsBtn.addEventListener('click', () => {
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    });
  }

  if (saveUrlBtn) {
    saveUrlBtn.addEventListener('click', () => {
      const url = document.getElementById('scriptUrlInput').value.trim();
      if (!url) {
        showToast('অনুগ্রহ করে সঠিক Google Apps Script Web App URL দিন!', 'warning');
        return;
      }
      localStorage.setItem(STORAGE_KEY_URL, url);
      fetchLiveData(url, true);
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    });
  }

  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY_URL);
      localStorage.removeItem(STORAGE_KEY_CACHED_DATA);
      const scriptInput = document.getElementById('scriptUrlInput');
      if (scriptInput) scriptInput.value = '';
      currentData = JSON.parse(JSON.stringify(DEFAULT_DATA));
      renderAll();
      showToast('ডিফল্ট ডেমো ডাটা রিসেট হয়েছে!', 'success');
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    });
  }
}

// ট্যাব সুইচিং হ্যান্ডলার
function switchTab(tabId) {
  activeTab = tabId;
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    if (btn.dataset.tab === tabId) {
      btn.classList.add('tab-active');
      btn.classList.remove('text-slate-400', 'hover:text-white', 'hover:bg-slate-800/50');
    } else {
      btn.classList.remove('tab-active');
      btn.classList.add('text-slate-400', 'hover:text-white', 'hover:bg-slate-800/50');
    }
  });

  tabContents.forEach(content => {
    if (content.id === `tab-${tabId}`) {
      content.classList.remove('hidden');
    } else {
      content.classList.add('hidden');
    }
  });

  if (tabId === 'overview' && charts.receiverDonut) {
    setTimeout(() => charts.receiverDonut.resize(), 50);
  }
}

// Google Apps Script থেকে লাইভ ডাটা ফেচ
async function fetchLiveData(url, showNotification = true) {
  const refreshBtn = document.getElementById('refreshBtn');
  const liveIndicator = document.getElementById('liveIndicator');
  
  if (refreshBtn) refreshBtn.classList.add('animate-spin');
  if (liveIndicator) {
    liveIndicator.innerText = "ডাটা লোড হচ্ছে...";
    liveIndicator.className = "text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30";
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
      throw new Error(`HTTP ত্রুটি! স্ট্যাটাস: ${response.status}`);
    }

    const data = await response.json();

    if (data && data.status === "success") {
      currentData = data;
      localStorage.setItem(STORAGE_KEY_CACHED_DATA, JSON.stringify(data));
      renderAll();

      if (liveIndicator) {
        liveIndicator.innerText = "শিটের সাথে লাইভ যুক্ত";
        liveIndicator.className = "text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5";
      }

      if (showNotification) {
        showToast('Google Sheet থেকে সর্বশেষ ডাটা সফলভাবে আপডেট হয়েছে!', 'success');
      }
    } else {
      throw new Error(data.message || 'অপ্রত্যাশিত ডাটা ফরম্যাট!');
    }
  } catch (error) {
    console.error('Fetch error:', error);
    if (liveIndicator) {
      liveIndicator.innerText = "অফলাইন / ডেমো মোড";
      liveIndicator.className = "text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-700 text-slate-300 border border-slate-600";
    }
    if (showNotification) {
      showToast('শিটের ডাটা লোড করা যায়নি! URL এবং পারমিশন চেক করুন।', 'error');
    }
  } finally {
    if (refreshBtn) refreshBtn.classList.remove('animate-spin');
  }
}

// সব রেন্ডার ফাংশন কল করা
function renderAll() {
  calculateTotals();
  renderSummaryCards();
  renderCombinedView();
  renderReceiversGrid();
  renderDepositsTable();
  renderExpensesTable();
  renderReceiversTable();
  populateReceiverFilterOptions();
  renderCharts();

  // লাস্ট আপডেটেড সময়
  const lastUpdatedEl = document.getElementById('lastUpdatedTime');
  if (lastUpdatedEl && currentData.lastUpdated) {
    const d = new Date(currentData.lastUpdated);
    lastUpdatedEl.innerText = d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }) + ' (' + d.toLocaleDateString('bn-BD') + ')';
  }
}

// মোট হিসাব ক্যালকুলেশন
function calculateTotals() {
  const totalDeposit = currentData.deposits.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const totalExpense = currentData.expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const currentBalance = totalDeposit - totalExpense;

  currentData.summary = {
    totalDeposit,
    totalExpense,
    currentBalance
  };
}

// সামারি কার্ড রেন্ডার
function renderSummaryCards() {
  const { totalDeposit, totalExpense, currentBalance } = currentData.summary;

  const totalDepositEl = document.getElementById('summaryTotalDeposit');
  const totalExpenseEl = document.getElementById('summaryTotalExpense');
  const currentBalanceEl = document.getElementById('summaryCurrentBalance');
  const totalDonorsCountEl = document.getElementById('summaryDonorsCount');

  if (totalDepositEl) totalDepositEl.innerText = formatTaka(totalDeposit);
  if (totalExpenseEl) totalExpenseEl.innerText = formatTaka(totalExpense);
  if (currentBalanceEl) currentBalanceEl.innerText = formatTaka(currentBalance);
  if (totalDonorsCountEl) totalDonorsCountEl.innerText = currentData.deposits.length + ' জন';
}

// ==========================================
// ১. আয় ও ব্যয় একসাথে ভিউ (Combined Views)
// ==========================================
function renderCombinedView() {
  renderSideDeposits();
  renderSideExpenses();
  renderCashbook();
}

// পাশাপাশি ভিউ: জমার তালিকা (বাম কলাম)
function renderSideDeposits() {
  const tbody = document.getElementById('sideDepositTableBody');
  const totalEl = document.getElementById('sideDepositTotal');
  const countEl = document.getElementById('sideDepositCount');
  if (!tbody) return;

  const search = (document.getElementById('sideSearchDeposit')?.value || '').toLowerCase().trim();

  const filtered = currentData.deposits.filter(d => {
    return !search ||
      (d.donor && d.donor.toLowerCase().includes(search)) ||
      (d.receiver && d.receiver.toLowerCase().includes(search)) ||
      String(d.amount).includes(search);
  });

  const sum = filtered.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  if (totalEl) totalEl.innerText = formatTaka(sum);
  if (countEl) countEl.innerText = `${filtered.length} জন দাতা`;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-8 text-center text-slate-500">কোনো জমা তথ্য মেলেনি</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((item, index) => `
    <tr class="hover:bg-slate-800/40 transition-colors">
      <td class="py-2.5 px-3 font-mono text-slate-500 text-[11px]">${index + 1}</td>
      <td class="py-2.5 px-3">
        <div class="font-semibold text-white text-xs">${item.donor || 'অজ্ঞাত'}</div>
        <div class="text-[10px] text-slate-400">${formatDateDisplay(item.date)}</div>
      </td>
      <td class="py-2.5 px-3">
        <span class="inline-block px-2 py-0.5 rounded-md bg-teal-500/10 text-teal-400 text-[11px] font-medium border border-teal-500/20">
          ${item.receiver || '—'}
        </span>
      </td>
      <td class="py-2.5 px-3 text-right font-bold text-emerald-400 font-mono text-xs">
        ${formatTaka(item.amount)}
      </td>
    </tr>
  `).join('');
}

// পাশাপাশি ভিউ: খরচের তালিকা (ডান কলাম)
function renderSideExpenses() {
  const tbody = document.getElementById('sideExpenseTableBody');
  const totalEl = document.getElementById('sideExpenseTotal');
  const countEl = document.getElementById('sideExpenseCount');
  if (!tbody) return;

  const search = (document.getElementById('sideSearchExpense')?.value || '').toLowerCase().trim();

  const filtered = currentData.expenses.filter(e => {
    return !search ||
      (e.description && e.description.toLowerCase().includes(search)) ||
      (e.spender && e.spender.toLowerCase().includes(search)) ||
      String(e.amount).includes(search);
  });

  const sum = filtered.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  if (totalEl) totalEl.innerText = formatTaka(sum);
  if (countEl) countEl.innerText = `${filtered.length} টি খরচ`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="py-10 text-center text-slate-400">
          <i data-lucide="receipt" class="w-8 h-8 mx-auto text-slate-600 mb-2"></i>
          <p class="font-medium text-slate-300 text-xs">কোনো খরচের হিসাব নেই</p>
          <p class="text-[11px] text-slate-500 mt-0.5">শিটে খরচ এন্ট্রি দিলে স্বয়ংক্রিয়ভাবে এখানে দেখাবে</p>
        </td>
      </tr>
    `;
    lucide.createIcons();
    return;
  }

  tbody.innerHTML = filtered.map((item, index) => `
    <tr class="hover:bg-slate-800/40 transition-colors">
      <td class="py-2.5 px-3 font-mono text-slate-500 text-[11px]">${item.id || (index + 1)}</td>
      <td class="py-2.5 px-3">
        <div class="font-medium text-white text-xs">${item.description || 'খরচ'}</div>
        <div class="text-[10px] text-slate-400">${formatDateDisplay(item.date)}</div>
      </td>
      <td class="py-2.5 px-3 text-slate-300 text-[11px]">
        ${item.spender || '—'}
      </td>
      <td class="py-2.5 px-3 text-right font-bold text-rose-400 font-mono text-xs">
        ${formatTaka(item.amount)}
      </td>
    </tr>
  `).join('');

  lucide.createIcons();
}

// সমন্বিত খতিয়ান / ক্যাশবহি (Unified Cashbook)
function renderCashbook() {
  const tbody = document.getElementById('cashbookTableBody');
  const balanceTextEl = document.getElementById('cashbookBalanceText');
  if (!tbody) return;

  if (balanceTextEl) {
    balanceTextEl.innerText = formatTaka(currentData.summary.currentBalance);
  }

  // সব জমা ও খরচ এক তালিকায় আনা
  const transactions = [];

  // জমা যোগ করা
  currentData.deposits.forEach(d => {
    transactions.push({
      type: 'deposit',
      date: d.date || '',
      description: `অনুদান - ${d.donor || 'অজ্ঞাত'}`,
      person: d.receiver || '—',
      depositAmount: Number(d.amount) || 0,
      expenseAmount: 0
    });
  });

  // খরচ যোগ করা
  currentData.expenses.forEach(e => {
    transactions.push({
      type: 'expense',
      date: e.date || '',
      description: e.description || 'খরচ',
      person: e.spender || '—',
      depositAmount: 0,
      expenseAmount: Number(e.amount) || 0
    });
  });

  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">কোনো লেনদেন রেকর্ড নেই</td></tr>`;
    return;
  }

  // রানিং ব্যালেন্স গণনা
  let runningBalance = 0;
  tbody.innerHTML = transactions.map((t, idx) => {
    if (t.type === 'deposit') {
      runningBalance += t.depositAmount;
    } else {
      runningBalance -= t.expenseAmount;
    }

    const isDeposit = t.type === 'deposit';

    return `
      <tr class="hover:bg-slate-800/40 transition-colors">
        <td class="py-3 px-4 font-mono text-slate-400">#${idx + 1}</td>
        <td class="py-3 px-4 text-slate-300">${formatDateDisplay(t.date)}</td>
        <td class="py-3 px-4">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isDeposit ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'}">
            ${isDeposit ? '🟢 জমা' : '🔴 খরচ'}
          </span>
        </td>
        <td class="py-3 px-4 font-medium text-white">${t.description}</td>
        <td class="py-3 px-4 text-slate-300">${t.person}</td>
        <td class="py-3 px-4 text-right font-mono font-bold text-emerald-400">
          ${isDeposit ? '+' + formatTaka(t.depositAmount) : '—'}
        </td>
        <td class="py-3 px-4 text-right font-mono font-bold text-rose-400">
          {!isDeposit ? '-' + formatTaka(t.expenseAmount) : '—'}
        </td>
        <td class="py-3 px-4 text-right font-mono font-bold text-white text-sm">
          ${formatTaka(runningBalance)}
        </td>
      </tr>
    `;
  }).join('');
}

// রিসিভার কার্ড গ্রিড (এক নজরে ট্যাব)
function renderReceiversGrid() {
  const container = document.getElementById('receiversCardGrid');
  if (!container) return;

  if (!currentData.receivers || currentData.receivers.length === 0) {
    container.innerHTML = '<p class="text-slate-400 col-span-full text-center py-4">কোনো রিসিভার তথ্য পাওয়া যায়নি</p>';
    return;
  }

  container.innerHTML = currentData.receivers.map(rec => {
    const received = Number(rec.received) || 0;
    const expense = Number(rec.expense) || 0;
    const balance = Number(rec.balance) || (received - expense);
    const hasFund = balance > 0;

    return `
      <div class="glass-card rounded-2xl p-5 border border-slate-800 relative overflow-hidden group">
        <div class="absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br from-emerald-500/10 to-teal-500/0 rounded-full blur-xl group-hover:scale-150 transition-all duration-500"></div>
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
              ${rec.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h4 class="font-bold text-white text-base">${rec.name}</h4>
              <p class="text-xs text-slate-400">তহবিল সংগ্রহক</p>
            </div>
          </div>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full ${hasFund ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'}">
            ${hasFund ? 'হাতে আছে' : 'শূন্য'}
          </span>
        </div>

        <div class="space-y-2 mt-4 pt-3 border-t border-slate-800/80">
          <div class="flex justify-between items-center text-xs">
            <span class="text-slate-400">মোট গ্রহণ:</span>
            <span class="font-semibold text-slate-200">${formatTaka(received)}</span>
          </div>
          <div class="flex justify-between items-center text-xs">
            <span class="text-slate-400">মোট খরচ:</span>
            <span class="font-semibold text-rose-400">${formatTaka(expense)}</span>
          </div>
          <div class="flex justify-between items-center text-sm pt-2 border-t border-slate-800 font-bold">
            <span class="text-emerald-400">বর্তমান তহবিল:</span>
            <span class="text-white text-base">${formatTaka(balance)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ফিল্টারের জন্য রিসিভার ড্রপডাউন অপশন পপুলেট
function populateReceiverFilterOptions() {
  const filterSelect = document.getElementById('receiverFilter');
  if (!filterSelect) return;

  const currentVal = filterSelect.value;
  const uniqueReceivers = [...new Set(currentData.deposits.map(d => d.receiver).filter(Boolean))];

  filterSelect.innerHTML = '<option value="">সকল রিসিভার</option>' +
    uniqueReceivers.map(name => `<option value="${name}" ${name === currentVal ? 'selected' : ''}>${name}</option>`).join('');
}

// জমার তালিকা টেবিল রেন্ডার (শুধু জমার তালিকা ট্যাব)
function renderDepositsTable() {
  const tbody = document.getElementById('depositsTableBody');
  const countEl = document.getElementById('filteredDepositCount');
  const sumEl = document.getElementById('filteredDepositSum');
  if (!tbody) return;

  const searchTerm = (document.getElementById('searchDeposit')?.value || '').toLowerCase().trim();
  const selectedReceiver = (document.getElementById('receiverFilter')?.value || '').trim();

  const filtered = currentData.deposits.filter(item => {
    const matchesSearch = !searchTerm || 
      (item.donor && item.donor.toLowerCase().includes(searchTerm)) ||
      (item.receiver && item.receiver.toLowerCase().includes(searchTerm)) ||
      (String(item.amount).includes(searchTerm));

    const matchesReceiver = !selectedReceiver || item.receiver === selectedReceiver;

    return matchesSearch && matchesReceiver;
  });

  if (countEl) countEl.innerText = `${filtered.length} টি এন্ট্রি`;
  const totalFilteredSum = filtered.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  if (sumEl) sumEl.innerText = formatTaka(totalFilteredSum);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-10 text-center text-slate-400">
          <i data-lucide="inbox" class="w-10 h-10 mx-auto text-slate-600 mb-2"></i>
          কোনো অনুদান এন্ট্রি পাওয়া যায়নি
        </td>
      </tr>
    `;
    lucide.createIcons();
    return;
  }

  tbody.innerHTML = filtered.map((item, index) => `
    <tr class="border-b border-slate-800/60 hover:bg-slate-800/40 transition-colors">
      <td class="py-3 px-4 text-xs text-slate-400 font-mono">#${index + 1}</td>
      <td class="py-3 px-4">
        <div class="font-semibold text-white text-sm">${item.donor || 'অজ্ঞাত অনুদানকারী'}</div>
        <div class="text-xs text-slate-400">${formatDateDisplay(item.date)}</div>
      </td>
      <td class="py-3 px-4">
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 text-xs font-medium border border-teal-500/20">
          <span class="w-1.5 h-1.5 rounded-full bg-teal-400"></span>
          ${item.receiver || 'অনির্দিষ্ট'}
        </span>
      </td>
      <td class="py-3 px-4 text-right font-bold text-emerald-400 font-mono text-sm">
        ${formatTaka(item.amount)}
      </td>
      <td class="py-3 px-4 text-center">
        <span class="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">গৃহীত</span>
      </td>
    </tr>
  `).join('');

  lucide.createIcons();
}

// খরচের তালিকা টেবিল রেন্ডার (শুধু খরচের তালিকা ট্যাব)
function renderExpensesTable() {
  const tbody = document.getElementById('expensesTableBody');
  const countEl = document.getElementById('filteredExpenseCount');
  const sumEl = document.getElementById('filteredExpenseSum');
  if (!tbody) return;

  const searchTerm = (document.getElementById('searchExpense')?.value || '').toLowerCase().trim();

  const filtered = currentData.expenses.filter(item => {
    return !searchTerm ||
      (item.spender && item.spender.toLowerCase().includes(searchTerm)) ||
      (item.description && item.description.toLowerCase().includes(searchTerm)) ||
      (String(item.amount).includes(searchTerm));
  });

  if (countEl) countEl.innerText = `${filtered.length} টি খরচ এন্ট্রি`;
  const totalExpenseSum = filtered.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  if (sumEl) sumEl.innerText = formatTaka(totalExpenseSum);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-12 text-center text-slate-400">
          <div class="w-12 h-12 rounded-full bg-slate-800/80 flex items-center justify-center mx-auto mb-3 text-slate-500">
            <i data-lucide="receipt" class="w-6 h-6"></i>
          </div>
          <p class="font-medium text-slate-300">এখনো পর্যন্ত কোনো খরচের হিসাব যোগ করা হয়নি</p>
          <p class="text-xs text-slate-500 mt-1">শিটে 'Details of total Cost' কলামে এন্ট্রি দিলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।</p>
        </td>
      </tr>
    `;
    lucide.createIcons();
    return;
  }

  tbody.innerHTML = filtered.map((item, index) => `
    <tr class="border-b border-slate-800/60 hover:bg-slate-800/40 transition-colors">
      <td class="py-3 px-4 text-xs text-slate-400 font-mono">${item.id || (index + 1)}</td>
      <td class="py-3 px-4 text-xs text-slate-300">${formatDateDisplay(item.date)}</td>
      <td class="py-3 px-4 font-medium text-white text-sm">${item.spender || '—'}</td>
      <td class="py-3 px-4 text-slate-300 text-sm max-w-xs">${item.description || '—'}</td>
      <td class="py-3 px-4 text-right text-xs text-slate-400 font-mono">${item.perKg ? formatTaka(item.perKg) : '—'}</td>
      <td class="py-3 px-4 text-right text-xs text-slate-400 font-mono">${item.kgBox || '—'}</td>
      <td class="py-3 px-4 text-right font-bold text-rose-400 font-mono text-sm">${formatTaka(item.amount)}</td>
    </tr>
  `).join('');

  lucide.createIcons();
}

// রিসিভারদের বিস্তারিত টেবিল (রিসিভার হিসাব ট্যাব)
function renderReceiversTable() {
  const tbody = document.getElementById('receiversTableBody');
  if (!tbody) return;

  if (!currentData.receivers || currentData.receivers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-slate-400">কোনো রিসিভার নেই</td></tr>';
    return;
  }

  tbody.innerHTML = currentData.receivers.map((rec, index) => {
    const received = Number(rec.received) || 0;
    const expense = Number(rec.expense) || 0;
    const balance = Number(rec.balance) || (received - expense);

    return `
      <tr class="border-b border-slate-800/60 hover:bg-slate-800/40 transition-colors">
        <td class="py-3.5 px-4 text-xs text-slate-400 font-mono">#${rec.sl || (index + 1)}</td>
        <td class="py-3.5 px-4 font-semibold text-white flex items-center gap-2">
          <div class="w-7 h-7 rounded-lg bg-slate-800 text-teal-400 flex items-center justify-center text-xs font-bold border border-slate-700">
            ${rec.name.charAt(0)}
          </div>
          ${rec.name}
        </td>
        <td class="py-3.5 px-4 text-right font-semibold text-slate-200 font-mono">${formatTaka(received)}</td>
        <td class="py-3.5 px-4 text-right font-semibold text-rose-400 font-mono">${formatTaka(expense)}</td>
        <td class="py-3.5 px-4 text-right font-bold text-emerald-400 font-mono text-base">${formatTaka(balance)}</td>
      </tr>
    `;
  }).join('');
}

// চার্ট রেন্ডারিং
function renderCharts() {
  const ctxDonut = document.getElementById('receiverChart');
  if (!ctxDonut) return;

  if (charts.receiverDonut) {
    charts.receiverDonut.destroy();
  }

  const receiverLabels = currentData.receivers.filter(r => (Number(r.received) || 0) > 0).map(r => r.name);
  const receiverData = currentData.receivers.filter(r => (Number(r.received) || 0) > 0).map(r => Number(r.received) || 0);

  if (receiverData.length === 0) {
    receiverLabels.push("কোনো ডাটা নেই");
    receiverData.push(1);
  }

  charts.receiverDonut = new Chart(ctxDonut, {
    type: 'doughnut',
    data: {
      labels: receiverLabels,
      datasets: [{
        data: receiverData,
        backgroundColor: [
          '#10b981',
          '#06b6d4',
          '#6366f1',
          '#f59e0b',
          '#ec4899',
          '#8b5cf6'
        ],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#94a3b8',
            font: { family: 'Plus Jakarta Sans, Hind Siliguri', size: 12 },
            padding: 16
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const val = context.raw || 0;
              return ` অনুদান গ্রহণ: ${formatTaka(val)}`;
            }
          }
        }
      },
      cutout: '72%'
    }
  });
}

// সাধারণ টোস্ট নোটিফিকেশন
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const bgColors = {
    success: 'bg-emerald-950 border-emerald-500/50 text-emerald-200',
    error: 'bg-rose-950 border-rose-500/50 text-rose-200',
    warning: 'bg-amber-950 border-amber-500/50 text-amber-200',
    info: 'bg-slate-900 border-slate-700 text-slate-200'
  };

  const icons = {
    success: '<i data-lucide="check-circle" class="w-5 h-5 text-emerald-400"></i>',
    error: '<i data-lucide="alert-triangle" class="w-5 h-5 text-rose-400"></i>',
    warning: '<i data-lucide="alert-circle" class="w-5 h-5 text-amber-400"></i>',
    info: '<i data-lucide="info" class="w-5 h-5 text-cyan-400"></i>'
  };

  toast.className = `flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl transform transition-all duration-300 translate-y-2 opacity-0 ${bgColors[type] || bgColors.info}`;
  toast.innerHTML = `
    ${icons[type] || icons.info}
    <span class="text-sm font-medium">${message}</span>
  `;

  container.appendChild(toast);
  lucide.createIcons();

  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
