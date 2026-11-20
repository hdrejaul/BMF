/**
 * বাঁশগাড়ি মানবতার দেওয়াল - ড্যাশবোর্ড লজিক
 * ৪ জনের অটো নাম ড্রপডাউন এবং শিটের অনুরূপ সকল ফিল্ড এন্ট্রি
 */

// প্রাথমিক ডাটা (শিটের তথ্যানুযায়ী)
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
  expenses: [],
  receivers: [
    { name: "Rejaul", received: 11250, expense: 0, balance: 11250 },
    { name: "Arman", received: 2700, expense: 0, balance: 2700 },
    { name: "Fayez", received: 0, expense: 0, balance: 0 },
    { name: "Faruk", received: 0, expense: 0, balance: 0 }
  ]
};

// স্টেট
let currentData = { ...DEFAULT_DATA };
let isAdmin = sessionStorage.getItem('bm_is_admin') === 'true';
const ADMIN_PIN = "1234";

const STORAGE_KEY_URL = 'bm_sheet_url';
const STORAGE_KEY_DATA = 'bm_cached_data';

// টাকার ফরম্যাট
function formatTaka(num) {
  return '৳ ' + (Number(num) || 0).toLocaleString('en-IN');
}

// তারিখ সুন্দর করে দেখানোর হেল্পার
function formatDateDisplay(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('bn-BD', {
      month: 'short',
      day: 'numeric'
    });
  } catch (e) {
    return dateStr;
  }
}

// অ্যাপ রান
document.addEventListener('DOMContentLoaded', () => {
  const savedUrl = localStorage.getItem(STORAGE_KEY_URL);
  const cachedData = localStorage.getItem(STORAGE_KEY_DATA);

  if (savedUrl) {
    const inp = document.getElementById('inpSheetUrl');
    if (inp) inp.value = savedUrl;
  }

  if (cachedData) {
    try {
      currentData = JSON.parse(cachedData);
    } catch (e) {
      currentData = { ...DEFAULT_DATA };
    }
  }

  setupEvents();
  updateAdminUI();

  // ডিফল্ট আজকের তারিখ সেট করা
  const today = new Date().toISOString().split('T')[0];
  const expDateInp = document.getElementById('inpExpenseDate');
  if (expDateInp) expDateInp.value = today;

  if (savedUrl) {
    fetchData(savedUrl);
  } else {
    render();
  }
});

// ইভেন্ট সেটআপ
function setupEvents() {
  // রিফ্রেশ বাটন
  document.getElementById('refreshBtn')?.addEventListener('click', () => {
    const url = localStorage.getItem(STORAGE_KEY_URL);
    if (url) {
      fetchData(url);
    } else {
      render();
      showToast('তথ্য রিফ্রেশ করা হয়েছে');
    }
  });

  // এডমিন বাটন (লগইন / লগআউট)
  document.getElementById('adminAuthBtn')?.addEventListener('click', () => {
    if (isAdmin) {
      isAdmin = false;
      sessionStorage.removeItem('bm_is_admin');
      updateAdminUI();
      render();
      showToast('লগআউট সম্পন্ন হয়েছে');
    } else {
      openModal('loginModal');
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        pinInp.value = '';
        setTimeout(() => pinInp.focus(), 100);
      }
    }
  });

  // লগইন সাবমিট
  document.getElementById('submitLoginBtn')?.addEventListener('click', doLogin);
  document.getElementById('adminPinInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doLogin();
  });

  // মডাল ক্লোজ বাটনসমূহ
  document.getElementById('closeLoginModal')?.addEventListener('click', () => closeModal('loginModal'));
  document.getElementById('closeDepositModal')?.addEventListener('click', () => closeModal('addDepositModal'));
  document.getElementById('closeExpenseModal')?.addEventListener('click', () => closeModal('addExpenseModal'));
  document.getElementById('closeSheetModal')?.addEventListener('click', () => closeModal('sheetModal'));

  // এডমিন বার বাটনসমূহ
  document.getElementById('openAddDepositBtn')?.addEventListener('click', () => openModal('addDepositModal'));
  document.getElementById('openAddExpenseBtn')?.addEventListener('click', () => {
    const expDateInp = document.getElementById('inpExpenseDate');
    if (expDateInp && !expDateInp.value) {
      expDateInp.value = new Date().toISOString().split('T')[0];
    }
    openModal('addExpenseModal');
  });
  document.getElementById('sheetSettingsBtn')?.addEventListener('click', () => openModal('sheetModal'));

  // শিটের দর এবং পরিমাণ গুণ করে অটো মোট টাকা বের করা
  const inpPerKg = document.getElementById('inpExpensePerKg');
  const inpKgBox = document.getElementById('inpExpenseKgBox');
  const inpAmount = document.getElementById('inpExpenseAmount');

  function autoCalcAmount() {
    const rate = parseFloat(inpPerKg?.value) || 0;
    const qty = parseFloat(inpKgBox?.value) || 0;
    if (rate > 0 && qty > 0) {
      inpAmount.value = Math.round(rate * qty);
    }
  }

  inpPerKg?.addEventListener('input', autoCalcAmount);
  inpKgBox?.addEventListener('input', autoCalcAmount);

  // শিট লিংক সেভ
  document.getElementById('saveSheetUrlBtn')?.addEventListener('click', () => {
    const url = document.getElementById('inpSheetUrl')?.value.trim();
    if (!url) {
      showToast('সঠিক URL দিন', true);
      return;
    }
    localStorage.setItem(STORAGE_KEY_URL, url);
    closeModal('sheetModal');
    fetchData(url);
  });

  // জমা যোগ ফর্ম
  document.getElementById('depositForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const donor = document.getElementById('inpDonorName')?.value.trim();
    const receiver = document.getElementById('inpDepositReceiver')?.value.trim() || 'Rejaul';
    const amount = parseFloat(document.getElementById('inpDepositAmount')?.value) || 0;
    const today = new Date().toISOString().split('T')[0];

    if (!donor || amount <= 0) return;

    const newDep = {
      id: currentData.deposits.length + 1,
      donor,
      receiver,
      amount,
      date: today
    };

    currentData.deposits.unshift(newDep);
    updateReceiver(receiver, amount, 0);
    render();
    saveLocal();
    closeModal('addDepositModal');
    document.getElementById('depositForm')?.reset();
    showToast('নতুন জমা সফলভাবে যুক্ত হয়েছে');

    // গুগল শিটে পোস্ট
    postToSheet({ action: 'addDeposit', pin: ADMIN_PIN, donor, receiver, amount });
  });

  // খরচ যোগ ফর্ম (শিটের সকল ফিল্ডসহ)
  document.getElementById('expenseForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = document.getElementById('inpExpenseDate')?.value || new Date().toISOString().split('T')[0];
    const spender = document.getElementById('inpExpenseSpender')?.value.trim() || 'Rejaul';
    const description = document.getElementById('inpExpenseDesc')?.value.trim();
    const perKg = parseFloat(document.getElementById('inpExpensePerKg')?.value) || 0;
    const kgBox = parseFloat(document.getElementById('inpExpenseKgBox')?.value) || 0;
    const amount = parseFloat(document.getElementById('inpExpenseAmount')?.value) || 0;

    if (!description || amount <= 0) return;

    const newExp = {
      id: currentData.expenses.length + 1,
      date,
      spender,
      description,
      perKg,
      kgBox,
      amount
    };

    currentData.expenses.unshift(newExp);
    updateReceiver(spender, 0, amount);
    render();
    saveLocal();
    closeModal('addExpenseModal');
    document.getElementById('expenseForm')?.reset();
    showToast('নতুন খরচ সফলভাবে যুক্ত হয়েছে');

    // গুগল শিটে পোস্ট
    postToSheet({
      action: 'addExpense',
      pin: ADMIN_PIN,
      date,
      spender,
      description,
      perKg,
      kgBox,
      amount
    });
  });
}

// এডমিন লগইন
function doLogin() {
  const pin = document.getElementById('adminPinInput')?.value.trim();
  if (pin === ADMIN_PIN) {
    isAdmin = true;
    sessionStorage.setItem('bm_is_admin', 'true');
    closeModal('loginModal');
    updateAdminUI();
    render();
    showToast('এডমিন মোড সক্রিয় হয়েছে!');
  } else {
    showToast('ভুল পিন কোড!', true);
  }
}

// এডমিন UI অবস্থা আপডেট
function updateAdminUI() {
  const btnText = document.getElementById('adminAuthBtnText');
  const adminBar = document.getElementById('adminBar');
  const privacyBadge = document.getElementById('donorPrivacyBadge');

  if (isAdmin) {
    if (btnText) btnText.innerText = "লগআউট";
    if (adminBar) adminBar.classList.remove('hidden');
    if (privacyBadge) {
      privacyBadge.innerHTML = '<i data-lucide="eye" class="w-3 h-3 text-emerald-400"></i> আসল নাম দৃশ্যমান';
      privacyBadge.className = "text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-semibold";
    }
  } else {
    if (btnText) btnText.innerText = "এডমিন";
    if (adminBar) adminBar.classList.add('hidden');
    if (privacyBadge) {
      privacyBadge.innerHTML = '<i data-lucide="eye-off" class="w-3 h-3"></i> দাতার নাম গোপন';
      privacyBadge.className = "text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1";
    }
  }

  // অ্যাকশন কলাম টগল
  document.querySelectorAll('.admin-action-col').forEach(el => {
    if (isAdmin) el.classList.remove('hidden');
    else el.classList.add('hidden');
  });

  lucide.createIcons();
}

// সব রেন্ডার করা
function render() {
  const totalDep = currentData.deposits.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const totalExp = currentData.expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const balance = totalDep - totalExp;

  // সামারি কার্ড
  document.getElementById('statTotalDeposit').innerText = formatTaka(totalDep);
  document.getElementById('statTotalExpense').innerText = formatTaka(totalExp);
  document.getElementById('statCurrentBalance').innerText = formatTaka(balance);
  document.getElementById('statDonorCount').innerText = `${currentData.deposits.length} জন শুভাকাঙ্ক্ষী`;
  document.getElementById('statExpenseCount').innerText = `${currentData.expenses.length} টি খরচ`;
  document.getElementById('rightTotalExpenseText').innerText = formatTaka(totalExp);

  // ১. জমার তালিকা রেন্ডার (দাতার নাম সাধারণ ইউজারের কাছে HIDE / গোপন থাকবে!)
  const depTbody = document.getElementById('depositsTbody');
  if (depTbody) {
    if (currentData.deposits.length === 0) {
      depTbody.innerHTML = `<tr><td colspan="${isAdmin ? 5 : 4}" class="py-8 text-center text-slate-500">কোনো জমার তথ্য নেই</td></tr>`;
    } else {
      depTbody.innerHTML = currentData.deposits.map((item, idx) => {
        const displayName = isAdmin 
          ? `<span class="text-white font-semibold">${item.donor || 'অজ্ঞাত'}</span>` 
          : `<span class="text-emerald-400/90 font-medium">শুভাকাঙ্ক্ষী #${idx + 1}</span>`;

        return `
          <tr class="hover:bg-slate-800/30 transition-colors">
            <td class="py-2.5 px-3 text-slate-500 font-mono text-[11px]">${idx + 1}</td>
            <td class="py-2.5 px-3 text-xs">${displayName}</td>
            <td class="py-2.5 px-3 text-xs">
              <span class="px-2 py-0.5 rounded bg-teal-500/10 text-teal-300 text-[11px] border border-teal-500/20">${item.receiver || '—'}</span>
            </td>
            <td class="py-2.5 px-3 text-right font-mono font-bold text-emerald-400 text-xs">${formatTaka(item.amount)}</td>
            ${isAdmin ? `
              <td class="py-2.5 px-3 text-center admin-action-col">
                <button onclick="delItem('deposit', ${item.id})" title="মুছুন" class="text-rose-400 hover:text-rose-300 p-1">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            ` : ''}
          </tr>
        `;
      }).join('');
    }
  }

  // ২. খরচের তালিকা রেন্ডার (শিটের অনুরূপ সকল কলাম সহ)
  const expTbody = document.getElementById('expensesTbody');
  if (expTbody) {
    if (currentData.expenses.length === 0) {
      expTbody.innerHTML = `<tr><td colspan="${isAdmin ? 8 : 7}" class="py-8 text-center text-slate-500">এখনো কোনো খরচ হয়নি</td></tr>`;
    } else {
      expTbody.innerHTML = currentData.expenses.map((item, idx) => {
        return `
          <tr class="hover:bg-slate-800/30 transition-colors whitespace-nowrap">
            <td class="py-2.5 px-2.5 text-slate-500 font-mono text-[11px]">${item.id || (idx + 1)}</td>
            <td class="py-2.5 px-2.5 text-slate-400 text-[11px]">${formatDateDisplay(item.date)}</td>
            <td class="py-2.5 px-2.5 text-xs font-semibold text-white">
              <span class="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 text-[11px]">${item.spender || '—'}</span>
            </td>
            <td class="py-2.5 px-2.5 text-xs text-slate-200 max-w-[150px] truncate" title="${item.description}">${item.description}</td>
            <td class="py-2.5 px-2 text-right text-slate-400 font-mono text-[11px]">${item.perKg ? formatTaka(item.perKg) : '—'}</td>
            <td class="py-2.5 px-2 text-right text-slate-400 font-mono text-[11px]">${item.kgBox || '—'}</td>
            <td class="py-2.5 px-2.5 text-right font-mono font-bold text-rose-400 text-xs">${formatTaka(item.amount)}</td>
            ${isAdmin ? `
              <td class="py-2.5 px-2 text-center admin-action-col">
                <button onclick="delItem('expense', ${item.id})" title="মুছুন" class="text-rose-400 hover:text-rose-300 p-1">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            ` : ''}
          </tr>
        `;
      }).join('');
    }
  }

  // ৩. দায়িত্বশীলদের ছবি ও পূর্ণাঙ্গ হিসাবসহ (গৃহীত, খরচ, হাতে আছে) প্রিমিয়াম কার্ড রেন্ডার
  const recContainer = document.getElementById('receiversPills');
  if (recContainer) {
    // নির্দিষ্ট সিরিয়াল: Rejaul, Arman, Fayez, Faruk
    const nameOrder = ['rejaul', 'arman', 'fayez', 'faruk'];

    // সদস্যদের ছবি ম্যাপিং
    const memberImages = {
      'rejaul': 'rejaul.jpeg',
      'arman': 'arman.jpg',
      'fayez': 'fayez.jpg',
      'faruk': 'faruk.jpg'
    };

    const colorThemes = {
      'rejaul': { avatar: 'from-emerald-500 to-teal-500', ring: 'ring-emerald-500/50', glow: 'border-emerald-500/30 bg-emerald-950/20' },
      'arman': { avatar: 'from-cyan-500 to-blue-500', ring: 'ring-cyan-500/50', glow: 'border-cyan-500/30 bg-cyan-950/20' },
      'fayez': { avatar: 'from-amber-500 to-orange-500', ring: 'ring-amber-500/50', glow: 'border-amber-500/20 bg-slate-900/60' },
      'faruk': { avatar: 'from-indigo-500 to-violet-500', ring: 'ring-indigo-500/50', glow: 'border-indigo-500/20 bg-slate-900/60' }
    };

    // সিরিয়াল অনুযায়ী সাজানো
    const sortedReceivers = [...currentData.receivers].sort((a, b) => {
      const iA = nameOrder.indexOf((a.name || '').toLowerCase());
      const iB = nameOrder.indexOf((b.name || '').toLowerCase());
      return (iA === -1 ? 99 : iA) - (iB === -1 ? 99 : iB);
    });

    recContainer.innerHTML = sortedReceivers.map(r => {
      const received = Number(r.received) || 0;
      const expense = Number(r.expense) || 0;
      const bal = Number(r.balance) || (received - expense);
      const hasFund = bal > 0;
      const nameKey = (r.name || '').toLowerCase();
      const imgPath = memberImages[nameKey] || '';
      const theme = colorThemes[nameKey] || { avatar: 'from-slate-700 to-slate-600', ring: 'ring-slate-700', glow: 'border-slate-800 bg-slate-900/40' };

      return `
        <div class="relative rounded-2xl p-4 border transition-all duration-300 group hover:-translate-y-1 hover:shadow-xl ${
          hasFund 
            ? `${theme.glow} shadow-md` 
            : 'border-slate-800/80 bg-slate-900/50 opacity-80'
        }">
          <!-- Profile Header (Image & Name) -->
          <div class="flex items-center gap-3 mb-3">
            <div class="relative shrink-0">
              ${imgPath ? `
                <img src="${imgPath}" alt="${r.name}" class="w-12 h-12 rounded-xl object-cover ring-2 ${theme.ring} shadow-md" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden'); this.nextElementSibling.classList.add('flex');">
                <div class="w-12 h-12 rounded-xl bg-gradient-to-tr ${theme.avatar} hidden items-center justify-center text-white font-bold text-base shadow-md">
                  ${r.name.charAt(0).toUpperCase()}
                </div>
              ` : `
                <div class="w-12 h-12 rounded-xl bg-gradient-to-tr ${theme.avatar} flex items-center justify-center text-white font-bold text-base shadow-md">
                  ${r.name.charAt(0).toUpperCase()}
                </div>
              `}
              <span class="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ${hasFund ? 'bg-emerald-500 ring-2 ring-slate-900' : 'bg-slate-500 ring-2 ring-slate-900'}"></span>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <h4 class="font-bold text-white text-sm truncate">${r.name}</h4>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  hasFund ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'
                }">
                  ${hasFund ? 'তহবিল আছে' : 'শূন্য'}
                </span>
              </div>
              <p class="text-[11px] text-slate-400">দায়িত্বশীল</p>
            </div>
          </div>

          <!-- Financial Breakdown: গৃহীত, খরচ, হাতে অবশিষ্ট -->
          <div class="space-y-1.5 pt-2.5 border-t border-slate-800/80 text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-[11px]">মোট গ্রহণ:</span>
              <span class="font-mono font-semibold text-slate-200">${formatTaka(received)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-[11px]">খরচ করেছে:</span>
              <span class="font-mono font-semibold ${expense > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}">${formatTaka(expense)}</span>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-slate-800/60">
              <span class="text-emerald-400 text-xs font-semibold">হাতে অবশিষ্ট:</span>
              <span class="font-mono text-sm sm:text-base font-black ${hasFund ? 'text-emerald-400' : 'text-slate-400'}">${formatTaka(bal)}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  updateAdminUI();
  lucide.createIcons();
}

// রিসিভার তহবিল আপডেট
function updateReceiver(name, dep, exp) {
  let rec = currentData.receivers.find(r => r.name.toLowerCase() === name.toLowerCase());
  if (rec) {
    rec.received = (Number(rec.received) || 0) + dep;
    rec.expense = (Number(rec.expense) || 0) + exp;
    rec.balance = rec.received - rec.expense;
  } else {
    currentData.receivers.push({
      name,
      received: dep,
      expense: exp,
      balance: dep - exp
    });
  }
}

// আইটেম মুছে ফেলা
function delItem(type, id) {
  if (!isAdmin) return;
  if (!confirm('মুছে ফেলতে চান?')) return;

  if (type === 'deposit') {
    currentData.deposits = currentData.deposits.filter(d => d.id !== id);
  } else {
    currentData.expenses = currentData.expenses.filter(e => e.id !== id);
  }

  render();
  saveLocal();
  showToast('মুছে ফেলা হয়েছে');
}

// শিট থেকে ডাটা ফেচ
async function fetchData(url) {
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.status === "success") {
      currentData = data;
      saveLocal();
      render();
      showToast('গুগল শিট থেকে ডাটা সিঙ্ক হয়েছে');
    }
  } catch (err) {
    console.warn('Sync error:', err);
    render();
  }
}

// শিটে পোস্ট
async function postToSheet(payload) {
  const url = localStorage.getItem(STORAGE_KEY_URL);
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    console.warn('Post error:', e);
  }
}

// লোকাল সেভ
function saveLocal() {
  localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(currentData));
}

// মডাল হেল্পার
function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

// টোস্ট
function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerText = msg;
  t.className = `fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl transition-all ${
    isError 
      ? 'bg-rose-950 border-rose-500/50 text-rose-200' 
      : 'bg-emerald-950 border-emerald-500/50 text-emerald-200'
  }`;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3000);
}
