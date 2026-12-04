/**
 * বাঁশগাড়ি মানবতার ফেরিওয়ালা - ড্যাশবোর্ড লজিক
 * ইউজার ও এডমিনদের জন্য সকল স্পেশাল ফিচার সংযুক্ত
 */

// প্রাথমিক ডাটা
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

// ==========================================
// কনফিগারেশন সেটিংস (সবার জন্য গিটহাবে সেভ থাকবে)
// ==========================================
const CONFIG = {
  // আপনার Google Apps Script Web App URL এখানে বসিয়ে গিটহাবে পুশ করলেই
  // পৃথিবীর যেকোনো মোবাইল বা ব্রাউজার থেকে সবাই স্বয়ংক্রিয়ভাবে লাইভ শিটের ডাটা দেখতে পারবে!
  SHEET_API_URL: "https://script.google.com/macros/s/AKfycbzi4s44MUEXh1B7-C63roeQWfXoBmziU3KAbi-oUUWqM6bQ2Ej-KwTwQxejTKi8oyk/exec", 
  DATA_JSON_URL: "./data.json"
};

// স্টেট
let currentData = { ...DEFAULT_DATA };
let isAdmin = (localStorage.getItem('bm_is_admin') === 'true') || (sessionStorage.getItem('bm_is_admin') === 'true');

// লোকাল স্টোরেজ কী
const STORAGE_KEY_URL = 'bm_sheet_url';
const STORAGE_KEY_PIN = 'bm_admin_pin';
const STORAGE_KEY_SAVED_PIN = 'bm_saved_admin_pin';

// কার্যকর API লিংক পাওয়া
function getActiveApiUrl() {
  return CONFIG.SHEET_API_URL || localStorage.getItem(STORAGE_KEY_URL) || "";
}

// কার্যকর উদ্যোগ / শিট ট্যাব পাওয়া
let previewTabName = "";

function getActiveTab() {
  return previewTabName || "";
}

// ডাইনামিক এডমিন পিন (শুধুমাত্র কেন্দ্রীয় গুগল শিটে সেভ থাকা পিন)
function getAdminPin() {
  if (currentData && currentData.adminPin) {
    return String(currentData.adminPin).trim();
  }
  return localStorage.getItem(STORAGE_KEY_PIN) || "";
}

// শুধুমাত্র গুগল শিটে সংরক্ষিত আসল পিন দিয়েই এডমিন লগইন করা যাবে (কোনো ডিফল্ট পিন থাকবে না)
function isValidAdminPin(enteredPin) {
  const p = String(enteredPin || '').trim();
  if (!p) return false;
  const currentPin = getAdminPin();
  if (!currentPin) return false;
  return p === currentPin;
}

// টাকার ফরম্যাট
function formatTaka(num) {
  return '৳ ' + (Number(num) || 0).toLocaleString('en-IN');
}

// পেমেন্ট মাধ্যম গুগল শিটের ড্রপডাউন ভ্যালিডেশনের সাথে মিল রেখে স্ট্যান্ডার্ডাইজ করা
function formatMethodForSheet(m) {
  const str = String(m || '').trim().toLowerCase();
  if (str.includes('bkash') || str.includes('বিকাশ')) return 'Bkash';
  if (str.includes('nagad') || str.includes('মোবাইল')) return 'Nagad';
  if (str.includes('cash') || str.includes('হাতে') || str === 'নগদ') return 'Cash';
  if (str.includes('bank') || str.includes('ব্যাংক')) return 'Bank';
  if (str.includes('rocket') || str.includes('রকেট')) return 'Rocket';
  return 'Bkash';
}

// তারিখ সুন্দর করে দেখানোর হেল্পার
function formatDateDisplay(dateStr, includeYear = false) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const options = {
      month: 'short',
      day: 'numeric'
    };
    if (includeYear) {
      options.year = 'numeric';
    }
    return d.toLocaleDateString('bn-BD', options);
  } catch (e) {
    return dateStr;
  }
}

// লোকাল ক্যাশ থেকে তাৎক্ষণিক ০.০৫ সেকেন্ডে সম্পূর্ণ ডাটা লোড ও রেন্ডার
function loadCachedData() {
  try {
    const cached = localStorage.getItem('bm_cached_data');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && (parsed.deposits || parsed.expenses)) {
        currentData = parsed;
        if (parsed.adminPin) {
          localStorage.setItem(STORAGE_KEY_PIN, String(parsed.adminPin).trim());
        }
        render();
        initNotice();
      }
    }
  } catch (e) {}
}

// অ্যাপ রান
async function startApp() {
  // রিলোড দিলে যেন সবসময় আসল ডিফল্ট ট্যাব লোড হয় (পুরানো সিলেক্ট করা ট্যাব যেন আটকে না থাকে)
  localStorage.removeItem('bm_sheet_tab');
  previewTabName = "";

  // ১. মেমোরি থেকে তাৎক্ষণিক ০.০৫ সেকেন্ডে সম্পূর্ণ ড্যাশবোর্ড রেন্ডার
  loadCachedData();

  // পেজ ওপেন হওয়ার সাথে সাথে তাৎক্ষণিক নোটিশ ইনিট (০ মিলিসেকেন্ডে রেন্ডার)
  initNotice();

  setupEvents();
  updateAdminUI();

  // সিক্রেট এডমিন ট্রিগার ও ইউআরএল চেক অবিলম্বে চালানো
  checkSecretAdminTrigger();
  setupSecretLogoTrigger();

  const today = new Date().toISOString().split('T')[0];
  const expDateInp = document.getElementById('inpExpenseDate');
  if (expDateInp) expDateInp.value = today;

  const currentApi = getActiveApiUrl();
  const inp = document.getElementById('inpSheetUrl');
  if (inp && currentApi) inp.value = currentApi;

  // ব্যাকগ্রাউন্ডে গুগল শিট থেকে লাইভ সিঙ্ক (ইউজারকে আটকে রাখবে না)
  loadGlobalData(true).then(() => {
    // নতুন কোনো দাতা প্রথমবার শেয়ার করা রশিদ লিংকে (?receipt=ID) ঢুকলে লাইভ ডাটা আসার পর রশিদ ওপেন নিশ্চিত করা
    checkUrlReceipt();
  });

  // স্বয়ংক্রিয় ব্যাকগ্রাউন্ড অটো-সিঙ্ক ইঞ্জিন চালু (কোনো রিফ্রেশ ছাড়াই রিয়েল-টাইম আপডেট)
  initAutoSync();

  // আজকের দৈনিক ভিজিটর গণনা ও এডমিন ব্যাজ আপডেট
  trackAndFetchDailyVisitors();

  // যদি ক্যাশে আগে থেকেই থাকে, তবে তাৎক্ষণিক রিসিট ওপেন হবে
  checkUrlReceipt();
}

let cachedDailyVisitors = null;

async function trackAndFetchDailyVisitors(forceReadOnly = false) {
  try {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    const storageKey = 'bm_visited_day';
    const alreadyCountedToday = localStorage.getItem(storageKey) === today;
    const action = (!forceReadOnly && !alreadyCountedToday) ? 'hit' : 'get';
    const url = `https://abacus.jasoncameron.dev/${action}/bashgari-manobotar-feriwala/daily-${today}`;

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.value === 'number') {
      cachedDailyVisitors = data.value;
      if (action === 'hit') {
        localStorage.setItem(storageKey, today);
      }
      renderDailyVisitorBadge();
    }
  } catch (err) {
    // নেটওয়ার্ক না থাকলে নীরব থাকবে
  }
}

function renderDailyVisitorBadge() {
  const wrapEl = document.getElementById('footerDailyVisitor');
  const countEl = document.getElementById('footerDailyVisitorCount');
  if (!countEl || cachedDailyVisitors === null) return;
  try {
    countEl.textContent = Number(cachedDailyVisitors).toLocaleString('bn-BD') + ' জন';
  } catch (e) {
    countEl.textContent = String(cachedDailyVisitors) + ' জন';
  }
  if (wrapEl) wrapEl.classList.remove('hidden');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}

window.addEventListener('load', () => {
  checkSecretAdminTrigger();
});

// গ্লোবাল ডাটা লোড ফাংশন
async function loadGlobalData(isSilent = true) {
  const apiUrl = getActiveApiUrl();
  const tabName = getActiveTab();
  
  if (apiUrl) {
    const fullFetchUrl = tabName 
      ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}tab=${encodeURIComponent(tabName)}&_t=${Date.now()}` 
      : `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}_t=${Date.now()}`;
    const success = await fetchData(fullFetchUrl, isSilent);
    if (success) return;
  }

  // শিট না থাকলে অথবা সংযোগ ব্যর্থ হলে সরাসরি গিটহাবের data.json থেকে লোড হবে:
  try {
    const res = await fetch(CONFIG.DATA_JSON_URL + '?t=' + Date.now());
    if (res.ok) {
      const data = await res.json();
      if (data && data.deposits) {
        try {
          const savedNotice = localStorage.getItem('bm_custom_notice');
          if (savedNotice) {
            const parsed = JSON.parse(savedNotice);
            const defaultText = '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
            if (parsed && parsed.text && parsed.text !== defaultText) {
              if (!data.notice) data.notice = {};
              data.notice.text = parsed.text;
              data.notice.visible = parsed.visible !== false;
            }
          }
        } catch (eNoticeLocal) {}
        currentData = data;
        initNotice();
        render();
        return;
      }
    }
  } catch (err) {
    console.warn('data.json fetch:', err);
  }

  // ডিফল্ট ব্যাকআপ রেন্ডার
  render();
  initNotice();
}

// গ্লোবাল এডমিন টগল ফাংশন (অনক্লিক ও ইভেন্ট লিসেনার উভয়ের জন্য)
function toggleAdminAuth(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (isAdmin) {
    isAdmin = false;
    sessionStorage.removeItem('bm_is_admin');
    localStorage.removeItem('bm_is_admin');
    if (window.location.hash.toLowerCase() === '#admin') {
      try {
        history.replaceState(null, null, window.location.pathname + window.location.search);
      } catch (err) {
        window.location.hash = '';
      }
    }
    updateAdminUI();
    render();
    showToast('এডমিন লগআউট সম্পন্ন হয়েছে');
    return;
  }

  // এডমিন লগইন ডায়ালগ ওপেন
  openModal('loginModal');
  const pinInp = document.getElementById('adminPinInput');
  if (pinInp) {
    pinInp.value = '';
    setTimeout(() => pinInp.focus(), 100);
  }
}

// ইভেন্ট সেটআপ
function setupEvents() {
  // রিফ্রেশ বাটন (ম্যানুয়াল ফোর্স সিঙ্ক)
  document.getElementById('refreshBtn')?.addEventListener('click', () => {
    triggerAutoSync(false);
  });

  // উদ্যোগ / শিট ট্যাব পরিবর্তন হ্যান্ডলার (শুধুমাত্র প্রিভিউ, রিলোড দিলে আসল ডিফল্ট ট্যাবে ফিরবে)
  function handleTabChange(selectedTab, fromAdmin = false) {
    previewTabName = selectedTab || "";
    const apiUrl = getActiveApiUrl();
    if (apiUrl) {
      const fullFetchUrl = `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}tab=${encodeURIComponent(selectedTab)}`;
      fetchData(fullFetchUrl);
      showToast(`উদ্যোগ পরিবর্তন: "${selectedTab}" লোড হচ্ছে...`);

      if (fromAdmin && isAdmin) {
        postToSheet({
          action: 'setActiveTab',
          pin: getAdminPin(),
          activeTab: selectedTab
        });
      }
    }
  }

  document.getElementById('initiativeSelect')?.addEventListener('change', (e) => handleTabChange(e.target.value, false));
  document.getElementById('adminTabSelect')?.addEventListener('change', (e) => handleTabChange(e.target.value, false));

  document.getElementById('setDefaultTabBtn')?.addEventListener('click', async () => {
    const selectedTab = document.getElementById('adminTabSelect')?.value || currentData.tabName;
    if (!selectedTab) return;
    const btn = document.getElementById('setDefaultTabBtn');
    if (btn) btn.disabled = true;
    try {
      const res = await postToSheet({
        action: 'setActiveTab',
        pin: getAdminPin(),
        activeTab: selectedTab
      });
      if (res && res.status === 'success') {
        localStorage.setItem('bm_sheet_tab', selectedTab);
        currentData.defaultTab = selectedTab;
        renderInitiativeSelector();
        showToast(`✓ "${selectedTab}" এখন সবার জন্য ডিফল্ট উদ্যোগ হিসেবে সেট হয়েছে!`);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById('createNewTabBtn')?.addEventListener('click', () => {
    openModal('createTabModal');
    if (window.lucide) lucide.createIcons();
  });

  document.getElementById('createTabForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tabName = document.getElementById('inpNewTabName')?.value.trim();
    const makeDefault = document.getElementById('chkMakeTabDefault')?.checked !== false;
    if (!tabName) return;

    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn ? btn.innerHTML : 'তৈরি করুন';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>ট্যাব তৈরি হচ্ছে...</span>`;
      if (window.lucide) lucide.createIcons();
    }

    try {
      const res = await postToSheet({
        action: 'createInitiativeTab',
        pin: getAdminPin(),
        tabName,
        makeDefault
      });
      if (res && res.status === 'success') {
        previewTabName = tabName;
        if (!currentData.availableTabs) currentData.availableTabs = [];
        if (!currentData.availableTabs.includes(tabName)) currentData.availableTabs.push(tabName);
        if (makeDefault) currentData.defaultTab = tabName;
        closeModal('createTabModal');
        e.target.reset();
        showToast(`✓ নতুন উদ্যোগ "${tabName}" অটো ফর্মুলাসহ তৈরি হয়েছে!`);
        loadGlobalData(false);
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = orig;
        if (window.lucide) lucide.createIcons();
      }
    }
  });

  // User Feature 1: অনুদান পাঠান মডাল (হেডার ব্যানার + ভাসমান ফ্লোটিং বাটন)
  const handleOpenDonateModal = () => {
    openModal('donateModal');
    lucide.createIcons();
  };
  const donateInfoBtnEl = document.getElementById('donateInfoBtn');
  const floatingDonateBtnEl = document.getElementById('floatingDonateBtn');
  donateInfoBtnEl?.addEventListener('click', handleOpenDonateModal);
  floatingDonateBtnEl?.addEventListener('click', handleOpenDonateModal);

  // স্ক্রল করে #donateInfoBtn (১) ভিউপোর্ট থেকে হারিয়ে গেলে #floatingDonateBtn (৪) দেখানো
  if (donateInfoBtnEl && floatingDonateBtnEl) {
    const toggleFloatingBtn = (show) => {
      if (show) {
        floatingDonateBtnEl.classList.remove('opacity-0', 'scale-90', 'pointer-events-none');
        floatingDonateBtnEl.classList.add('opacity-100', 'scale-100', 'pointer-events-auto');
      } else {
        floatingDonateBtnEl.classList.add('opacity-0', 'scale-90', 'pointer-events-none');
        floatingDonateBtnEl.classList.remove('opacity-100', 'scale-100', 'pointer-events-auto');
      }
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => toggleFloatingBtn(!entry.isIntersecting));
      }, { threshold: 0.05 });
      observer.observe(donateInfoBtnEl);
    } else {
      window.addEventListener('scroll', () => {
        const rect = donateInfoBtnEl.getBoundingClientRect();
        toggleFloatingBtn(rect.bottom <= 0 || rect.top >= window.innerHeight);
      }, { passive: true });
    }
  }
  document.getElementById('closeDonateModal')?.addEventListener('click', () => closeModal('donateModal'));
  document.getElementById('closeReceiptModal')?.addEventListener('click', () => closeModal('receiptModal'));

  // এডমিন বাটন (লগইন / লগআউট)
  document.getElementById('adminAuthBtn')?.addEventListener('click', toggleAdminAuth);

  // এডমিন লগইন সাবমিট
  document.getElementById('submitLoginBtn')?.addEventListener('click', doLogin);
  document.getElementById('adminPinInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doLogin();
  });

  // মডাল ক্লোজ বাটনসমূহ
  document.getElementById('closeLoginModal')?.addEventListener('click', () => closeModal('loginModal'));
  document.getElementById('closeDepositModal')?.addEventListener('click', () => closeModal('addDepositModal'));
  document.getElementById('closeExpenseModal')?.addEventListener('click', () => closeModal('addExpenseModal'));
  document.getElementById('closeSheetModal')?.addEventListener('click', () => closeModal('sheetModal'));
  document.getElementById('closeChangePinModal')?.addEventListener('click', () => closeModal('changePinModal'));
  document.getElementById('closeTransferModal')?.addEventListener('click', () => closeModal('transferModal'));
  document.getElementById('closeNoticeModal')?.addEventListener('click', () => closeModal('noticeModal'));
  document.getElementById('closeEditDepositModal')?.addEventListener('click', () => closeModal('editDepositModal'));
  document.getElementById('closeEditExpenseModal')?.addEventListener('click', () => closeModal('editExpenseModal'));

  // এডমিন বার বাটনসমূহ
  document.getElementById('openAddDepositBtn')?.addEventListener('click', () => openModal('addDepositModal'));
  document.getElementById('openAddExpenseBtn')?.addEventListener('click', () => {
    const expDateInp = document.getElementById('inpExpenseDate');
    if (expDateInp && !expDateInp.value) {
      expDateInp.value = new Date().toISOString().split('T')[0];
    }
    openModal('addExpenseModal');
  });
  const openAddDistModal = () => {
    const typeEl = document.getElementById('inpDistType');
    if (typeEl) {
      typeEl.value = 'ইফতার বাজার';
      document.getElementById('addDistCashBox')?.classList.add('hidden');
      document.getElementById('addDistCustomBox')?.classList.add('hidden');
    }
    openModal('addDistModal');
    if (window.lucide) lucide.createIcons();
  };
  document.getElementById('openAddDistBtn')?.addEventListener('click', openAddDistModal);
  document.getElementById('distSectionAddBtn')?.addEventListener('click', openAddDistModal);
  document.getElementById('distSearchInput')?.addEventListener('input', () => renderDistributions());

  document.getElementById('inpDistType')?.addEventListener('change', (e) => {
    const val = e.target.value;
    document.getElementById('addDistCashBox')?.classList.toggle('hidden', val !== 'CASH');
    document.getElementById('addDistCustomBox')?.classList.toggle('hidden', val !== 'CUSTOM');
  });
  document.getElementById('editDistType')?.addEventListener('change', (e) => {
    const val = e.target.value;
    document.getElementById('editDistCashBox')?.classList.toggle('hidden', val !== 'CASH');
    document.getElementById('editDistCustomBox')?.classList.toggle('hidden', val !== 'CUSTOM');
  });

  // বন্টন যোগ সাবমিট
  document.getElementById('addDistForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const origHTML = btn ? btn.innerHTML : 'তালিকায় যোগ করুন';
    const name = document.getElementById('inpDistName')?.value.trim();
    const address = document.getElementById('inpDistAddress')?.value.trim();
    const type = document.getElementById('inpDistType')?.value || 'ইফতার বাজার';
    let item = type;

    if (type === 'CASH') {
      const amt = Number(document.getElementById('inpDistCashAmount')?.value) || 0;
      if (amt <= 0) {
        showToast('দয়া করে টাকার সঠিক পরিমাণ লিখুন!', true);
        return;
      }
      item = `নগদ ৳ ${amt.toLocaleString('en-IN')}`;
    } else if (type === 'CUSTOM') {
      const custom = document.getElementById('inpDistCustomItem')?.value.trim();
      if (!custom) {
        showToast('দয়া করে সহায়তার বিবরণ লিখুন!', true);
        return;
      }
      item = custom;
    }

    if (!name) return;

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>সংরক্ষণ হচ্ছে...</span>`;
      if (window.lucide) lucide.createIcons();
    }

    if (!currentData.distributions) currentData.distributions = [];
    const maxId = currentData.distributions.reduce((m, d) => Math.max(m, Number(d.id) || 0), 0);
    const newEntry = { id: maxId + 1, name, address, item };
    currentData.distributions.push(newEntry);

    render();
    saveLocal();

    try {
      const res = await postToSheet({
        action: 'addDistribution',
        pin: getAdminPin(),
        name,
        address,
        item
      });
      if (res && res.id) newEntry.id = res.id;
      showToast('✓ বন্টন তালিকায় সফলভাবে যোগ হয়েছে!');
    } catch (err) {
      console.warn('Add distribution error:', err);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHTML;
        if (window.lucide) lucide.createIcons();
      }
      closeModal('addDistModal');
      e.target.reset();
    }
  });

  // বন্টন সংশোধন সাবমিট
  document.getElementById('editDistForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const origHTML = btn ? btn.innerHTML : 'আপডেট করুন';
    const id = Number(document.getElementById('editDistId')?.value);
    const name = document.getElementById('editDistName')?.value.trim();
    const address = document.getElementById('editDistAddress')?.value.trim();
    const type = document.getElementById('editDistType')?.value || 'ইফতার বাজার';
    let item = type;

    if (type === 'CASH') {
      const amt = Number(document.getElementById('editDistCashAmount')?.value) || 0;
      if (amt <= 0) {
        showToast('দয়া করে টাকার সঠিক পরিমাণ লিখুন!', true);
        return;
      }
      item = `নগদ ৳ ${amt.toLocaleString('en-IN')}`;
    } else if (type === 'CUSTOM') {
      const custom = document.getElementById('editDistCustomItem')?.value.trim();
      if (!custom) {
        showToast('দয়া করে সহায়তার বিবরণ লিখুন!', true);
        return;
      }
      item = custom;
    }

    const entry = (currentData.distributions || []).find(d => String(d.id) === String(id));
    const oldName = entry ? entry.name : name;
    if (entry) {
      entry.name = name;
      entry.address = address;
      entry.item = item;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>আপডেট হচ্ছে...</span>`;
      if (window.lucide) lucide.createIcons();
    }

    render();
    saveLocal();

    try {
      await postToSheet({
        action: 'editDistribution',
        pin: getAdminPin(),
        id,
        oldName,
        name,
        address,
        item
      });
      showToast('✓ বন্টন তথ্য আপডেট হয়েছে!');
    } catch (err) {
      console.warn('Edit distribution error:', err);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHTML;
        if (window.lucide) lucide.createIcons();
      }
      closeModal('editDistModal');
    }
  });
  document.getElementById('openTransferBtn')?.addEventListener('click', () => openTransferModal());
  document.getElementById('openNoticeModalBtn')?.addEventListener('click', () => openNoticeModal());
  document.getElementById('adminEditNoticeQuickBtn')?.addEventListener('click', () => openNoticeModal());
  document.getElementById('openChangePinBtn')?.addEventListener('click', () => openModal('changePinModal'));
  document.getElementById('sheetSettingsBtn')?.addEventListener('click', () => openModal('sheetModal'));
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportToExcelCSV);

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

  // এডিট খরচ ফর্মেও দর ও পরিমাণের গুণ
  const editPerKg = document.getElementById('editExpensePerKg');
  const editKgBox = document.getElementById('editExpenseKgBox');
  const editAmount = document.getElementById('editExpenseAmount');
  function autoCalcEditAmount() {
    const rate = parseFloat(editPerKg?.value) || 0;
    const qty = parseFloat(editKgBox?.value) || 0;
    if (rate > 0 && qty > 0) {
      editAmount.value = Math.round(rate * qty);
    }
  }
  editPerKg?.addEventListener('input', autoCalcEditAmount);
  editKgBox?.addEventListener('input', autoCalcEditAmount);

  // শিট লিংক ও উদ্যোগ সেভ
  document.getElementById('saveSheetUrlBtn')?.addEventListener('click', () => {
    const url = document.getElementById('inpSheetUrl')?.value.trim();
    const tabName = document.getElementById('inpSheetTabName')?.value.trim();
    if (!url) {
      showToast('সঠিক URL দিন', true);
      return;
    }
    localStorage.setItem(STORAGE_KEY_URL, url);
    if (tabName) {
      previewTabName = tabName;
    } else {
      previewTabName = '';
      localStorage.removeItem('bm_sheet_tab');
    }
    closeModal('sheetModal');
    
    // নির্দিষ্ট ট্যাব প্যারামিটারসহ ডাটা ফেচ
    const fullFetchUrl = tabName ? `${url}${url.includes('?') ? '&' : '?'}tab=${encodeURIComponent(tabName)}` : url;
    fetchData(fullFetchUrl);
  });

  // জমা যোগ ফর্ম সাবমিট
  document.getElementById('depositForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtn = btn ? btn.innerHTML : 'সংরক্ষণ করুন';
    const donor = document.getElementById('inpDonorName')?.value.trim();
    const receiver = document.getElementById('inpDepositReceiver')?.value.trim() || 'Rejaul';
    const rawMethod = document.getElementById('inpDepositMethod')?.value || 'Bkash';
    const method = formatMethodForSheet(rawMethod);
    const amount = parseFloat(document.getElementById('inpDepositAmount')?.value) || 0;
    const today = new Date().toISOString().split('T')[0];

    if (!donor || amount <= 0) return;

    if (btn) {
      btn.disabled = true;
      btn.className = "w-full mt-2 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/30";
      btn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i> <span>সফল হয়েছে! (Successful)</span>`;
      lucide.createIcons();
    }

    // পরবর্তী ক্রমিক সিরিয়াল আইডি নির্ধারণ
    const maxExistingId = currentData.deposits.reduce((max, d) => {
      const num = Number(d.id);
      return (!isNaN(num) && num < 100000 && num > max) ? num : max;
    }, 0);
    const nextSerialId = maxExistingId > 0 ? (maxExistingId + 1) : (currentData.deposits.length + 1);

    const newDep = {
      id: nextSerialId,
      donor,
      receiver,
      method,
      amount,
      date: today
    };

    currentData.deposits.push(newDep);
    updateReceiver(receiver, amount, 0);
    render();
    saveLocal();

    setTimeout(() => {
      closeModal('addDepositModal');
      document.getElementById('depositForm')?.reset();
      if (btn) {
        btn.disabled = false;
        btn.className = "w-full mt-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors";
        btn.innerHTML = originalBtn;
        lucide.createIcons();
      }
      showToast(`✓ সফল হয়েছে! ${donor}-এর ৳${amount.toLocaleString()} জমা যুক্ত হয়েছে।`);
    }, 500);

    postToSheet({
      action: 'addDeposit',
      pin: getAdminPin(),
      donor,
      receiver,
      method,
      amount,
      date: today
    });
  });

  // খরচ যোগ ফর্ম সাবমিট
  document.getElementById('expenseForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtn = btn ? btn.innerHTML : 'সংরক্ষণ করুন';
    const date = document.getElementById('inpExpenseDate')?.value || new Date().toISOString().split('T')[0];
    const spender = document.getElementById('inpExpenseSpender')?.value.trim() || 'Rejaul';
    const description = document.getElementById('inpExpenseDesc')?.value.trim();
    const perKg = parseFloat(document.getElementById('inpExpensePerKg')?.value) || 0;
    const kgBox = parseFloat(document.getElementById('inpExpenseKgBox')?.value) || 0;
    const amount = parseFloat(document.getElementById('inpExpenseAmount')?.value) || 0;

    if (!description || amount <= 0) return;

    if (btn) {
      btn.disabled = true;
      btn.className = "w-full mt-2 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-rose-600/30";
      btn.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4"></i> <span>সফল হয়েছে! (Successful)</span>`;
      lucide.createIcons();
    }

    // পরবর্তী ক্রমিক সিরিয়াল আইডি নির্ধারণ
    const maxExistingExpId = currentData.expenses.reduce((max, e) => {
      const num = Number(e.id);
      return (!isNaN(num) && num < 100000 && num > max) ? num : max;
    }, 0);
    const nextExpSerialId = maxExistingExpId > 0 ? (maxExistingExpId + 1) : (currentData.expenses.length + 1);

    const newExp = {
      id: nextExpSerialId,
      date,
      spender,
      description,
      perKg,
      kgBox,
      amount
    };

    currentData.expenses.push(newExp);
    updateReceiver(spender, 0, amount);
    render();
    saveLocal();

    setTimeout(() => {
      closeModal('addExpenseModal');
      document.getElementById('expenseForm')?.reset();
      if (btn) {
        btn.disabled = false;
        btn.className = "w-full mt-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors";
        btn.innerHTML = originalBtn;
        lucide.createIcons();
      }
      showToast(`✓ সফল হয়েছে! ৳${amount.toLocaleString()} খরচের বিবরণ যুক্ত হয়েছে।`);
    }, 500);

    postToSheet({
      action: 'addExpense',
      pin: getAdminPin(),
      date,
      spender,
      description,
      perKg,
      kgBox,
      amount
    });
  });

  // Admin Feature 2: কেন্দ্রীয় পিন পরিবর্তন ফর্ম সাবমিট (সবার ডিভাইসের জন্য স্বয়ংক্রিয় সিঙ্ক)
  document.getElementById('changePinForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtn = btn ? btn.innerHTML : 'পিন আপডেট করুন';
    const oldPin = document.getElementById('inpOldPin')?.value.trim();
    const newPin = document.getElementById('inpNewPin')?.value.trim();

    if (oldPin !== getAdminPin()) {
      showToast('পুরাতন পিন সঠিক নয়!', true);
      return;
    }
    if (!newPin || newPin.length < 4) {
      showToast('নতুন পিন কমপক্ষে ৪ সংখ্যার হতে হবে!', true);
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> <span>সেন্ট্রালি আপডেট হচ্ছে...</span>`;
      lucide.createIcons();
    }

    // লোকাল ও মেমোরি স্টেট আপডেট
    currentData.adminPin = newPin;
    localStorage.setItem(STORAGE_KEY_PIN, newPin);

    // গুগল শিট ডাটাবেজে সেন্ট্রাল আপডেট কল করা
    const apiUrl = getActiveApiUrl();
    if (apiUrl) {
      try {
        await postToSheet({
          action: 'updatePin',
          oldPin: oldPin,
          newPin: newPin
        });
      } catch (err) {
        console.warn('Central pin sync error:', err);
      }
    }

    setTimeout(() => {
      closeModal('changePinModal');
      document.getElementById('changePinForm')?.reset();
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalBtn;
        lucide.createIcons();
      }
      showToast('✓ সেন্ট্রাল এডমিন পিন সফলভাবে পরিবর্তন হয়েছে! এখন সব ডিভাইস থেকে এই নতুন পিন কার্যকর হবে।');
      
      // গিটহাবের data.json ফাইলেও স্বয়ংক্রিয়ভাবে আপডেট করে ডাউনলোড অফার করা
      setTimeout(() => {
        downloadDataJson();
      }, 700);
    }, 400);
  });

  // Admin Feature 4: অভ্যন্তরীণ তহবিল স্থানান্তর সাবমিট
  document.getElementById('transferForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtnHTML = btn ? btn.innerHTML : 'স্থানান্তর নিশ্চিত করুন';
    const from = document.getElementById('transferFrom')?.value;
    const to = document.getElementById('transferTo')?.value;
    const amount = parseFloat(document.getElementById('transferAmount')?.value) || 0;
    const method = document.getElementById('transferMethod')?.value || 'Cash';
    const note = document.getElementById('transferNote')?.value.trim();

    if (from === to) {
      showToast('প্রদানকারী ও গ্রহণকারী একই ব্যক্তি হতে পারবে না!', true);
      return;
    }
    if (amount <= 0) {
      showToast('টাকার সঠিক পরিমাণ দিন!', true);
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>স্থানান্তর হচ্ছে...</span>`;
      if (window.lucide) lucide.createIcons();
    }

    const today = new Date().toISOString().split('T')[0];

    // ১. রিসিভারদের লোকাল ব্যালেন্স সাথে সাথে সমন্বয়
    let sender = currentData.receivers.find(r => r.name.toLowerCase() === from.toLowerCase());
    let receiver = currentData.receivers.find(r => r.name.toLowerCase() === to.toLowerCase());

    if (sender) {
      sender.received = (Number(sender.received) || 0) - amount;
      sender.balance = sender.received - (Number(sender.expense) || 0);
    }
    if (receiver) {
      receiver.received = (Number(receiver.received) || 0) + amount;
      receiver.balance = receiver.received - (Number(receiver.expense) || 0);
    }

    // ২. জমার তালিকায় ১টি পরিষ্কার এন্ট্রি (দাতার ঘরে: Name (Transfer), রিসিভার: To, মেথড: Method)
    const maxExistingId = currentData.deposits.reduce((max, d) => {
      const num = Number(d.id);
      return (!isNaN(num) && num < 100000 && num > max) ? num : max;
    }, 0);

    const transferEntryInDeposits = {
      id: maxExistingId + 1,
      date: today,
      donor: `${from} (Transfer)`,
      receiver: to,
      method: method,
      amount: amount,
      isTransfer: true
    };

    currentData.deposits.push(transferEntryInDeposits);

    // ৩. ট্রানজেকশন হিস্ট্রি ট্র্যাকিং (মডালের হিস্ট্রি লিস্টের জন্য)
    if (!currentData.transfers) currentData.transfers = [];
    const transferEntry = {
      id: Date.now(),
      date: today,
      from,
      to,
      amount,
      method,
      note: note || 'তহবিল হস্তান্তর'
    };
    currentData.transfers.unshift(transferEntry);

    // মেইন পেজের হিসাব সাথে সাথে আপডেট
    render();
    saveLocal();

    try {
      const res = await postToSheet({
        action: 'transferFund',
        pin: getAdminPin(),
        from,
        to,
        amount,
        method,
        note,
        date: today
      });

      if (res && res.status === 'success') {
        showToast(`✓ সফল হয়েছে! ${from} থেকে ${to}-কে ৳${amount.toLocaleString()} (${method}) হস্তান্তর গুগল শিটে যুক্ত হয়েছে!`);
      }
    } catch (err) {
      console.warn('Transfer error:', err);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.className = "w-full mt-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors";
        btn.innerHTML = originalBtnHTML;
        if (window.lucide) lucide.createIcons();
      }
      closeModal('transferModal');
      document.getElementById('transferForm')?.reset();
    }
  });

  // Admin Feature 5: নোটিশ আপডেট সাবমিট
  document.getElementById('noticeForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = document.getElementById('inpNoticeText')?.value.trim();
    const isVisible = document.getElementById('inpNoticeVisible')?.checked;

    if (!currentData.notice) currentData.notice = {};
    currentData.notice.text = text;
    currentData.notice.visible = isVisible;

    // লোকাল স্টোরেজে স্থায়ী সংরক্ষণ (যাতে শিট রিফ্রেশ হলেও ব্রাউজারে নোটিশ সংরক্ষিত থাকে)
    try {
      localStorage.setItem('bm_custom_notice', JSON.stringify({
        text: text,
        visible: isVisible,
        updatedAt: Date.now()
      }));
    } catch (errStorage) {}

    initNotice();
    closeModal('noticeModal');
    showToast('নোটিশ সফলভাবে আপডেট হয়েছে!');

    postToSheet({
      action: 'updateNotice',
      pin: getAdminPin(),
      text,
      visible: isVisible
    });
  });

  // Admin Feature 3: এডিট জমা সাবমিট
  document.getElementById('editDepositForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtn = btn ? btn.innerHTML : 'আপডেট করুন';
    const id = Number(document.getElementById('editDepositId')?.value);
    const donor = document.getElementById('editDonorName')?.value.trim();
    const receiver = document.getElementById('editDepositReceiver')?.value || 'Rejaul';
    const rawMethod = document.getElementById('editDepositMethod')?.value || 'Bkash';
    const method = formatMethodForSheet(rawMethod);
    const amount = parseFloat(document.getElementById('editDepositAmount')?.value) || 0;

    const item = currentData.deposits.find(d => String(d.id) === String(id));
    if (item) {
      const oldDonor = item.donor;
      const oldReceiver = item.receiver;
      const oldAmount = item.amount;
      const itemDate = item.date || new Date().toISOString().split('T')[0];

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>সংরক্ষণ হচ্ছে...</span>`;
        if (window.lucide) lucide.createIcons();
      }

      // পুরানো রিসিভার থেকে টাকা বিয়োগ করে নতুন রিসিভারে সমন্বয়
      updateReceiver(oldReceiver, -oldAmount, 0);
      item.donor = donor;
      item.receiver = receiver;
      item.method = method;
      item.amount = amount;
      updateReceiver(receiver, amount, 0);

      render();
      saveLocal();

      try {
        const res = await postToSheet({
          action: 'editDeposit',
          pin: getAdminPin(),
          id,
          donor,
          receiver,
          method,
          amount,
          oldDonor,
          date: itemDate
        });

        if (res && res.status === 'success') {
          showToast('✓ গুগল শিটে জমা এন্ট্রি সফলভাবে আপডেট হয়েছে!');
        }
      } catch (err) {
        console.warn('Edit sync error:', err);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = originalBtn;
          if (window.lucide) lucide.createIcons();
        }
        closeModal('editDepositModal');
      }
    }
  });

  // Admin Feature 3: এডিট খরচ সাবমিট
  document.getElementById('editExpenseForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalBtn = btn ? btn.innerHTML : 'আপডেট করুন';
    const id = Number(document.getElementById('editExpenseId')?.value);
    const date = document.getElementById('editExpenseDate')?.value;
    const spender = document.getElementById('editExpenseSpender')?.value || 'Rejaul';
    const description = document.getElementById('editExpenseDesc')?.value.trim();
    const perKg = parseFloat(document.getElementById('editExpensePerKg')?.value) || 0;
    const kgBox = parseFloat(document.getElementById('editExpenseKgBox')?.value) || 0;
    const amount = parseFloat(document.getElementById('editExpenseAmount')?.value) || 0;

    const item = currentData.expenses.find(e => String(e.id) === String(id));
    if (item) {
      const oldSpender = item.spender;
      const oldDesc = item.description;
      const oldAmount = item.amount;

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> <span>সংরক্ষণ হচ্ছে...</span>`;
        if (window.lucide) lucide.createIcons();
      }

      updateReceiver(oldSpender, 0, -oldAmount);
      item.date = date;
      item.spender = spender;
      item.description = description;
      item.perKg = perKg;
      item.kgBox = kgBox;
      item.amount = amount;
      updateReceiver(spender, 0, amount);

      render();
      saveLocal();

      try {
        const res = await postToSheet({
          action: 'editExpense',
          pin: getAdminPin(),
          id,
          date,
          spender,
          description,
          perKg,
          kgBox,
          amount,
          oldSpender,
          oldDesc
        });

        if (res && res.status === 'success') {
          showToast('✓ গুগল শিটে খরচ এন্ট্রি সফলভাবে আপডেট হয়েছে!');
        }
      } catch (err) {
        console.warn('Edit expense sync error:', err);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = originalBtn;
          if (window.lucide) lucide.createIcons();
        }
        closeModal('editExpenseModal');
      }
    }
  });
}

// এডমিন লগইন
function doLogin() {
  const pinInput = document.getElementById('adminPinInput');
  const rememberCheckbox = document.getElementById('rememberPinCheckbox');
  const pin = pinInput?.value.trim();

  if (isValidAdminPin(pin)) {
    isAdmin = true;
    sessionStorage.setItem('bm_is_admin', 'true');
    
    // ডিভাইসে পিন মনে রাখা / সংরক্ষণ করা
    if (rememberCheckbox && rememberCheckbox.checked) {
      localStorage.setItem(STORAGE_KEY_SAVED_PIN, pin);
      localStorage.setItem('bm_is_admin', 'true'); // রিফ্রেশ দিলেও এডমিন মোড অন থাকবে
    } else {
      localStorage.removeItem(STORAGE_KEY_SAVED_PIN);
      localStorage.removeItem('bm_is_admin');
    }

    closeModal('loginModal');
    updateAdminUI();
    render();
    showToast('এডমিন মোড সক্রিয় হয়েছে!');
  } else {
    showToast('ভুল পিন কোড!', true);
  }
}

// লগইন মডাল ওপেন হলে সংরক্ষিত পিন অটো-লোড করা
function prepareLoginModal() {
  const pinInput = document.getElementById('adminPinInput');
  const rememberCheckbox = document.getElementById('rememberPinCheckbox');
  const clearBtn = document.getElementById('clearSavedPinBtn');
  const savedPin = localStorage.getItem(STORAGE_KEY_SAVED_PIN);

  if (savedPin) {
    if (pinInput) pinInput.value = savedPin;
    if (rememberCheckbox) rememberCheckbox.checked = true;
    if (clearBtn) {
      clearBtn.classList.remove('hidden');
      clearBtn.onclick = () => {
        localStorage.removeItem(STORAGE_KEY_SAVED_PIN);
        if (pinInput) pinInput.value = '';
        if (rememberCheckbox) rememberCheckbox.checked = false;
        clearBtn.classList.add('hidden');
        showToast('সংরক্ষিত পিন মুছে ফেলা হয়েছে');
      };
    }
  } else {
    if (pinInput) pinInput.value = '';
    if (rememberCheckbox) rememberCheckbox.checked = false;
    if (clearBtn) clearBtn.classList.add('hidden');
  }
}

// নোটিশ ইনিশিয়ালাইজ (গুগল শিট বা গিটহাব data.json বা লোকাল স্টোরেজ থেকে)
function initNotice() {
  const banner = document.getElementById('noticeBanner');
  const bannerText = document.getElementById('noticeBannerText');
  const quickBtn = document.getElementById('adminEditNoticeQuickBtn');

  let noticeObj = currentData.notice;
  
  // লোকাল স্টোরেজে সেভ করা কাস্টম নোটিশ চেক
  try {
    const savedNotice = localStorage.getItem('bm_custom_notice');
    if (savedNotice) {
      const parsed = JSON.parse(savedNotice);
      const defaultText = '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
      if ((!noticeObj || !noticeObj.text || noticeObj.text === defaultText) && parsed && parsed.text && parsed.text !== defaultText) {
        noticeObj = {
          text: parsed.text,
          visible: parsed.visible !== false
        };
        if (!currentData.notice) currentData.notice = {};
        currentData.notice.text = parsed.text;
        currentData.notice.visible = parsed.visible !== false;
      }
    }
  } catch (errStorage) {}

  if (!noticeObj) noticeObj = {};
  const text = noticeObj.text || '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
  const isVisible = noticeObj.visible !== false;

  if (bannerText) bannerText.innerText = text;

  if (banner) {
    if (isVisible) {
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  if (quickBtn) {
    if (isAdmin) quickBtn.classList.remove('hidden');
    else quickBtn.classList.add('hidden');
  }
}

function openNoticeModal() {
  const inpText = document.getElementById('inpNoticeText');
  const inpVis = document.getElementById('inpNoticeVisible');
  
  let noticeObj = currentData.notice;
  try {
    const savedNotice = localStorage.getItem('bm_custom_notice');
    if (savedNotice) {
      const parsed = JSON.parse(savedNotice);
      const defaultText = '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
      if ((!noticeObj || !noticeObj.text || noticeObj.text === defaultText) && parsed && parsed.text && parsed.text !== defaultText) {
        noticeObj = parsed;
      }
    }
  } catch (e) {}

  if (!noticeObj) noticeObj = {};
  if (inpText) inpText.value = noticeObj.text || '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
  if (inpVis) inpVis.checked = noticeObj.visible !== false;
  openModal('noticeModal');
}

// তহবিল স্থানান্তর মডাল ও ইতিহাস রেন্ডার
function openTransferModal() {
  renderTransferHistory();
  openModal('transferModal');
}

function renderTransferHistory() {
  const listEl = document.getElementById('transferHistoryList');
  const badgeEl = document.getElementById('transferCountBadge');
  const transfers = currentData.transfers || [];
  
  if (badgeEl) badgeEl.innerText = `${transfers.length} টি`;
  if (!listEl) return;

  if (transfers.length === 0) {
    listEl.innerHTML = `
      <div class="p-4 text-center text-slate-500 text-xs">
        এখনও কোনো তহবিল স্থানান্তর করা হয়নি
      </div>
    `;
    return;
  }

  listEl.innerHTML = transfers.map(t => `
    <div class="p-2.5 px-3 flex items-center justify-between gap-2 hover:bg-slate-900 transition-colors">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 font-medium text-slate-200">
          <span class="text-indigo-400 font-bold">${t.from}</span>
          <i data-lucide="arrow-right" class="w-3 h-3 text-slate-500"></i>
          <span class="text-emerald-400 font-bold">${t.to}</span>
        </div>
        <div class="text-[11px] text-slate-400 truncate mt-0.5">
          ${t.note || 'হস্তান্তর'} • <span class="font-mono text-slate-500">${formatDateDisplay(t.date)}</span>
        </div>
      </div>
      <div class="text-right shrink-0">
        <span class="font-mono font-bold text-indigo-300 text-xs sm:text-sm">৳ ${Number(t.amount || 0).toLocaleString('en-US')}</span>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

// এডমিন UI অবস্থা আপডেট
function updateAdminUI() {
  const adminAuthBtn = document.getElementById('adminAuthBtn');
  const btnText = document.getElementById('adminAuthBtnText');
  const adminBar = document.getElementById('adminBar');
  const privacyBadge = document.getElementById('donorPrivacyBadge');
  const quickBtn = document.getElementById('adminEditNoticeQuickBtn');
  const donateInfoBtn = document.getElementById('donateInfoBtn');
  const adminTabSelectorWrapper = document.getElementById('adminTabSelectorWrapper');

  if (adminAuthBtn) adminAuthBtn.classList.remove('hidden');

  if (donateInfoBtn) {
    donateInfoBtn.classList.remove('hidden');
    donateInfoBtn.style.display = '';
  }

  if (isAdmin) {
    if (btnText) btnText.innerText = "লগআউট";
    if (adminBar) {
      adminBar.style.display = 'block';
      adminBar.classList.remove('hidden');
    }
    const trialEntry = document.getElementById('adminTrialInitiativesEntry');
    if (trialEntry) {
      trialEntry.classList.remove('hidden');
      updateInitiativeEntryMeta();
    }
    document.querySelectorAll('.admin-init-only').forEach(el => el.classList.remove('hidden'));
    const initPage = document.getElementById('initiativesPageView');
    if (initPage && !initPage.classList.contains('hidden')) {
      renderAdminTrialInitiatives();
    }
    if (quickBtn) quickBtn.classList.remove('hidden');
    if (privacyBadge) {
      privacyBadge.innerHTML = '<i data-lucide="eye" class="w-3 h-3 text-emerald-400"></i> আসল নাম দৃশ্যমান';
      privacyBadge.className = "text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-semibold";
    }
    const distPrivacyBadge = document.getElementById('distPrivacyBadge');
    if (distPrivacyBadge) {
      distPrivacyBadge.innerHTML = '<i data-lucide="eye" class="w-3 h-3 text-teal-400"></i> পূর্ণ নাম দৃশ্যমান';
      distPrivacyBadge.className = "text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-teal-500/10 text-teal-300 border border-teal-500/30 flex items-center gap-1 font-semibold";
    }
  } else {
    if (btnText) btnText.innerText = "এডমিন";
    if (adminBar) {
      adminBar.style.display = 'none';
      adminBar.classList.add('hidden');
    }
    const trialEntry = document.getElementById('adminTrialInitiativesEntry');
    if (trialEntry) {
      trialEntry.classList.remove('hidden');
      updateInitiativeEntryMeta();
    }
    document.querySelectorAll('.admin-init-only').forEach(el => el.classList.add('hidden'));
    const initPage = document.getElementById('initiativesPageView');
    if (initPage && !initPage.classList.contains('hidden')) {
      renderAdminTrialInitiatives();
    }
    if (quickBtn) quickBtn.classList.add('hidden');
    if (privacyBadge) {
      privacyBadge.innerHTML = '<i data-lucide="eye-off" class="w-3 h-3"></i> দাতার নাম গোপন';
      privacyBadge.className = "text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1";
    }
    const distPrivacyBadge = document.getElementById('distPrivacyBadge');
    if (distPrivacyBadge) {
      distPrivacyBadge.innerHTML = '<i data-lucide="eye-off" class="w-3 h-3"></i> নাম গোপন (সম্মান সুরক্ষা)';
      distPrivacyBadge.className = "text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1";
    }
  }

  document.querySelectorAll('.admin-action-col').forEach(el => {
    if (isAdmin) {
      el.style.display = '';
      el.classList.remove('hidden');
    } else {
      el.style.display = 'none';
      el.classList.add('hidden');
    }
  });

  lucide.createIcons();
}

// সব রেন্ডার করা
function render() {
  const isDist = currentData.isDistribution || (currentData.tabName && currentData.tabName.includes('বন্টন'));
  const isTransferItem = (d) => Boolean(d.isTransfer || (d.amount < 0) || String(d.donor || '').includes('হস্তান্তর') || String(d.donor || '').toLowerCase().includes('transfer'));
  const realDeposits = currentData.deposits.filter(d => !isTransferItem(d));

  const totalDep = (currentData.summary && typeof currentData.summary.totalDeposit === 'number') 
    ? currentData.summary.totalDeposit 
    : realDeposits.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const totalExp = currentData.expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const balance = totalDep - totalExp;

  if (isDist) {
    const pkgCount = (currentData.summary && currentData.summary.totalDeposit) || realDeposits.length;
    document.getElementById('statTotalDeposit').innerText = `${pkgCount} টি প্যাকেজ`;
    document.getElementById('statTotalExpense').innerText = 'বন্টন সম্পন্ন';
    document.getElementById('statCurrentBalance').innerText = `${realDeposits.length} পরিবার`;
    document.getElementById('statDonorCount').innerText = `মোট বন্টনকৃত সহায়তা`;
    document.getElementById('statExpenseCount').innerText = `তালিকাভুক্ত পরিবার`;
  } else {
    document.getElementById('statTotalDeposit').innerText = formatTaka(totalDep);
    document.getElementById('statTotalExpense').innerText = formatTaka(totalExp);
    document.getElementById('statCurrentBalance').innerText = formatTaka(balance);
    document.getElementById('statDonorCount').innerText = `${realDeposits.length} জন শুভাকাঙ্ক্ষী`;
    document.getElementById('statExpenseCount').innerText = `${currentData.expenses.length} টি খরচ`;
  }
  document.getElementById('rightTotalExpenseText').innerText = formatTaka(totalExp);

  // ১. জমার তালিকা রেন্ডার
  const depTbody = document.getElementById('depositsTbody');
  if (depTbody) {
    // আসল অনুদানগুলো উপরে এবং সমস্ত হস্তান্তর (Transfer) এন্ট্রি সবার শেষে দেখানো
    const transferDeposits = currentData.deposits.filter(d => isTransferItem(d));
    const displayDeposits = [...realDeposits, ...transferDeposits];

    if (displayDeposits.length === 0) {
      depTbody.innerHTML = `<tr><td colspan="${isAdmin ? 7 : 5}" class="py-8 text-center text-slate-500">কোনো জমার তথ্য নেই</td></tr>`;
    } else {
      depTbody.innerHTML = displayDeposits.map((item, idx) => {
        const isTrans = isTransferItem(item);

        // যদি ট্রান্সফার এন্ট্রি হয় (আলাদা চোখ ধাঁধানো স্পেশাল কালার, বর্ডার ও স্পষ্ট ব্যাজ)
        if (isTrans) {
          return `
            <tr class="bg-indigo-950/45 hover:bg-indigo-900/50 transition-colors border-l-4 border-indigo-500 shadow-sm">
              <td class="hidden sm:table-cell py-3 px-3 text-indigo-400 font-mono text-[11px] font-bold">${idx + 1}</td>
              <td class="py-2.5 sm:py-3 px-2.5 sm:px-3 text-xs">
                <div class="flex flex-col gap-0.5">
                  <span class="text-indigo-200 font-bold flex items-center gap-1.5">
                    <i data-lucide="arrow-left-right" class="w-3.5 h-3.5 text-indigo-400 shrink-0"></i>
                    <span>${item.donor || 'তহবিল হস্তান্তর'}</span>
                  </span>
                  <span class="text-[10px] text-indigo-400/80 font-medium">অভ্যন্তরীণ তহবিল হস্তান্তর</span>
                </div>
              </td>
              <td class="py-3 px-3 text-xs">
                <span class="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-200 text-[11px] border border-indigo-500/40 font-bold inline-flex items-center gap-1">
                  <span>➔</span> ${item.receiver || '—'}
                </span>
              </td>
              <td class="py-3 px-2.5 text-xs">
                <div class="flex flex-col gap-0.5">
                  <span class="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px] border border-indigo-500/50 font-bold w-max flex items-center gap-1">
                    <i data-lucide="repeat" class="w-2.5 h-2.5 text-indigo-300"></i>
                    <span>হস্তান্তর</span>
                  </span>
                  <span class="text-[10px] text-slate-400 font-medium pl-1">${item.method || 'Cash'}</span>
                </div>
              </td>
              <td class="py-3 px-3 text-right font-mono font-bold text-indigo-300 text-xs">
                <span class="inline-block px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/30">
                  ⇄ ${formatTaka(item.amount)}
                </span>
              </td>
              <!-- রশিদ কলাম (হস্তান্তরের জন্য রশিদের প্রয়োজন নেই) -->
              ${isAdmin ? `
                <td class="py-3 px-2 text-center admin-action-col text-slate-600 font-mono text-xs">—</td>
              ` : ''}
              <!-- এডিট বাটন (শুধুমাত্র এডমিন) -->
              ${isAdmin ? `
                <td class="py-3 px-3 text-center admin-action-col">
                  <button onclick="openEditDeposit(${item.id})" title="সংশোধন করুন" class="text-cyan-400 hover:text-cyan-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                </td>
              ` : ''}
            </tr>
          `;
        }

        const displayName = isAdmin 
          ? `<span class="text-white font-semibold">${item.donor || 'অজ্ঞাত'}</span>` 
          : `<span class="text-emerald-400/90 font-medium">শুভাকাঙ্ক্ষী #${idx + 1}</span>`;

        const methodBadge = (() => {
          const m = (item.method || item.channel || 'বিকাশ').toLowerCase();
          if (m.includes('cash') || m === 'নগদ' || m.includes('হাতে')) {
            return `<span class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 text-[10px] border border-emerald-500/20 font-medium">নগদ</span>`;
          } else if (m.includes('nagad') || m.includes('মোবাইল')) {
            return `<span class="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 text-[10px] border border-orange-500/20 font-medium">নগদ</span>`;
          } else if (m.includes('bank') || m.includes('ব্যাংক')) {
            return `<span class="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 text-[10px] border border-blue-500/20 font-medium">ব্যাংক</span>`;
          }
          return `<span class="px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-300 text-[10px] border border-pink-500/20 font-medium">বিকাশ</span>`;
        })();

        return `
          <tr class="hover:bg-slate-800/30 transition-colors">
            <td class="hidden sm:table-cell py-2.5 px-3 text-slate-500 font-mono text-[11px]">${idx + 1}</td>
            <td class="py-2 sm:py-2.5 px-2.5 sm:px-3 text-xs">${displayName}</td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-3 text-xs">
              <span class="px-2 py-0.5 rounded bg-teal-500/10 text-teal-300 text-[11px] border border-teal-500/20">${item.receiver || '—'}</span>
            </td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-2.5 text-xs">
              ${methodBadge}
            </td>
            <td class="py-2 sm:py-2.5 px-2.5 sm:px-3 text-right font-mono font-bold text-emerald-400 text-xs">${formatTaka(item.amount)}</td>
            <!-- রশিদ কলাম (শুধুমাত্র এডমিনদের জন্য দৃশ্যমান) -->
            ${isAdmin ? `
              <td class="py-2.5 px-2 text-center admin-action-col">
                <button onclick="viewReceipt(${item.id})" title="অনলাইন রশিদ দেখুন / লিংক কপি করুন" class="p-1.5 rounded-lg text-teal-400 hover:text-white hover:bg-slate-800 transition-colors">
                  <i data-lucide="receipt" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            ` : ''}
            <!-- Admin Feature 3: শুধুমাত্র এডিট বাটন (এডমিনদের জন্য) -->
            ${isAdmin ? `
              <td class="py-2.5 px-3 text-center admin-action-col">
                <button onclick="openEditDeposit(${item.id})" title="সংশোধন করুন" class="text-cyan-400 hover:text-cyan-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            ` : ''}
          </tr>
        `;
      }).join('');
    }
  }

  // ২. খরচের তালিকা রেন্ডার
  const expTbody = document.getElementById('expensesTbody');
  if (expTbody) {
    if (currentData.expenses.length === 0) {
      expTbody.innerHTML = `<tr><td colspan="${isAdmin ? 8 : 7}" class="py-8 text-center text-slate-500">এখনো কোনো খরচ হয়নি</td></tr>`;
    } else {
      expTbody.innerHTML = currentData.expenses.map((item, idx) => {
        return `
          <tr class="hover:bg-slate-800/30 transition-colors whitespace-nowrap">
            <td class="hidden sm:table-cell py-2.5 px-2.5 text-slate-500 font-mono text-[11px]">${idx + 1}</td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-2.5 text-slate-400 text-[11px]">${formatDateDisplay(item.date)}</td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-2.5 text-xs font-semibold text-white">
              <span class="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 text-[11px]">${item.spender || '—'}</span>
            </td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-2.5 text-xs text-slate-200 max-w-[130px] sm:max-w-[150px] truncate" title="${item.description}">${item.description}</td>
            <td class="hidden sm:table-cell py-2.5 px-2 text-right text-slate-400 font-mono text-[11px]">${item.perKg ? formatTaka(item.perKg) : '—'}</td>
            <td class="py-2 sm:py-2.5 px-1.5 sm:px-2 text-right text-slate-400 font-mono text-[11px]">${item.kgBox || '—'}</td>
            <td class="py-2 sm:py-2.5 px-2 sm:px-2.5 text-right font-mono font-bold text-rose-400 text-xs">${formatTaka(item.amount)}</td>
            <!-- Admin Feature 3: শুধুমাত্র এডিট বাটন (ডিলিট অপশন থাকবে না) -->
            ${isAdmin ? `
              <td class="py-2.5 px-2 text-center admin-action-col">
                <button onclick="openEditExpense(${item.id})" title="সংশোধন করুন" class="text-cyan-400 hover:text-cyan-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
              </td>
            ` : ''}
          </tr>
        `;
      }).join('');
    }
  }

  // ৩. দায়িত্বশীলদের ছবি ও পূর্ণাঙ্গ হিসাবসহ প্রিমিয়াম কার্ড রেন্ডার (সিরিয়াল: Rejaul, Arman, Fayez, Faruk)
  const recContainer = document.getElementById('receiversPills');
  if (recContainer) {
    const nameOrder = ['rejaul', 'arman', 'fayez', 'faruk'];

    const memberImages = {
      'rejaul': 'rejaul.jpeg',
      'arman': 'arman.jpg',
      'fayez': 'fayez.jpg',
      'faruk': 'faruk.jpg'
    };

    const memberPhones = {
      'rejaul': '01517-824188',
      'arman': '01331-086671',
      'fayez': '01762-098200',
      'faruk': ''
    };

    const memberRawPhones = {
      'rejaul': '01517824188',
      'arman': '01331086671',
      'fayez': '01762098200',
      'faruk': ''
    };

    const colorThemes = {
      'rejaul': { avatar: 'from-emerald-500 to-teal-500', ring: 'ring-emerald-500/50', glow: 'border-emerald-500/30 bg-emerald-950/20' },
      'arman': { avatar: 'from-cyan-500 to-blue-500', ring: 'ring-cyan-500/50', glow: 'border-cyan-500/30 bg-cyan-950/20' },
      'fayez': { avatar: 'from-amber-500 to-orange-500', ring: 'ring-amber-500/50', glow: 'border-amber-500/20 bg-slate-900/60' },
      'faruk': { avatar: 'from-indigo-500 to-violet-500', ring: 'ring-indigo-500/50', glow: 'border-indigo-500/20 bg-slate-900/60' }
    };

    const baseMembers = [
      { name: "Rejaul", received: 0, expense: 0, balance: 0 },
      { name: "Arman", received: 0, expense: 0, balance: 0 },
      { name: "Fayez", received: 0, expense: 0, balance: 0 },
      { name: "Faruk", received: 0, expense: 0, balance: 0 }
    ];

    // শিট থেকে পাওয়া ডাটা দিয়ে বেস মেম্বারদের ভ্যালু আপডেট করা
    const receiversList = baseMembers.map(bm => {
      const found = (currentData.receivers || []).find(r => (r.name || '').toLowerCase() === bm.name.toLowerCase());
      if (found) {
        return {
          ...bm,
          received: Number(found.received) || 0,
          expense: Number(found.expense) || 0,
          balance: Number(found.balance) || ((Number(found.received) || 0) - (Number(found.expense) || 0))
        };
      }
      return bm;
    });

    // এছাড়া যদি শিটে অন্য কোনো অতিরিক্ত ব্যক্তি থাকে তাদেরও যুক্ত করা
    (currentData.receivers || []).forEach(r => {
      if (r && r.name && !nameOrder.includes(r.name.toLowerCase())) {
        receiversList.push(r);
      }
    });

    const sortedReceivers = receiversList.sort((a, b) => {
      const iA = nameOrder.indexOf((a.name || '').toLowerCase());
      const iB = nameOrder.indexOf((b.name || '').toLowerCase());
      return (iA === -1 ? 99 : iA) - (iB === -1 ? 99 : iB);
    });

    recContainer.innerHTML = sortedReceivers.map(r => {
      const nameKey = (r.name || '').toLowerCase();
      const imgPath = memberImages[nameKey] || '';
      const phone = memberPhones[nameKey] || '';
      const rawPhone = memberRawPhones[nameKey] || '';
      const theme = colorThemes[nameKey] || { avatar: 'from-slate-700 to-slate-600', ring: 'ring-slate-700', glow: 'border-slate-800 bg-slate-900/40' };

      // এই দায়িত্বশীলের সরাসরি দাতাদের থেকে মোট সংগ্রহ (যা জমার তালিকার ফিল্টারের সাথে হুবহু মিলবে)
      const directCollected = currentData.deposits
        .filter(d => !isTransferItem(d) && (d.receiver || '').trim().toLowerCase() === nameKey)
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

      // এই ব্যক্তি অন্যকে কত টাকা হস্তান্তর দিয়েছেন (যেমন: Rejaul (Transfer))
      const transferredOut = currentData.deposits
        .filter(d => isTransferItem(d) && (d.donor || '').toLowerCase().includes(nameKey))
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

      // এই ব্যক্তি অন্যের থেকে কত টাকা হস্তান্তর পেয়েছেন
      const transferredIn = currentData.deposits
        .filter(d => isTransferItem(d) && (d.receiver || '').trim().toLowerCase() === nameKey)
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

      const netCalc = directCollected + transferredIn - transferredOut;
      const received = (transferredOut > 0 || transferredIn > 0) ? netCalc : (Number(r.received) || directCollected);
      const expense = Number(r.expense) || 0;
      const bal = received - expense;
      const hasFund = bal > 0;

      return `
        <div class="relative rounded-xl sm:rounded-2xl p-2.5 sm:p-4 border transition-all duration-300 group hover:-translate-y-1 hover:shadow-xl ${
          hasFund 
            ? `${theme.glow} shadow-md` 
            : 'border-slate-800/80 bg-slate-900/50 opacity-80'
        }">
          <div class="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
            <div class="relative shrink-0">
              ${imgPath ? `
                <img src="${imgPath}" alt="${r.name}" class="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl object-cover ring-2 ${theme.ring} shadow-md" onerror="this.classList.add('hidden'); this.nextElementSibling.classList.remove('hidden'); this.nextElementSibling.classList.add('flex');">
                <div class="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-tr ${theme.avatar} hidden items-center justify-center text-white font-bold text-sm sm:text-base shadow-md">
                  ${r.name.charAt(0).toUpperCase()}
                </div>
              ` : `
                <div class="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gradient-to-tr ${theme.avatar} flex items-center justify-center text-white font-bold text-sm sm:text-base shadow-md">
                  ${r.name.charAt(0).toUpperCase()}
                </div>
              `}
              <span class="absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full ${hasFund ? 'bg-emerald-500 ring-2 ring-slate-900' : 'bg-slate-500 ring-2 ring-slate-900'}"></span>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <h4 class="font-bold text-white text-xs sm:text-sm truncate">${r.name}</h4>
                <span class="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  hasFund ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'
                }">
                  ${hasFund ? 'তহবিল আছে' : 'শূন্য'}
                </span>
              </div>
              <div class="flex items-center justify-between gap-1 mt-0.5">
                <p class="hidden sm:block text-[11px] text-slate-400">দায়িত্বশীল</p>
                ${phone ? `
                  <a href="tel:${rawPhone}" class="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-400 hover:text-emerald-300 font-mono transition-colors truncate" title="সরাসরি কল করতে ক্লিক করুন">
                    <i data-lucide="phone" class="w-2.5 h-2.5 shrink-0"></i>
                    <span class="truncate">${phone}</span>
                  </a>
                ` : ''}
              </div>
            </div>
          </div>

          <div class="space-y-1 sm:space-y-1.5 pt-2 sm:pt-2.5 border-t border-slate-800/80 text-[11px] sm:text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-[11px]" title="${(transferredOut > 0 || transferredIn > 0) ? 'সরাসরি দাতাদের থেকে সংগৃহীত মোট অনুদান' : 'মোট গ্রহণকৃত তহবিল'}">
                ${(transferredOut > 0 || transferredIn > 0) ? 'সরাসরি সংগ্রহ:' : 'মোট গ্রহণ:'}
              </span>
              <span class="font-mono font-semibold text-slate-200">
                ${formatTaka((transferredOut > 0 || transferredIn > 0) ? (directCollected || received) : received)}
              </span>
            </div>

            ${transferredOut > 0 ? `
              <div class="flex items-center justify-between text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20 text-[11px]">
                <span class="flex items-center gap-1 text-slate-300">
                  <i data-lucide="arrow-up-right" class="w-3 h-3 text-amber-400 shrink-0"></i>
                  <span>অন্যকে হস্তান্তর:</span>
                </span>
                <span class="font-mono font-bold text-amber-300">-${formatTaka(transferredOut)}</span>
              </div>
            ` : ''}

            ${transferredIn > 0 ? `
              <div class="flex items-center justify-between text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-lg border border-indigo-500/20 text-[11px]">
                <span class="flex items-center gap-1 text-slate-300">
                  <i data-lucide="arrow-down-left" class="w-3 h-3 text-indigo-400 shrink-0"></i>
                  <span>হস্তান্তর প্রাপ্তি:</span>
                </span>
                <span class="font-mono font-bold text-indigo-300">+${formatTaka(transferredIn)}</span>
              </div>
            ` : ''}

            ${(transferredOut > 0 || transferredIn > 0) ? `
              <div class="flex items-center justify-between text-slate-300 text-[11px] pt-0.5 px-2 py-0.5 rounded-lg bg-cyan-950/30 border border-cyan-500/20">
                <span class="text-cyan-400 font-semibold">কার্যকর তহবিল:</span>
                <span class="font-mono font-bold text-cyan-300">${formatTaka(received)}</span>
              </div>
            ` : ''}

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

  const dashBadge = document.getElementById('dashActiveTabBadge');
  if (dashBadge) dashBadge.textContent = currentData.tabName || 'Ramadan 2027';

  renderDistributions();
  if (!document.getElementById('summaryPageView')?.classList.contains('hidden')) {
    renderSummaryPageContent();
  }
  updateAdminUI();
  renderInitiativeSelector();
  lucide.createIcons();
}

// বন্টন তালিকা রেন্ডার (Distribution List)
function getDistItemBadge(itemStr) {
  const s = String(itemStr || 'প্যাকেজ');
  if (s.includes('নগদ') || s.includes('৳')) {
    return `<span class="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold whitespace-nowrap">💵 ${s} ✓</span>`;
  }
  if (s.includes('ইফতার')) {
    return `<span class="px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold whitespace-nowrap">🌙 ${s} ✓</span>`;
  }
  if (s.includes('শীতের') || s.includes('কম্বল') || s.includes('কাপড়')) {
    return `<span class="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold whitespace-nowrap">🧥 ${s} ✓</span>`;
  }
  if (s.includes('প্যাকেজ')) {
    return `<span class="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold whitespace-nowrap">📦 ${s} ✓</span>`;
  }
  return `<span class="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold whitespace-nowrap">✨ ${s} ✓</span>`;
}

function renderDistributions() {
  const tbody = document.getElementById('distributionsTbody');
  const countBadge = document.getElementById('statDistCount');
  const headerBadge = document.getElementById('headerDistBadge');
  const tabBadge = document.getElementById('distPageTabBadge');
  const list = Array.isArray(currentData.distributions) ? currentData.distributions : [];

  if (countBadge) countBadge.textContent = `মোট ${list.length} পরিবার`;
  if (headerBadge) headerBadge.textContent = String(list.length);
  if (tabBadge) tabBadge.textContent = `উদ্যোগ: ${currentData.tabName || 'চলমান'}`;
  if (!tbody) return;

  const q = (document.getElementById('distSearchInput')?.value || '').trim().toLowerCase();
  const filtered = list.filter(d => {
    if (!q) return true;
    return (d.address || '').toLowerCase().includes(q) ||
           (d.item || '').toLowerCase().includes(q) ||
           (isAdmin && (d.name || '').toLowerCase().includes(q));
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isAdmin ? 5 : 4}" class="py-8 text-center text-slate-500">এখনো কোনো বন্টন তথ্য নেই</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((row, idx) => `
    <tr class="hover:bg-slate-800/30 transition-colors">
      <td class="py-2.5 px-3 text-slate-500 font-mono text-[11px]">${idx + 1}</td>
      <td class="py-2.5 px-3 text-xs font-semibold">
        ${isAdmin
          ? `<span class="text-white">${row.name || 'অজ্ঞাত'}</span>`
          : `<span class="text-teal-300">উপকারভোগী পরিবার #${idx + 1}</span>`
        }
      </td>
      <td class="py-2.5 px-3 text-xs text-slate-300">${row.address || '—'}</td>
      <td class="py-2.5 px-3 text-xs">${getDistItemBadge(row.item)}</td>
      ${isAdmin ? `
        <td class="py-2.5 px-3 text-center admin-action-col">
          <div class="inline-flex items-center gap-1">
            <button onclick="openEditDist(${row.id})" title="সংশোধন করুন" class="text-cyan-400 hover:text-cyan-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button onclick="deleteDistribution(${row.id})" title="মুছে ফেলুন" class="text-rose-400 hover:text-rose-300 p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </td>
      ` : ''}
    </tr>
  `).join('');
}

function openEditDist(id) {
  const entry = (currentData.distributions || []).find(d => String(d.id) === String(id));
  if (!entry) return;

  document.getElementById('editDistId').value = entry.id;
  document.getElementById('editDistName').value = entry.name || '';
  document.getElementById('editDistAddress').value = entry.address || '';

  const typeSel = document.getElementById('editDistType');
  const cashBox = document.getElementById('editDistCashBox');
  const customBox = document.getElementById('editDistCustomBox');
  const cashInp = document.getElementById('editDistCashAmount');
  const customInp = document.getElementById('editDistCustomItem');
  const itemStr = String(entry.item || 'ইফতার বাজার').trim();

  if (itemStr === 'ইফতার বাজার' || itemStr === 'প্যাকেজ' || itemStr === 'শীতের কাপড়') {
    typeSel.value = itemStr;
    cashBox?.classList.add('hidden');
    customBox?.classList.add('hidden');
  } else if (itemStr.includes('নগদ') || itemStr.includes('৳')) {
    typeSel.value = 'CASH';
    const num = itemStr.replace(/[^0-9.]/g, '');
    if (cashInp) cashInp.value = num;
    cashBox?.classList.remove('hidden');
    customBox?.classList.add('hidden');
  } else {
    typeSel.value = 'CUSTOM';
    if (customInp) customInp.value = itemStr;
    cashBox?.classList.add('hidden');
    customBox?.classList.remove('hidden');
  }

  openModal('editDistModal');
  if (window.lucide) lucide.createIcons();
}

async function deleteDistribution(id) {
  if (!isAdmin) return;
  if (!confirm('আপনি কি নিশ্চিত যে এই বন্টন তথ্যটি মুছে ফেলতে চান?')) return;

  const entry = (currentData.distributions || []).find(d => String(d.id) === String(id));
  const oldName = entry ? entry.name : '';
  currentData.distributions = (currentData.distributions || [])
    .filter(d => String(d.id) !== String(id))
    .map((d, i) => ({ ...d, id: i + 1 }));
  render();
  saveLocal();

  try {
    await postToSheet({
      action: 'deleteDistribution',
      pin: getAdminPin(),
      id,
      oldName
    });
    showToast('✓ বন্টন তথ্য মুছে ফেলা হয়েছে!');
  } catch (err) {
    console.warn('Delete distribution error:', err);
  }
}

// উদ্যোগ / শিট ট্যাব সিলেক্টর রেন্ডার (হেডার এবং এডমিন বারে লাইভ সিঙ্ক)
function renderInitiativeSelector() {
  const headerWrapper = document.getElementById('initiativeSelectorWrapper');
  const adminSelect = document.getElementById('adminTabSelect');

  const tabs = currentData.availableTabs || [];
  const currentTab = currentData.tabName || getActiveTab() || "Ramadan 2027";

  // এডমিন বারের ড্রপডাউন পপুলেট করা
  if (adminSelect) {
    if (tabs.length > 0) {
      adminSelect.innerHTML = tabs.map(t => {
        const isSelected = (t === currentTab) ? 'selected' : '';
        const isDef = (t === currentData.defaultTab) ? ' ★ (ডিফল্ট)' : '';
        return `<option value="${t}" ${isSelected}>${t}${isDef}</option>`;
      }).join('');
    } else {
      adminSelect.innerHTML = `<option value="">মূল শিট (${currentTab || 'Default'})</option>`;
    }
  }

  const defBtn = document.getElementById('setDefaultTabBtn');
  if (defBtn) {
    const isAlreadyDefault = currentData.defaultTab && currentTab === currentData.defaultTab;
    if (isAlreadyDefault) {
      defBtn.textContent = '✓ ডিফল্ট';
      defBtn.className = 'px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap';
    } else {
      defBtn.textContent = '★ ডিফল্ট করুন';
      defBtn.className = 'px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold hover:bg-amber-500/30 transition-colors cursor-pointer whitespace-nowrap';
    }
  }

  if (headerWrapper) {
    headerWrapper.classList.add('hidden');
    headerWrapper.classList.remove('flex');
  }
}

// গ্লোবাল ট্যাব পরিবর্তন হ্যান্ডলার
function handleTabChangeGlobal(selectedTab) {
  localStorage.setItem('bm_sheet_tab', selectedTab);
  const apiUrl = getActiveApiUrl();
  if (apiUrl) {
    const fullFetchUrl = `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}tab=${encodeURIComponent(selectedTab)}`;
    fetchData(fullFetchUrl);
    showToast(`উদ্যোগ পরিবর্তন: "${selectedTab}" লোড হচ্ছে...`);
  }
}

// সংখ্যা থেকে বাংলায় কথায় রূপান্তর (Bangladeshi Numbering System)
function numberToBengaliWords(n) {
  const num = parseInt(n, 10);
  if (isNaN(num) || num <= 0) return 'শূন্য টাকা মাত্র';

  const units = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ', 
    'এগারো', 'বারো', 'তেরো', 'চোদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ', 
    'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ', 
    'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ', 
    'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ', 
    'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট', 
    'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর', 
    'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আঠাত্তর', 'ঊনআশি', 'আশি', 
    'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'অষ্টআশি', 'ঊননব্বই', 'নব্বই', 
    'একানব্বই', 'বানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'];

  function convertSubThousand(val) {
    let s = '';
    const h = Math.floor(val / 100);
    const rem = val % 100;
    if (h > 0) {
      s += (h === 1 ? 'এক শত ' : units[h] + ' শত ');
    }
    if (rem > 0) {
      s += units[rem] + ' ';
    }
    return s;
  }

  let words = '';
  let rem = num;

  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  if (crore > 0) {
    words += (crore < 100 ? units[crore] : numberToBengaliWords(crore).replace(' টাকা মাত্র', '')) + ' কোটি ';
  }

  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  if (lakh > 0) {
    words += units[lakh] + ' লক্ষ ';
  }

  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  if (thousand > 0) {
    words += units[thousand] + ' হাজার ';
  }

  if (rem > 0) {
    words += convertSubThousand(rem);
  }

  return words.trim() + ' টাকা মাত্র';
}

let currentReceiptId = null;
let currentReceiptDonor = '';

// User Feature 2: অনলাইন মানি রিসিট দেখা
function viewReceipt(depositId) {
  const item = currentData.deposits.find(d => String(d.id) === String(depositId));
  if (!item || item.isTransfer || item.amount <= 0 || String(item.donor || '').includes('হস্তান্তর')) return;

  currentReceiptId = depositId;

  // ডিরেক্ট লিংকে আসলে অথবা এডমিন হলে আসল নাম দেখা যাবে
  const urlParamReceipt = new URLSearchParams(window.location.search).get('receipt');
  const isDirectLink = urlParamReceipt && (parseInt(urlParamReceipt, 10) === depositId);
  const displayName = (isAdmin || isDirectLink) ? (item.donor || 'সম্মানিত দাতা') : 'সম্মানিত শুভাকাঙ্ক্ষী';

  currentReceiptDonor = (item.donor || displayName || 'দাতা').trim();

  const rcptId = document.getElementById('rcptId');
  const rcptDate = document.getElementById('rcptDate');
  const rcptDonor = document.getElementById('rcptDonor');
  const rcptAddress = document.getElementById('rcptAddress');
  const rcptAmountWords = document.getElementById('rcptAmountWords');
  const rcptPurpose = document.getElementById('rcptPurpose');
  const rcptReceiver = document.getElementById('rcptReceiver');
  const rcptAmount = document.getElementById('rcptAmount');
  const rcptVerifyLink = document.getElementById('rcptVerifyLink');
  const rcptSignName = document.getElementById('rcptSignName');
  const rcptHeaderLogo = document.getElementById('rcptHeaderLogo');
  const rcptWatermarkLogo = document.getElementById('rcptWatermarkLogo');

  // সিকিউর Base64 লোগো সেট করা যাতে ছবি ডাউনলোড ক্যানভাস সিকিউরিটি এরর না দেয়
  if (typeof LOGO_BASE64 !== 'undefined' && LOGO_BASE64) {
    if (rcptHeaderLogo) rcptHeaderLogo.src = LOGO_BASE64;
    if (rcptWatermarkLogo) rcptWatermarkLogo.src = LOGO_BASE64;
  }

  // পেমেন্ট মাধ্যম বক্স
  const payBoxCash = document.getElementById('payBoxCash');
  const payBoxBkash = document.getElementById('payBoxBkash');
  const payBoxNagad = document.getElementById('payBoxNagad');
  const payBoxBank = document.getElementById('payBoxBank');

  const formattedDate = formatDateDisplay(item.date || new Date().toISOString().split('T')[0], true);
  const receiverName = item.receiver || 'Rejaul';

  // সুন্দর ও ধারাবাহিক সিরিয়াল ভাউচার নম্বর (#BMF-0001, #BMF-0002, ইত্যাদি)
  // টেবিলের সিরিয়াল বা আইডি বড় টাইমস্ট্যাম্প হলেও সুশৃঙ্খল সিরিয়াল তৈরি করা
  const itemIndex = currentData.deposits.findIndex(d => d.id === depositId);
  const serialNo = (item.id && Number(item.id) < 100000) 
    ? Number(item.id) 
    : (itemIndex !== -1 ? (currentData.deposits.length - itemIndex) : 1);
  const formattedVoucherNo = `#BMF-${String(serialNo).padStart(4, '0')}`;

  if (rcptId) rcptId.innerText = formattedVoucherNo;
  if (rcptDate) rcptDate.innerText = formattedDate;
  if (rcptDonor) rcptDonor.innerText = displayName;
  if (rcptAddress) rcptAddress.innerText = 'বাঁশগাড়ি, রায়পুরা, নরসিংদী';
  if (rcptAmountWords) rcptAmountWords.innerText = numberToBengaliWords(item.amount);
  if (rcptPurpose) rcptPurpose.innerText = 'অসহায় ও দুস্থদের সহায়তা তহবিল (অনুদান)';
  if (rcptReceiver) rcptReceiver.innerText = `${receiverName} (বাঁশগাড়ি মানবতার ফেরিওয়ালা)`;
  if (rcptAmount) rcptAmount.innerText = `${formatTaka(item.amount)}/-`;
  if (rcptSignName) rcptSignName.innerText = receiverName;

  // পেমেন্ট মেথড টিক মার্ক সেট করা (ডিফল্ট অটো বিকাশ সিলেক্টেড)
  const method = (item.method || item.channel || '').toLowerCase();
  if (method.includes('cash') || method.includes('নগদ (হাতে)') || method === 'নগদ') {
    selectPaymentMethod('cash');
  } else if (method.includes('nagad') || method.includes('নগদ (মোবাইল)')) {
    selectPaymentMethod('nagad');
  } else if (method.includes('bank') || method.includes('ব্যাংক')) {
    selectPaymentMethod('bank');
  } else {
    // ডিফল্ট অটো বিকাশ সিলেক্টেড থাকবে
    selectPaymentMethod('bkash');
  }

  // যাচাইকরণ সরাসরি শেয়ার লিংক
  const shareUrl = `${window.location.origin}${window.location.pathname}?receipt=${item.id}`;
  if (rcptVerifyLink) {
    rcptVerifyLink.innerText = shareUrl;
    rcptVerifyLink.href = shareUrl;
  }

  openModal('receiptModal');
  lucide.createIcons();
}

// ম্যানুয়াল পেমেন্ট মেথড সিলেকশন (নগদ, বিকাশ, নগদ-মোবাইল, ব্যাংক)
function selectPaymentMethod(type) {
  const payBoxCash = document.getElementById('payBoxCash');
  const payBoxBkash = document.getElementById('payBoxBkash');
  const payBoxNagad = document.getElementById('payBoxNagad');
  const payBoxBank = document.getElementById('payBoxBank');

  const setCheck = (el, isChecked) => {
    if (!el) return;
    if (isChecked) {
      el.classList.add('checked');
      el.innerText = '✓';
    } else {
      el.classList.remove('checked');
      el.innerText = '';
    }
  };

  setCheck(payBoxCash, type === 'cash');
  setCheck(payBoxBkash, type === 'bkash');
  setCheck(payBoxNagad, type === 'nagad');
  setCheck(payBoxBank, type === 'bank');
}

// রশিদ ছবি হিসেবে ডাউনলোড (Ultra HD Quality Image - Works Offline & Everywhere)
async function downloadReceiptImage(btn) {
  const el = document.getElementById('receiptPrintArea');
  if (!el) return;

  const origBtnText = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>ছবি তৈরি হচ্ছে...</span>`;
    lucide.createIcons();
  }

  showToast('হাই-কোয়ালিটি রশিদ ছবি তৈরি হচ্ছে...');

  // ছবি তৈরির আগে লোগো Base64 ইনজেক্ট নিশ্চিত করা
  const rcptHeaderLogo = document.getElementById('rcptHeaderLogo');
  const rcptWatermarkLogo = document.getElementById('rcptWatermarkLogo');
  if (typeof LOGO_BASE64 !== 'undefined' && LOGO_BASE64) {
    if (rcptHeaderLogo) rcptHeaderLogo.src = LOGO_BASE64;
    if (rcptWatermarkLogo) rcptWatermarkLogo.src = LOGO_BASE64;
  }

  // html2canvas স্ক্রিপ্ট যদি লোড না হয়ে থাকে তবে ডাইনামিকালি লোড করার চেষ্টা
  if (typeof html2canvas === 'undefined') {
    try {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    } catch (e) {
      console.warn('html2canvas dynamic load failed:', e);
    }
  }

  // ১. আধুনিক htmlToImage ইঞ্জিন (ব্রাউজারের আসল ভেক্টর/এসভিজি ইঞ্জিন ব্যবহার করে, বাংলা অক্ষর ১০০% অক্ষত থাকে)
  if (typeof htmlToImage !== 'undefined') {
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const imgData = await htmlToImage.toPng(el, {
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
        cacheBust: true,
        style: {
          transform: 'none',
          letterSpacing: 'normal'
        }
      });

      triggerDownload(imgData);
      return;
    } catch (err) {
      console.warn('htmlToImage failed, trying html2canvas fallback:', err);
    }
  }

  // ২. ফলব্যাক: html2canvas
  if (typeof html2canvas !== 'undefined') {
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const canvas = await html2canvas(el, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false
      });

      const imgData = canvas.toDataURL('image/png', 1.0);
      triggerDownload(imgData);
      return;
    } catch (err) {
      console.warn('html2canvas canvas failed:', err);
    }
  }

  function triggerDownload(imgData) {
    const cleanDonorName = (currentReceiptDonor || 'donor')
      .replace(/[\/\\?%*:|"<>]/g, '')
      .replace(/\s+/g, '_');
    const fileName = `bmf_${cleanDonorName}.png`;

    const link = document.createElement('a');
    link.download = fileName;
    link.href = imgData;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast(`রশিদ ছবি (${fileName}) সফলভাবে ডাউনলোড হয়েছে!`);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-emerald-300"></i><span>ডাউনলোড সম্পন্ন!</span>`;
      lucide.createIcons();
      setTimeout(() => {
        btn.innerHTML = origBtnText;
        lucide.createIcons();
      }, 2500);
    }
  }

  // ফেইল-সেফ ফলব্যাক: সরাসরি প্রিন্ট / PDF উইন্ডো অফার করা
  showToast('সরাসরি ছবি তৈরিতে সীমাবদ্ধতা থাকলে "প্রিন্ট / PDF" বাটন দিয়ে সহজে সেভ করতে পারবেন।', true);
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = origBtnText;
    lucide.createIcons();
  }
}

// সরাসরি রশিদ প্রিন্ট বা PDF হিসেবে সেভ করার ফাংশন (একটি সিঙ্গেল ও নিখুঁত ১-পেজ প্রিভিউ)
function printReceiptDirectly() {
  const el = document.getElementById('receiptPrintArea');
  if (!el) return;

  // একটি ক্লিন পপআপ প্রিন্ট উইন্ডো তৈরি
  const printWindow = window.open('', '_blank', 'width=850,height=950');
  if (!printWindow) {
    showToast('পপআপ উইন্ডো ব্লক করা হয়েছে। অনুগ্রহ করে ব্রাউজারের পপআপ পারমিশন দিন।', true);
    return;
  }

  // রিসিটের ভেতরের ক্লোন HTML
  const receiptHTML = el.outerHTML;

  printWindow.document.open();
  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>রশিদ_${currentReceiptId || '001'} - বাঁশগাড়ি মানবতার ফেরিওয়ালা</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <link rel="stylesheet" href="styles.css">
      <script src="https://unpkg.com/lucide@latest"></script>
      <style>
        @page {
          size: A4 portrait;
          margin: 10mm 15mm;
        }
        html, body {
          background: #ffffff !important;
          color: #000000 !important;
          margin: 0 !important;
          padding: 0 !important;
          height: auto !important;
          overflow: visible !important;
        }
        .print-container {
          max-width: 190mm;
          margin: 0 auto;
          padding-top: 5mm;
        }
        .bmd-receipt-card {
          box-shadow: none !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          page-break-after: avoid !important;
          break-after: avoid !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        @media print {
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .bmd-receipt-card {
            border: 2px solid #059669 !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="print-container">
        ${receiptHTML}
      </div>
      <script>
        window.onload = function() {
          if (typeof lucide !== 'undefined') {
            lucide.createIcons();
          }
          setTimeout(function() {
            window.focus();
            window.print();
            window.close();
          }, 400);
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

// সরাসরি সোশ্যাল মিডিয়া বা যেকোনো অ্যাপে শেয়ার (IMO, WhatsApp, Messenger, Bluetooth ইত্যাদি)
async function shareAnywhere(btn) {
  if (!currentReceiptId) return;
  const shareUrl = `${window.location.origin}${window.location.pathname}?receipt=${currentReceiptId}`;
  const shareTitle = `বাঁশগাড়ি মানবতার ফেরিওয়ালা - অনলাইন অনুদান রশিদ (#BMF-${String(currentReceiptId).padStart(4, '0')})`;
  const shareText = `বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের অনলাইন অনুদান রশিদ দেখতে নিচের লিংকে ক্লিক করুন:\n${shareUrl}`;

  // ১. ডিভাইস যদি Web Share API সাপোর্ট করে (সব অ্যান্ড্রয়েড ও আইফোনে)
  if (navigator.share) {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl
      });
      showToast('সফলভাবে শেয়ার করা হয়েছে!');
      return;
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.warn('Share error:', err);
      }
    }
  }

  // ২. ফলব্যাক: যদি ব্রাউজারে সাপোর্ট না করে তবে সরাসরি লিংক কপি করবে
  shareCurrentReceipt(btn);
}

// রশিদের সরাসরি শেয়ার লিংক কপি করা
function shareCurrentReceipt(btn) {
  if (!currentReceiptId) return;
  const shareUrl = `${window.location.origin}${window.location.pathname}?receipt=${currentReceiptId}`;
  
  if (navigator.clipboard) {
    navigator.clipboard.writeText(shareUrl).then(() => {
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-emerald-400"></i><span>কপি হয়েছে!</span>`;
        lucide.createIcons();
        setTimeout(() => {
          btn.innerHTML = orig;
          lucide.createIcons();
        }, 2000);
      }
      showToast('রশিদের সরাসরি লিংক কপি হয়েছে! এটি শেয়ার করতে পারেন।');
    }).catch(() => {
      prompt('রশিদ শেয়ার লিংক:', shareUrl);
    });
  } else {
    prompt('রশিদ শেয়ার লিংক:', shareUrl);
  }
}

// হোয়াটসঅ্যাপে সরাসরি রিসিট লিংক পাঠানো
function shareToWhatsApp() {
  if (!currentReceiptId) return;
  const shareUrl = `${window.location.origin}${window.location.pathname}?receipt=${currentReceiptId}`;
  const text = `বাঁশগাড়ি মানবতার ফেরিওয়ালা - অনলাইন অনুদান রশিদ (#BMF-${String(currentReceiptId).padStart(4, '0')}):\nআপনার অনুদানের ডিজিটাল রশিদটি দেখতে নিচের লিংকে ক্লিক করুন:\n${shareUrl}`;
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
}

// ডিরেক্ট ইউআরএল রিসিট চেক
function checkUrlReceipt() {
  const urlParams = new URLSearchParams(window.location.search);
  const receiptParam = urlParams.get('receipt');
  if (receiptParam) {
    const rId = parseInt(receiptParam, 10);
    if (rId) {
      const modal = document.getElementById('receiptModal');
      const isAlreadyOpen = modal && !modal.classList.contains('hidden') && String(currentReceiptId) === String(rId);
      if (!isAlreadyOpen) {
        setTimeout(() => {
          viewReceipt(rId);
        }, 300);
      }
    }
  }
}

// সিক্রেট এডমিন ট্রিগার: /admin, #admin, ?admin বা কীবোর্ডে টাইপ
function checkSecretAdminTrigger() {
  const fullHref = window.location.href.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const urlParams = new URLSearchParams(window.location.search);
  
  const hasAdminInUrl = fullHref.includes('#admin') || 
                        hash === '#admin' ||
                        fullHref.includes('/admin') || 
                        path.endsWith('/admin') || 
                        path.includes('/admin/') || 
                        urlParams.has('admin');

  if (hasAdminInUrl) {
    if (!isAdmin) {
      openModal('loginModal');
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        pinInp.value = '';
        setTimeout(() => pinInp.focus(), 150);
      }
    }
  }

  // হ্যাশ চেঞ্জ ইভেন্ট (যদি কেউ পেইজে থাকা অবস্থাতেই এড্রেসবারে #admin লেখে)
  window.addEventListener('hashchange', () => {
    if (window.location.hash.toLowerCase() === '#admin' && !isAdmin) {
      openModal('loginModal');
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        pinInp.value = '';
        setTimeout(() => pinInp.focus(), 150);
      }
    }
  });

  // কীবোর্ড সিক্রেট কোড: পেইজে যেকোনো জায়গায় 'admin' টাইপ করলেই অটো লগইন পপআপ চলে আসবে!
  let keySequence = '';
  window.addEventListener('keydown', (e) => {
    // ইনপুট ফিল্ডে টাইপ করার সময় ইগনোর করবে
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    keySequence += e.key.toLowerCase();
    if (keySequence.length > 10) {
      keySequence = keySequence.slice(-10);
    }
    if (keySequence.endsWith('admin')) {
      keySequence = '';
      openModal('loginModal');
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        pinInp.value = '';
        setTimeout(() => pinInp.focus(), 150);
      }
      showToast('🔒 এডমিন নিরাপত্তা পিন দিন');
    }
  });
}

// সিক্রেট লোগো ট্রিগার: লোগোতে ডাবল ক্লিক বা দ্রুত ৩ বার ক্লিক/ট্যাপ করলে এডমিন পপআপ উন্মুক্ত হবে
let logoClickCount = 0;
let logoClickTimer = null;

function setupSecretLogoTrigger() {
  const logoEl = document.getElementById('siteSecretLogo');
  if (!logoEl) return;

  // ডাবল ক্লিক করলেই সরাসরি ওপেন
  logoEl.addEventListener('dblclick', () => {
    openModal('loginModal');
    showToast('🔒 এডমিন নিরাপত্তা পিন দিন');
  });

  logoEl.addEventListener('click', () => {
    logoClickCount++;
    clearTimeout(logoClickTimer);

    if (logoClickCount >= 2) {
      logoClickCount = 0;
      openModal('loginModal');
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        pinInp.value = '';
        setTimeout(() => pinInp.focus(), 150);
      }
      showToast('🔒 এডমিন নিরাপত্তা পিন দিন');
    } else {
      logoClickTimer = setTimeout(() => {
        logoClickCount = 0;
      }, 600);
    }
  });
}

// User Feature 1: কপি টু ক্লিপবোর্ড হেল্পার
function copyToClipboard(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const original = btn.innerHTML;
    btn.innerHTML = `<i data-lucide="check" class="w-3 h-3 text-emerald-400"></i><span class="text-emerald-400">কপি হয়েছে!</span>`;
    lucide.createIcons();
    setTimeout(() => {
      btn.innerHTML = original;
      lucide.createIcons();
    }, 2000);
  });
}

// Admin Feature 1: এক্সেল / CSV ডাউনলোড
function exportToExcelCSV() {
  let csvContent = "\uFEFF"; // UTF-8 BOM for Bengali in Excel
  csvContent += "বাঁশগাড়ি মানবতার ফেরিওয়ালা - পূর্ণাঙ্গ হিসাব রিপোর্ট\n";
  csvContent += `রিপোর্ট তৈরির তারিখ: ${new Date().toLocaleDateString('bn-BD')}\n\n`;

  // সামারি
  const realDeposits = currentData.deposits.filter(d => !(d.isTransfer || (d.amount < 0) || String(d.donor || '').includes('হস্তান্তর') || String(d.donor || '').toLowerCase().includes('transfer')));
  const totalDep = (currentData.summary && typeof currentData.summary.totalDeposit === 'number') 
    ? currentData.summary.totalDeposit 
    : realDeposits.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const totalExp = currentData.expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  csvContent += `মোট জমা: ৳ ${totalDep}, মোট খরচ: ৳ ${totalExp}, বর্তমান ব্যালেন্স: ৳ ${totalDep - totalExp}\n\n`;

  // জমার তালিকা
  csvContent += "=== জমার তালিকা (Donations) ===\n";
  csvContent += "নং,দাতার নাম,সংগ্রহক,টাকার পরিমাণ (৳),তারিখ\n";
  currentData.deposits.forEach((d, i) => {
    csvContent += `${i + 1},"${d.donor || 'অজ্ঞাত'}","${d.receiver || '—'}",${d.amount},"${d.date || '—'}"\n`;
  });

  // খরচের তালিকা
  csvContent += "\n=== খরচের বিবরণী (Expenses) ===\n";
  csvContent += "SL,তারিখ,খরচকারী,বিবরণ,দর (Per kg),পরিমাণ (KG/Box),মোট টাকা (৳)\n";
  currentData.expenses.forEach((e, i) => {
    csvContent += `${i + 1},"${e.date || '—'}","${e.spender || '—'}","${e.description || '—'}",${e.perKg || 0},${e.kgBox || 0},${e.amount}\n`;
  });

  // দায়িত্বশীলদের ব্যালেন্স
  csvContent += "\n=== দায়িত্বশীলদের হাতে তহবিল ===\n";
  csvContent += "নাম,মোট গ্রহণ (৳),মোট খরচ (৳),হাতে অবশিষ্ট ব্যালেন্স (৳)\n";
  currentData.receivers.forEach(r => {
    csvContent += `"${r.name}",${r.received || 0},${r.expense || 0},${r.balance || 0}\n`;
  });

  // অভ্যন্তরীণ তহবিল স্থানান্তর লগ
  if (currentData.transfers && currentData.transfers.length > 0) {
    csvContent += "\n=== অভ্যন্তরীণ তহবিল স্থানান্তর ইতিহাস (Transfers) ===\n";
    csvContent += "নং,তারিখ,প্রেরক (From),প্রাপক (To),টাকার পরিমাণ (৳),বিবরণ / নোট\n";
    currentData.transfers.forEach((t, i) => {
      csvContent += `${i + 1},"${t.date || '—'}","${t.from || '—'}","${t.to || '—'}",${t.amount || 0},"${t.note || '—'}"\n`;
    });
  }

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `Bashgari_Manobotar_Dewal_Report_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('এক্সেল (CSV) রিপোর্ট ডাউনলোড সম্পন্ন হয়েছে!');
}

// Admin Feature 3: এডিট জমা মডাল ওপেন
function openEditDeposit(id) {
  const item = currentData.deposits.find(d => String(d.id) === String(id));
  if (!item) return;

  document.getElementById('editDepositId').value = item.id;
  document.getElementById('editDonorName').value = item.donor || '';
  document.getElementById('editDepositReceiver').value = item.receiver || 'Rejaul';
  document.getElementById('editDepositMethod').value = formatMethodForSheet(item.method);
  document.getElementById('editDepositAmount').value = item.amount || 0;

  openModal('editDepositModal');
}

// Admin Feature 3: এডিট খরচ মডাল ওপেন
function openEditExpense(id) {
  const item = currentData.expenses.find(e => String(e.id) === String(id));
  if (!item) return;

  document.getElementById('editExpenseId').value = item.id;
  document.getElementById('editExpenseDate').value = item.date || new Date().toISOString().split('T')[0];
  document.getElementById('editExpenseSpender').value = item.spender || 'Rejaul';
  document.getElementById('editExpenseDesc').value = item.description || '';
  document.getElementById('editExpensePerKg').value = item.perKg || '';
  document.getElementById('editExpenseKgBox').value = item.kgBox || '';
  document.getElementById('editExpenseAmount').value = item.amount || 0;

  openModal('editExpenseModal');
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
  if (!confirm('আপনি কি নিশ্চিত যে এই এন্ট্রিটি মুছে ফেলতে চান?')) return;

  if (type === 'deposit') {
    const item = currentData.deposits.find(d => d.id === id);
    if (item) updateReceiver(item.receiver, -item.amount, 0);
    currentData.deposits = currentData.deposits.filter(d => d.id !== id);
  } else {
    const item = currentData.expenses.find(e => e.id === id);
    if (item) updateReceiver(item.spender, 0, -item.amount);
    currentData.expenses = currentData.expenses.filter(e => e.id !== id);
  }

  render();
  saveLocal();
  showToast('সফলভাবে মুছে ফেলা হয়েছে');
}

// লাইভ সিঙ্ক স্পিনার ইন্ডিকেটর
function updateSyncIndicator(active) {
  const icon = document.getElementById('refreshIcon');
  if (icon) {
    if (active) {
      icon.classList.add('animate-spin');
    } else {
      setTimeout(() => icon.classList.remove('animate-spin'), 600);
    }
  }
}

// ডাটা পরিবর্তন হয়েছে কি না গভীর তুলনা (Dirty Checking)
function checkDataChanged(oldData, newData) {
  if (!oldData || !newData) return true;
  if (!oldData.deposits || !newData.deposits) return true;
  if (oldData.deposits.length !== newData.deposits.length) return true;
  if ((oldData.expenses?.length || 0) !== (newData.expenses?.length || 0)) return true;
  if (oldData.summary?.totalDeposit !== newData.summary?.totalDeposit) return true;
  if (oldData.summary?.totalExpense !== newData.summary?.totalExpense) return true;
  if (oldData.summary?.currentBalance !== newData.summary?.currentBalance) return true;
  if (oldData.notice?.text !== newData.notice?.text) return true;
  if (oldData.notice?.visible !== newData.notice?.visible) return true;

  // সর্বশেষ জমার তথ্য পরিবর্তন চেক
  if (oldData.deposits.length > 0 && newData.deposits.length > 0) {
    const oD = oldData.deposits[0];
    const nD = newData.deposits[0];
    if (oD.id !== nD.id || oD.amount !== nD.amount || oD.donor !== nD.donor || oD.receiver !== nD.receiver || oD.method !== nD.method) {
      return true;
    }
  }

  // সর্বশেষ খরচের তথ্য পরিবর্তন চেক
  if ((oldData.expenses?.length || 0) > 0 && (newData.expenses?.length || 0) > 0) {
    const oE = oldData.expenses[0];
    const nE = newData.expenses[0];
    if (oE.id !== nE.id || oE.amount !== nE.amount || oE.description !== nE.description || oE.spender !== nE.spender) {
      return true;
    }
  }

  // রিসিভারদের ব্যালেন্স পরিবর্তন চেক
  if (JSON.stringify(oldData.receivers || []) !== JSON.stringify(newData.receivers || [])) {
    return true;
  }

  return false;
}

// অটো ব্যাকগ্রাউন্ড সিঙ্ক ইঞ্জিন (Auto Background Sync without Page Refresh)
let autoSyncTimer = null;
let isSyncing = false;
let syncPauseUntil = 0;
const AUTO_SYNC_INTERVAL = 12000; // প্রতি ১২ সেকেন্ড পর পর ব্যাকগ্রাউন্ড লাইভ চেক

async function triggerAutoSync(isSilent = true) {
  if (isSyncing || (isSilent && Date.now() < syncPauseUntil)) return;
  const apiUrl = getActiveApiUrl();
  if (!apiUrl) return;

  isSyncing = true;
  updateSyncIndicator(true);

  const tabName = getActiveTab();
  const fullFetchUrl = tabName 
    ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}tab=${encodeURIComponent(tabName)}&_t=${Date.now()}` 
    : `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}_t=${Date.now()}`;

  try {
    await fetchData(fullFetchUrl, isSilent);
  } finally {
    isSyncing = false;
    updateSyncIndicator(false);
  }
}

function initAutoSync() {
  if (autoSyncTimer) clearInterval(autoSyncTimer);

  // ১. ১২ সেকেন্ড পর পর স্বয়ংক্রিয় ব্যাকগ্রাউন্ড পোলিং (ট্যাব খোলা থাকাবস্থায়)
  autoSyncTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      triggerAutoSync(true);
    }
  }, AUTO_SYNC_INTERVAL);

  // ২. ট্যাব সক্রিয় হওয়ার সাথে সাথে লাইভ সিঙ্ক (যেমন অন্য উইন্ডো বা শিট থেকে সাইটে ফিরলে)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      triggerAutoSync(true);
    }
  });

  // ৩. উইন্ডো ফোকাস হলে সাথে সাথে লাইভ সিঙ্ক
  window.addEventListener('focus', () => {
    triggerAutoSync(true);
  });

  // ৪. অফলাইন থেকে অনলাইন হলে লাইভ সিঙ্ক
  window.addEventListener('online', () => {
    triggerAutoSync(false);
    showToast('🌐 ইন্টারনেট সংযোগ সফল! ডাটা সিঙ্ক হচ্ছে...');
  });
}

// শিট থেকে ডাটা ফেচ (রিয়েল-টাইম অটো রিফ্রেশ হ্যান্ডলিং সহ)
async function fetchData(url, isSilent = false) {
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.status === "success") {
      // যদি লোকালস্টোরেজে এডমিনের সেভ করা কাস্টম নোটিশ থাকে
      // এবং শিট থেকে যদি ডিফল্ট ফলব্যাক টেক্সট আসে, তবে কাস্টম নোটিশ অক্ষুণ্ন রাখা হবে
      try {
        const savedNotice = localStorage.getItem('bm_custom_notice');
        if (savedNotice) {
          const parsed = JSON.parse(savedNotice);
          const defaultText = '🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।';
          // যদি সার্ভার থেকে নতুন আলাদা নোটিশ আসে যা ডিফল্ট নয়, তবে সেটিই সার্ভারের সর্বশেষ নোটিশ
          if (data.notice && data.notice.text && data.notice.text !== defaultText) {
            localStorage.setItem('bm_custom_notice', JSON.stringify({
              text: data.notice.text,
              visible: data.notice.visible !== false,
              timestamp: Date.now()
            }));
          } else if (parsed && parsed.text && parsed.text !== defaultText) {
            // অন্যথায় লোকালের কাস্টম নোটিশটি ডাটাতে বজায় রাখা হবে
            if (!data.notice) data.notice = {};
            data.notice.text = parsed.text;
            data.notice.visible = parsed.visible !== false;
          }
        } else if (data.notice && data.notice.text) {
          localStorage.setItem('bm_custom_notice', JSON.stringify({
            text: data.notice.text,
            visible: data.notice.visible !== false,
            timestamp: Date.now()
          }));
        }
      } catch (eNoticeSync) {}

      // নতুন ডাটা আগের ডাটা থেকে পরিবর্তিত হয়েছে কি না চেক
      const hasChanged = checkDataChanged(currentData, data);

      currentData = data;
      // সম্পূর্ণ ডাটা লোকালস্টোরেজে ক্যাশ করা (যাতে পেজ ওপেন করতেই ০.০৫ সেকেন্ডে লোড হয়)
      try {
        localStorage.setItem('bm_cached_data', JSON.stringify(data));
        if (data.adminPin) {
          localStorage.setItem(STORAGE_KEY_PIN, String(data.adminPin).trim());
        }
      } catch (eCache) {}

      // ডাটা পরিবর্তন হলে বা ম্যানুয়াল রিফ্রেশে রেন্ডার হবে
      if (Array.isArray(data.initiatives)) {
        syncLiveInitiativesFromServer(data.initiatives);
      }
      if (hasChanged || !isSilent) {
        initNotice();
        render();
      }

      if (!isSilent) {
        showToast('গুগল শিট থেকে ডাটা সিঙ্ক হয়েছে');
      } else if (hasChanged) {
        showToast('✨ গুগল শিটের নতুন তথ্য স্বয়ংক্রিয়ভাবে আপডেট হয়েছে!');
      }
      return true;
    }
  } catch (err) {
    if (!isSilent) console.warn('Sync error:', err);
  }
  return false;
}

// শিটে পোস্ট (গুগল শিট ডাটাবেজে ডাটা পাঠানো)
async function postToSheet(payload) {
  const url = getActiveApiUrl();
  if (!url) return null;

  if (!payload.tab) {
    const activeTab = getActiveTab() || (currentData && currentData.tabName);
    if (activeTab) payload.tab = activeTab;
  }

  // শিটে ডাটা সেভ হওয়ার সময় ব্যাকগ্রাউন্ড সিঙ্ক সাময়িক বিরতি রাখা (যাতে নতুন এন্ট্রি গায়েব না হয়ে যায়)
  syncPauseUntil = Date.now() + 12000;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const result = await res.json().catch(() => null);
    if (result && result.status === 'error') {
      console.warn('Google Sheet response error:', result.message);
      showToast('⚠️ গুগল শিট সিঙ্ক সমস্যা: ' + (result.message || 'ত্রুটি'));
    }
    return result;
  } catch (e) {
    console.warn('Post error:', e);
    return null;
  } finally {
    syncPauseUntil = Date.now() + 1500;
  }
}

// ব্রাউজারে ইনস্ট্যান্ট ক্যাশ সংরক্ষণ (সুপার ফাস্ট লোডিংয়ের জন্য)
function saveLocal() {
  try {
    localStorage.setItem('bm_cached_data', JSON.stringify(currentData));
    if (currentData.adminPin) {
      localStorage.setItem(STORAGE_KEY_PIN, String(currentData.adminPin).trim());
    }
  } catch (e) {}
}

// গিটহাব রিপোজিটরির জন্য data.json ডাউনলোড
function downloadDataJson() {
  const jsonStr = JSON.stringify(currentData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", "data.json");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('data.json ডাউনলোড সম্পন্ন হয়েছে! এটি গিটহাবে পুশ করে দিতে পারেন।');
}

// মডাল হেল্পার (মোবাইল ব্যাক বাটন সাপোর্টসহ — রিয়েল হ্যাশ হিস্ট্রি ব্যবহার করে)
let openModalStack = [];
let skipNextPopstate = false;

function openModal(id) {
  if (id === 'loginModal') {
    prepareLoginModal();
  }
  const m = document.getElementById(id);
  if (m) {
    m.style.display = 'flex';
    m.classList.remove('hidden');
    m.classList.add('flex');
    if (!openModalStack.includes(id)) {
      openModalStack.push(id);
      try {
        history.pushState({ modal: id }, '', '#' + id);
      } catch (e) {}
    }
    if (id === 'loginModal') {
      const pinInp = document.getElementById('adminPinInput');
      if (pinInp) {
        setTimeout(() => pinInp.focus(), 150);
      }
    }
  }
}

function closeModal(id, fromPopstate = false) {
  const m = document.getElementById(id);
  if (m) {
    m.style.display = 'none';
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
  openModalStack = openModalStack.filter(item => item !== id);
  if (!fromPopstate && window.location.hash === '#' + id) {
    try {
      skipNextPopstate = true;
      history.back();
    } catch (e) {
      skipNextPopstate = false;
    }
  }
  if (id === 'loginModal' && !isAdmin && window.location.hash.toLowerCase() === '#admin') {
    try {
      history.replaceState(null, null, window.location.pathname + window.location.search);
    } catch(e) {}
  }
}

// টোস্ট
function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerText = msg;
  t.className = `fixed bottom-4 right-4 z-[100] px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl transition-all ${
    isError 
      ? 'bg-rose-900 border-rose-400/60 text-white' 
      : 'bg-emerald-900 border-emerald-400/60 text-white'
  }`;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3000);
}

// Global window exports for inline HTML handlers
window.toggleAdminAuth = toggleAdminAuth;
window.doLogin = doLogin;
window.appDoLogin = doLogin;
window.isValidAdminPin = isValidAdminPin;
window.openModal = openModal;
window.closeModal = closeModal;
window.viewReceipt = viewReceipt;
window.openEditDeposit = openEditDeposit;
window.openEditExpense = openEditExpense;
window.selectPaymentMethod = selectPaymentMethod;
window.downloadReceiptImage = downloadReceiptImage;
window.printReceiptDirectly = printReceiptDirectly;
window.shareAnywhere = shareAnywhere;
window.shareCurrentReceipt = shareCurrentReceipt;
window.shareToWhatsApp = shareToWhatsApp;
window.downloadDataJson = downloadDataJson;
window.copyToClipboard = copyToClipboard;

// ডোনেশন মডালে ব্যাংক একাউন্ট বিবরণী পপআপ (Zoomed Details Modal)
function openBankModal() {
  openModal('bankModal');
  if (window.lucide) lucide.createIcons();
}

function closeBankModal() {
  closeModal('bankModal');
}

function toggleBankDetails() {
  openBankModal();
}

// ওয়েবসাইট শেয়ার করা (মোবাইলে WhatsApp, Messenger, IMO, Facebook ইত্যাদি সব অ্যাপে সরাসরি শেয়ার)
function getCleanSiteShareUrl() {
  return window.location.protocol.startsWith('http')
    ? `${window.location.origin}${window.location.pathname}`
    : window.location.href.split('?')[0].split('#')[0];
}

async function shareWebsite(btn) {
  const shareUrl = getCleanSiteShareUrl();
  const shareTitle = 'বাঁশগাড়ি মানবতার ফেরিওয়ালা - আয় ও ব্যয়ের স্বচ্ছ হিসাব';
  const shareText = 'বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের স্বচ্ছ আয়-ব্যয়ের লাইভ হিসাব দেখতে ও মানবিক কাজে শরিক হতে ভিজিট করুন:';

  if (navigator.share) {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl
      });
      showToast('সফলভাবে শেয়ার করা হয়েছে!');
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  // ডেস্কটপ বা যেসব ব্রাউজারে নেটিভ শেয়ার নেই সেগুলোতে শেয়ার মডাল দেখানো
  openModal('shareSiteModal');
  if (window.lucide) lucide.createIcons();
}

function shareSitePlatform(platform) {
  const shareUrl = getCleanSiteShareUrl();
  const text = 'বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের স্বচ্ছ আয়-ব্যয়ের লাইভ হিসাব দেখতে ও মানবিক কাজে শরিক হতে ভিজিট করুন:';
  let targetUrl = '';

  if (platform === 'whatsapp') {
    targetUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text + '\n' + shareUrl)}`;
  } else if (platform === 'facebook') {
    targetUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  } else if (platform === 'telegram') {
    targetUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
  }

  if (targetUrl) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    closeModal('shareSiteModal');
  }
}

function copySiteShareLink(btn) {
  const shareUrl = getCleanSiteShareUrl();
  if (navigator.clipboard) {
    navigator.clipboard.writeText(shareUrl).then(() => {
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-emerald-400"></i><span class="text-emerald-300">লিংক কপি হয়েছে!</span>`;
        if (window.lucide) lucide.createIcons();
        setTimeout(() => {
          btn.innerHTML = orig;
          if (window.lucide) lucide.createIcons();
        }, 2000);
      }
      showToast('সাইটের লিংক কপি হয়েছে! এখন যেকোনো জায়গায় পেস্ট করে শেয়ার করতে পারেন।');
    }).catch(() => {
      prompt('সাইট শেয়ার লিংক:', shareUrl);
    });
  } else {
    prompt('সাইট শেয়ার লিংক:', shareUrl);
  }
}

window.openBankModal = openBankModal;
window.closeBankModal = closeBankModal;
window.toggleBankDetails = toggleBankDetails;
function openDistributionPage(updateHash = true) {
  const dash = document.getElementById('dashboardView');
  const distPage = document.getElementById('distributionPageView');
  const sumPage = document.getElementById('summaryPageView');
  const initPage = document.getElementById('initiativesPageView');
  if (dash) dash.classList.add('hidden');
  if (sumPage) sumPage.classList.add('hidden');
  if (initPage) initPage.classList.add('hidden');
  if (distPage) distPage.classList.remove('hidden');
  renderDistributions();
  updateAdminUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (updateHash && window.location.hash !== '#distributions') {
    history.pushState({ page: 'distributions' }, '', '#distributions');
  }
}

function goHomePage(updateHash = true) {
  const dash = document.getElementById('dashboardView');
  const distPage = document.getElementById('distributionPageView');
  const sumPage = document.getElementById('summaryPageView');
  const initPage = document.getElementById('initiativesPageView');
  if (distPage) distPage.classList.add('hidden');
  if (sumPage) sumPage.classList.add('hidden');
  if (initPage) initPage.classList.add('hidden');
  if (dash) dash.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (updateHash && (window.location.hash === '#distributions' || window.location.hash === '#summary' || window.location.hash === '#initiatives')) {
    history.pushState({ page: 'dashboard' }, '', window.location.pathname + window.location.search);
  }
}

function closeDistributionPage(updateHash = true) {
  goHomePage(updateHash);
}

window.addEventListener('popstate', () => {
  if (skipNextPopstate) {
    skipNextPopstate = false;
    return;
  }
  if (openModalStack.length > 0) {
    const topModalId = openModalStack[openModalStack.length - 1];
    closeModal(topModalId, true);
    return;
  }
  if (window.location.hash === '#distributions') {
    openDistributionPage(false);
  } else if (window.location.hash === '#summary') {
    openSummaryPage(false);
  } else if (window.location.hash === '#initiatives') {
    openInitiativesPage(false);
  } else {
    goHomePage(false);
  }
});

if (window.location.hash === '#distributions') {
  setTimeout(() => openDistributionPage(false), 50);
} else if (window.location.hash === '#summary') {
  setTimeout(() => openSummaryPage(false), 50);
} else if (window.location.hash === '#initiatives') {
  setTimeout(() => openInitiativesPage(false), 50);
}

// মাঠ পর্যায়ে বন্টনের জন্য প্রফেশনাল A4 প্রিন্ট শিট তৈরি
function printDistributionList() {
  if (!isAdmin) {
    showToast('প্রিন্ট শিট শুধুমাত্র এডমিনদের জন্য!', true);
    return;
  }

  const list = Array.isArray(currentData.distributions) ? currentData.distributions : [];
  if (list.length === 0) {
    showToast('প্রিন্ট করার জন্য বন্টন তালিকায় কোনো তথ্য নেই!', true);
    return;
  }

  const q = (document.getElementById('distSearchInput')?.value || '').trim().toLowerCase();
  const filtered = list.filter(d => {
    if (!q) return true;
    return (d.address || '').toLowerCase().includes(q) ||
           (d.item || '').toLowerCase().includes(q) ||
           (d.name || '').toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    showToast('সার্চ অনুযায়ী কোনো তথ্য পাওয়া যায়নি!', true);
    return;
  }

  // সহায়তার ধরন অনুযায়ী সারসংক্ষেপ গণনা
  const typeCounts = {};
  filtered.forEach(d => {
    const k = String(d.item || 'প্যাকেজ').trim();
    typeCounts[k] = (typeCounts[k] || 0) + 1;
  });
  const summaryBadges = Object.keys(typeCounts).map(k =>
    `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#f0fdfa;border:1px solid #99f6e4;color:#0f766e;font-size:11px;font-weight:700;">${k}: ${typeCounts[k]} টি</span>`
  ).join(' ');

  const logoSrc = (typeof LOGO_BASE64 !== 'undefined' && LOGO_BASE64) ? LOGO_BASE64 : 'logo.png';
  const initiativeName = currentData.tabName || 'চলমান উদ্যোগ';
  const printDate = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });

  const rowsHtml = filtered.map((row, idx) => `
    <tr>
      <td style="text-align:center;font-weight:700;color:#334155;">${idx + 1}</td>
      <td style="font-weight:700;color:#0f172a;">${row.name || '—'}</td>
      <td style="color:#334155;">${row.address || '—'}</td>
      <td style="text-align:center;font-weight:600;color:#0f766e;">${row.item || 'প্যাকেজ'}</td>
      <td style="text-align:center;">
        <span style="display:inline-block;width:15px;height:15px;border:1.5px solid #475569;border-radius:3px;vertical-align:middle;"></span>
      </td>
    </tr>
  `).join('');

  const printWin = window.open('', '_blank', 'width=900,height=1050');
  if (!printWin) {
    showToast('ব্রাউজার পপ-আপ ব্লক করেছে! দয়া করে পপ-আপ অনুমতি দিন।', true);
    return;
  }

  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>বন্টন তালিকা প্রিন্ট শিট — ${initiativeName}</title>
      <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Hind Siliguri', sans-serif;
          color: #0f172a;
          background: #ffffff;
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .no-print-bar {
          background: #0f172a;
          color: #fff;
          padding: 10px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 13px;
        }
        .no-print-bar button {
          background: #0d9488;
          color: #fff;
          border: none;
          padding: 6px 16px;
          border-radius: 8px;
          font-weight: 700;
          cursor: pointer;
          font-family: inherit;
        }
        .sheet-wrap {
          max-width: 190mm;
          margin: 0 auto;
          padding: 10px 0;
        }
        .doc-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #0f766e;
          padding-bottom: 10px;
          margin-bottom: 12px;
        }
        .org-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .org-logo {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          object-fit: contain;
          border: 1.5px solid #cbd5e1;
          padding: 2px;
        }
        .org-title {
          font-size: 20px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          line-height: 1.2;
        }
        .org-sub {
          font-size: 12px;
          color: #0f766e;
          font-weight: 600;
          margin: 2px 0 0 0;
        }
        .meta-right {
          text-align: right;
          font-size: 11px;
          color: #334155;
          line-height: 1.5;
        }
        .summary-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 8px 12px;
          margin-bottom: 12px;
          font-size: 12px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; break-inside: avoid; }
        th {
          background: #0f766e;
          color: #ffffff;
          font-weight: 700;
          padding: 7px 8px;
          border: 1px solid #0f766e;
          text-align: left;
          font-size: 11.5px;
        }
        td {
          padding: 7px 8px;
          border: 1px solid #cbd5e1;
          vertical-align: middle;
        }
        tbody tr:nth-child(even) {
          background: #f8fafc;
        }
        .sign-footer {
          margin-top: 32px;
          display: flex;
          justify-content: space-between;
          gap: 20px;
          page-break-inside: avoid;
        }
        .sign-box {
          width: 30%;
          text-align: center;
          border-top: 1px dashed #64748b;
          padding-top: 6px;
          font-size: 11px;
          color: #334155;
          font-weight: 600;
        }
        .doc-note {
          margin-top: 16px;
          text-align: center;
          font-size: 10px;
          color: #64748b;
        }
        @media print {
          .no-print-bar { display: none !important; }
          .sheet-wrap { padding: 0; }
        }
      </style>
    </head>
    <body>
      <div class="no-print-bar">
        <span>📄 মাঠ পর্যায়ে বন্টনের প্রিন্ট প্রিভিউ (A4)</span>
        <button onclick="window.print()">🖨️ প্রিন্ট / PDF সেভ করুন</button>
      </div>
      <div class="sheet-wrap">
        <div class="doc-header">
          <div class="org-left">
            <img src="${logoSrc}" class="org-logo" alt="Logo" />
            <div>
              <h1 class="org-title">বাঁশগাড়ি মানবতার ফেরিওয়ালা</h1>
              <p class="org-sub">মাঠ পর্যায়ে সহায়তা বন্টন তালিকা</p>
            </div>
          </div>
          <div class="meta-right">
            <div><strong>উদ্যোগ:</strong> ${initiativeName}</div>
            <div><strong>প্রিন্টের তারিখ:</strong> ${printDate}</div>
            <div><strong>মোট পরিবার:</strong> ${filtered.length} টি</div>
          </div>
        </div>

        <div class="summary-bar">
          <div><strong>বন্টন সারসংক্ষেপ:</strong> ${summaryBadges}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">নং</th>
              <th style="width:30%;">প্রাপকের নাম</th>
              <th style="width:34%;">এলাকা / ঠিকানা</th>
              <th style="width:22%;text-align:center;">প্রদত্ত সহায়তা</th>
              <th style="width:65px;text-align:center;">বিতরণ ✓</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="sign-footer">
          <div class="sign-box">বন্টনকারীর নাম ও স্বাক্ষর</div>
          <div class="sign-box">যাচাইকারী / সদস্য</div>
          <div class="sign-box">দায়িত্বশীল / অনুমোদন</div>
        </div>

        <div class="doc-note">
          বাঁশগাড়ি মানবতার ফেরিওয়ালা • ১০০% স্বচ্ছ ও মানবিক সহায়তা কার্যক্রম • স্বয়ংক্রিয়ভাবে তৈরি প্রিন্ট শিট
        </div>
      </div>
      <script>
        window.onload = function() { setTimeout(function(){ window.print(); }, 350); };
      </script>
    </body>
    </html>
  `);
  printWin.document.close();
}

// অটো সারসংক্ষেপ ও শেয়ার ফিচার (Auto Summary Card & Share)
function getSummaryStats() {
  const isTransferItem = (d) => Boolean(d.isTransfer || (d.amount < 0) || String(d.donor || '').includes('হস্তান্তর') || String(d.donor || '').toLowerCase().includes('transfer'));
  const realDeposits = (currentData.deposits || []).filter(d => !isTransferItem(d));
  const totalDep = (currentData.summary && typeof currentData.summary.totalDeposit === 'number')
    ? currentData.summary.totalDeposit
    : realDeposits.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  const totalExp = (currentData.expenses || []).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const balance = totalDep - totalExp;
  const distCount = Array.isArray(currentData.distributions) ? currentData.distributions.length : 0;
  return {
    tabName: currentData.tabName || 'চলমান উদ্যোগ',
    totalDep,
    totalExp,
    balance,
    donorCount: realDeposits.length,
    expenseCount: (currentData.expenses || []).length,
    distCount
  };
}

function getSummaryPageUrl() {
  return getCleanSiteShareUrl() + '#summary';
}

function buildSummaryShareText() {
  const s = getSummaryStats();
  const todayBn = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });
  const summaryUrl = getSummaryPageUrl();
  return [
    `🌙 বাঁশগাড়ি মানবতার ফেরিওয়ালা`,
    `📌 উদ্যোগ: ${s.tabName}`,
    `📅 তারিখ: ${todayBn}`,
    ``,
    `💰 মোট অনুদান উঠেছে: ${formatTaka(s.totalDep)} (${s.donorCount} জন শুভাকাঙ্ক্ষী)`,
    `📉 মোট খরচ হয়েছে: ${formatTaka(s.totalExp)} (${s.expenseCount} টি খরচ)`,
    `✅ বর্তমান ফান্ডে আছে: ${formatTaka(s.balance)}`,
    `📦 সহায়তা প্রাপ্ত পরিবার: ${s.distCount} টি`,
    ``,
    `🔗 লাইভ সারসংক্ষেপ পেজ দেখুন: ${summaryUrl}`
  ].join('\n');
}

function renderSummaryPageContent() {
  const s = getSummaryStats();
  const todayBn = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });

  const logoEl = document.getElementById('sumCardLogo');
  if (logoEl && typeof LOGO_BASE64 !== 'undefined' && LOGO_BASE64) {
    logoEl.src = LOGO_BASE64;
  }

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('sumCardTab', s.tabName);
  setTxt('sumCardDate', todayBn);
  setTxt('sumCardDeposit', formatTaka(s.totalDep));
  setTxt('sumCardExpense', formatTaka(s.totalExp));
  setTxt('sumCardBalance', formatTaka(s.balance));
  setTxt('sumCardDonorsSub', `${s.donorCount} জন শুভাকাঙ্ক্ষী`);
  setTxt('sumCardExpenseSub', `${s.expenseCount} টি খরচ`);
  setTxt('sumCardFamiliesSub', `সহায়তা প্রাপ্ত: ${s.distCount} পরিবার`);
  setTxt('sumCardFamilies', `📦 সহায়তা প্রাপ্ত: ${s.distCount} পরিবার`);

  const recGrid = document.getElementById('sumCardReceiversGrid');
  if (recGrid) {
    const isTransferItem = (d) => Boolean(d.isTransfer || (d.amount < 0) || String(d.donor || '').includes('হস্তান্তর') || String(d.donor || '').toLowerCase().includes('transfer'));
    const recs = (currentData.receivers || []).slice(0, 8);
    recGrid.innerHTML = recs.map(r => {
      const nameKey = (r.name || '').toLowerCase();
      const direct = (currentData.deposits || []).filter(d => !isTransferItem(d) && (d.receiver || '').trim().toLowerCase() === nameKey).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const tOut = (currentData.deposits || []).filter(d => isTransferItem(d) && (d.donor || '').toLowerCase().includes(nameKey)).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const tIn = (currentData.deposits || []).filter(d => isTransferItem(d) && (d.receiver || '').trim().toLowerCase() === nameKey).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const recv = (tOut > 0 || tIn > 0) ? (direct + tIn - tOut) : (Number(r.received) || direct);
      const exp = Number(r.expense) || 0;
      const bal = recv - exp;
      return `
        <div class="rounded-xl p-2.5 bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
          <span class="font-bold text-slate-200 truncate">${r.name}</span>
          <span class="font-mono font-bold ${bal > 0 ? 'text-emerald-400' : 'text-slate-400'} shrink-0">${formatTaka(bal)}</span>
        </div>
      `;
    }).join('');
  }
}

function openSummaryPage(updateHash = true) {
  const dash = document.getElementById('dashboardView');
  const distPage = document.getElementById('distributionPageView');
  const sumPage = document.getElementById('summaryPageView');
  const initPage = document.getElementById('initiativesPageView');
  if (dash) dash.classList.add('hidden');
  if (distPage) distPage.classList.add('hidden');
  if (initPage) initPage.classList.add('hidden');
  if (sumPage) sumPage.classList.remove('hidden');

  renderSummaryPageContent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.lucide) lucide.createIcons();
  if (updateHash && window.location.hash !== '#summary') {
    history.pushState({ page: 'summary' }, '', '#summary');
  }
}

async function downloadSummaryCardImage(btn) {
  const area = document.getElementById('summaryCardCaptureArea');
  if (!area) return;
  const orig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i><span>তৈরি হচ্ছে...</span>`;
    if (window.lucide) lucide.createIcons();
  }
  try {
    let dataUrl = '';
    if (window.htmlToImage && htmlToImage.toPng) {
      dataUrl = await htmlToImage.toPng(area, { pixelRatio: 2.5, backgroundColor: '#020617' });
    } else if (window.html2canvas) {
      const canvas = await html2canvas(area, { scale: 2, backgroundColor: '#020617', useCORS: true });
      dataUrl = canvas.toDataURL('image/png');
    }
    if (dataUrl) {
      const link = document.createElement('a');
      link.download = `Manobota-Summary-${(currentData.tabName || 'Report').replace(/\s+/g, '-')}.png`;
      link.href = dataUrl;
      link.click();
      showToast('✓ সারসংক্ষেপ কার্ড ছবি হিসেবে ডাউনলোড হয়েছে!');
    }
  } catch (err) {
    showToast('ছবি ডাউনলোড করতে সমস্যা হয়েছে!', true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = orig;
      if (window.lucide) lucide.createIcons();
    }
  }
}

async function shareSummaryAnywhere() {
  const text = buildSummaryShareText();
  const summaryUrl = getSummaryPageUrl();
  if (navigator.share) {
    try {
      await navigator.share({
        title: `বাঁশগাড়ি মানবতার ফেরিওয়ালা — ${currentData.tabName || 'সারসংক্ষেপ'}`,
        text: text,
        url: summaryUrl
      });
      showToast('✓ সারসংক্ষেপ সফলভাবে শেয়ার হয়েছে!');
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  copySummaryText();
}

function shareSummaryWhatsApp() {
  const text = buildSummaryShareText();
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

function copySummaryText(btn) {
  const text = buildSummaryShareText();
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      if (btn) {
        const orig = btn.innerHTML;
        btn.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-emerald-400"></i><span class="text-emerald-300">কপি হয়েছে!</span>`;
        if (window.lucide) lucide.createIcons();
        setTimeout(() => {
          btn.innerHTML = orig;
          if (window.lucide) lucide.createIcons();
        }, 2000);
      }
      showToast('✓ সারসংক্ষেপ রিপোর্ট কপি হয়েছে! এখন গ্রুপে পেস্ট করুন।');
    }).catch(() => prompt('সারসংক্ষেপ রিপোর্ট:', text));
  } else {
    prompt('সারসংক্ষেপ রিপোর্ট:', text);
  }
}

window.shareWebsite = shareWebsite;
window.shareSitePlatform = shareSitePlatform;
window.copySiteShareLink = copySiteShareLink;
window.openEditDist = openEditDist;
window.deleteDistribution = deleteDistribution;
window.openDistributionPage = openDistributionPage;
window.closeDistributionPage = closeDistributionPage;
window.goHomePage = goHomePage;
window.printDistributionList = printDistributionList;
window.openSummaryPage = openSummaryPage;
window.downloadSummaryCardImage = downloadSummaryCardImage;
window.shareSummaryAnywhere = shareSummaryAnywhere;
window.shareSummaryWhatsApp = shareSummaryWhatsApp;
window.copySummaryText = copySummaryText;

// =========================================================
// ADMIN TRIAL: আমাদের উদ্যোগ ও কার্যক্রম (ছবি + ইতিহাস ট্রায়াল)
// =========================================================
const TRIAL_INITIATIVES_KEY = 'bm_trial_initiatives_v1';
let trialInitiativeFilter = 'all';
let editingInitiativePhotos = [];
let lightboxState = { title: '', photos: [], index: 0 };

function escapeHtmlSafe(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeInitPhoto(p) {
  if (typeof p === 'string') return { src: p, title: '' };
  if (p && typeof p === 'object') return { src: p.src || '', title: p.title || '' };
  return { src: '', title: '' };
}

function getTrialInitiatives() {
  if (currentData && Array.isArray(currentData.initiatives) && currentData.initiatives.length > 0) {
    return currentData.initiatives;
  }
  try {
    const rawLive = localStorage.getItem('bm_live_initiatives_v1');
    if (rawLive) {
      const parsedLive = JSON.parse(rawLive);
      if (Array.isArray(parsedLive) && parsedLive.length > 0) return parsedLive;
    }
  } catch (e) {}
  try {
    const raw = localStorage.getItem(TRIAL_INITIATIVES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [
    {
      id: 'init_sample_1',
      title: 'মাহে রমজান ইফতার ও খাদ্যসামগ্রী বিতরণ',
      date: 'রমজান ২০২৬',
      status: 'ongoing',
      raised: '১৪,৯৫০',
      expense: '৮৭৩',
      fund: '১৪,০৭৭',
      families: 'চলমান বন্টন',
      desc: 'অসহায় ও দুস্থ পরিবারের মাঝে পবিত্র মাহে রমজানের ইফতার ও খাদ্যসামগ্রী পৌঁছে দেওয়ার উদ্যোগ।',
      photos: []
    }
  ];
}

function syncLiveInitiativesFromServer(serverList) {
  if (!Array.isArray(serverList)) return;
  try {
    localStorage.setItem('bm_live_initiatives_v1', JSON.stringify(serverList));
  } catch (e) {}
  updateInitiativeEntryMeta();
  const initPage = document.getElementById('initiativesPageView');
  if (initPage && !initPage.classList.contains('hidden')) {
    renderAdminTrialInitiatives();
  }
}

function saveTrialInitiatives(list) {
  try {
    localStorage.setItem(TRIAL_INITIATIVES_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    showToast('⚠ ব্রাউজার স্টোরেজ পূর্ণ! অনুগ্রহ করে ছবির সংখ্যা কিছুটা কমান।', true);
    return false;
  }
}

function setInitiativeTrialFilter(filter) {
  trialInitiativeFilter = filter || 'all';
  document.querySelectorAll('.init-filter-btn').forEach(btn => {
    const active = btn.getAttribute('data-filter') === trialInitiativeFilter;
    btn.className = active
      ? 'init-filter-btn px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold cursor-pointer'
      : 'init-filter-btn px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-semibold cursor-pointer hover:bg-slate-700';
  });
  renderAdminTrialInitiatives();
}

function renderAdminTrialInitiatives() {
  updateInitiativeEntryMeta();
  const grid = document.getElementById('adminTrialInitiativesGrid');
  const statsEl = document.getElementById('trialInitiativesStats');
  if (!grid || !statsEl) return;

  const all = getTrialInitiatives();
  const completedCount = all.filter(i => i.status === 'completed').length;
  const ongoingCount = all.filter(i => i.status !== 'completed').length;
  const withPhotosCount = all.filter(i => Array.isArray(i.photos) && i.photos.length > 0).length;

  statsEl.innerHTML = `
    <div class="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0"><i data-lucide="layers" class="w-4 h-4"></i></div>
      <div><div class="text-[10px] text-slate-400">মোট উদ্যোগ</div><div class="text-sm font-bold text-white">${all.length.toLocaleString('bn-BD')}টি</div></div>
    </div>
    <div class="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0"><i data-lucide="check-circle-2" class="w-4 h-4"></i></div>
      <div><div class="text-[10px] text-slate-400">সম্পন্ন কাজ</div><div class="text-sm font-bold text-emerald-400">${completedCount.toLocaleString('bn-BD')}টি</div></div>
    </div>
    <div class="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0"><i data-lucide="clock" class="w-4 h-4"></i></div>
      <div><div class="text-[10px] text-slate-400">চলমান</div><div class="text-sm font-bold text-amber-300">${ongoingCount.toLocaleString('bn-BD')}টি</div></div>
    </div>
    <div class="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0"><i data-lucide="camera" class="w-4 h-4"></i></div>
      <div><div class="text-[10px] text-slate-400">ছবিসহ</div><div class="text-sm font-bold text-slate-200">${withPhotosCount.toLocaleString('bn-BD')}টি</div></div>
    </div>
  `;

  let items = all;
  if (trialInitiativeFilter === 'photos') items = all.filter(i => Array.isArray(i.photos) && i.photos.length > 0);
  else if (trialInitiativeFilter === 'completed') items = all.filter(i => i.status === 'completed');
  else if (trialInitiativeFilter === 'ongoing') items = all.filter(i => i.status !== 'completed');

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-8 text-center text-xs text-slate-400 bg-slate-950/50 rounded-xl border border-dashed border-slate-800">
        এই ফিল্টারে কোনো উদ্যোগ পাওয়া যায়নি। নতুন উদ্যোগ যোগ করতে উপরের বাটনে ক্লিক করুন।
      </div>`;
    return;
  }

  grid.innerHTML = items.map((item, cardIdx) => {
    const photos = Array.isArray(item.photos) ? item.photos : [];
    const hasPhotos = photos.length > 0;
    const isDone = item.status === 'completed';
    const serialTag = '#' + String(cardIdx + 1).padStart(2, '0');

    const statusBadge = isDone
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>সম্পন্ন</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold"><span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>চলমান</span>`;

    const photoIndicator = hasPhotos
      ? `<button type="button" onclick="openInitiativePhotoList('${item.id}')" class="px-2 py-0.5 rounded-full bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors" title="ছবির তালিকা দেখুন"><i data-lucide="camera" class="w-3 h-3"></i> ${photos.length.toLocaleString('bn-BD')}টি ছবি</button>`
      : '';

    const hasSummary = item.raised || item.expense || item.fund || item.families || item.impact;
    let beneficiaryDisplay = '';
    if (item.families) {
      const famStr = String(item.families).trim();
      const unit = item.beneficiaryUnit || '';
      if (/(জন|পরিবার)/.test(famStr)) {
        beneficiaryDisplay = famStr;
      } else if (unit) {
        beneficiaryDisplay = `${famStr} ${unit}`;
      } else {
        beneficiaryDisplay = `${famStr} জন`;
      }
    }
    let summaryHtml = '';
    if (item.raised || item.expense || item.fund || beneficiaryDisplay) {
      summaryHtml = `
        <div class="grid grid-cols-2 gap-2 pt-0.5">
          ${item.raised ? `<div class="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2"><div class="text-[10px] text-slate-400">মোট উঠেছে</div><div class="text-xs sm:text-sm font-bold text-emerald-400 tabular-nums mt-0.5">৳ ${escapeHtmlSafe(item.raised)}</div></div>` : ''}
          ${item.expense ? `<div class="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2"><div class="text-[10px] text-slate-400">মোট খরচ</div><div class="text-xs sm:text-sm font-bold text-rose-400 tabular-nums mt-0.5">৳ ${escapeHtmlSafe(item.expense)}</div></div>` : ''}
          ${item.fund ? `<div class="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2"><div class="text-[10px] text-slate-400">ফান্ডে আছে</div><div class="text-xs sm:text-sm font-bold text-slate-100 tabular-nums mt-0.5">৳ ${escapeHtmlSafe(item.fund)}</div></div>` : ''}
          ${beneficiaryDisplay ? `<div class="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2"><div class="text-[10px] text-slate-400">সহায়তা পেয়েছে</div><div class="text-xs sm:text-sm font-bold text-amber-300 mt-0.5">${escapeHtmlSafe(beneficiaryDisplay)}</div></div>` : ''}
        </div>`;
    } else if (hasSummary && item.impact) {
      summaryHtml = `<div class="inline-block px-2 py-0.5 rounded-md bg-slate-800/90 text-amber-300 text-[11px] font-semibold border border-slate-700/80">${escapeHtmlSafe(item.impact)}</div>`;
    }

    return `
      <article class="rounded-2xl bg-slate-950/85 border border-slate-800 border-l-4 ${isDone ? 'border-l-emerald-500' : 'border-l-amber-500'} p-4 flex flex-col justify-between gap-3 shadow-lg hover:border-slate-700 transition-colors">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-mono font-bold text-slate-500">${serialTag}</span>
              ${statusBadge}
              <span class="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium"><i data-lucide="calendar" class="w-3 h-3 text-slate-500"></i>${escapeHtmlSafe(item.date)}</span>
            </div>
            ${photoIndicator}
          </div>

          <h4 class="font-bold text-white text-sm sm:text-base leading-snug">${escapeHtmlSafe(item.title)}</h4>
          ${summaryHtml}
          ${item.desc ? `<p class="text-xs text-slate-300/90 leading-relaxed">${escapeHtmlSafe(item.desc)}</p>` : ''}
        </div>

        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${hasPhotos ? `<button type="button" onclick="openInitiativePhotoList('${item.id}')" class="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/35 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"><i data-lucide="images" class="w-3.5 h-3.5"></i><span>ছবি গ্যালারি দেখুন (${photos.length.toLocaleString('bn-BD')})</span></button>` : '<span class="text-[11px] text-slate-500 italic">সংক্ষিপ্ত হিসাব</span>'}
          </div>
          <div class="flex items-center gap-1.5 ${isAdmin ? '' : 'hidden'}">
            <button type="button" onclick="openInitiativeTrialModal('${item.id}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer">
              <i data-lucide="pencil" class="w-3 h-3 text-amber-400"></i>
              <span>এডিট</span>
            </button>
            <button type="button" onclick="deleteInitiativeTrial('${item.id}')" class="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-medium flex items-center gap-1 cursor-pointer">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
            </button>
          </div>
        </div>
      </article>`;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function openInitiativeTrialModal(editId) {
  const modalTitle = document.getElementById('initiativeTrialModalTitle');
  const idEl = document.getElementById('inpInitId');
  const titleEl = document.getElementById('inpInitTitle');
  const dateEl = document.getElementById('inpInitDate');
  const statusEl = document.getElementById('inpInitStatus');
  const raisedEl = document.getElementById('inpInitRaised');
  const expenseEl = document.getElementById('inpInitExpense');
  const fundEl = document.getElementById('inpInitFund');
  const familiesEl = document.getElementById('inpInitFamilies');
  const unitEl = document.getElementById('inpInitBeneficiaryUnit');
  const descEl = document.getElementById('inpInitDesc');
  const fileEl = document.getElementById('inpInitPhotos');

  if (fileEl) fileEl.value = '';
  const alertEl = document.getElementById('initModalAlert');
  if (alertEl) alertEl.classList.add('hidden');
  const all = getTrialInitiatives();
  const existing = editId ? all.find(i => i.id === editId) : null;

  if (existing) {
    if (modalTitle) modalTitle.querySelector('span').textContent = 'উদ্যোগ এডিট করুন';
    idEl.value = existing.id;
    titleEl.value = existing.title || '';
    dateEl.value = existing.date || '';
    statusEl.value = existing.status || 'completed';
    if (raisedEl) raisedEl.value = existing.raised || '';
    if (expenseEl) expenseEl.value = existing.expense || '';
    if (fundEl) fundEl.value = existing.fund || '';
    if (familiesEl) familiesEl.value = existing.families || '';
    if (unitEl) unitEl.value = existing.beneficiaryUnit || (String(existing.families || '').includes('পরিবার') ? 'পরিবার' : 'জন');
    descEl.value = existing.desc || '';
    editingInitiativePhotos = Array.isArray(existing.photos) ? existing.photos.map(normalizeInitPhoto).filter(p => p.src) : [];
  } else {
    if (modalTitle) modalTitle.querySelector('span').textContent = 'নতুন উদ্যোগ যোগ করুন';
    idEl.value = '';
    titleEl.value = '';
    dateEl.value = '';
    statusEl.value = 'completed';
    if (raisedEl) raisedEl.value = '';
    if (expenseEl) expenseEl.value = '';
    if (fundEl) fundEl.value = '';
    if (familiesEl) familiesEl.value = '';
    if (unitEl) unitEl.value = 'জন';
    descEl.value = '';
    editingInitiativePhotos = [];
  }

  renderInitiativePhotoPreviews();
  openModal('initiativeTrialModal');
}

function renderInitiativePhotoPreviews() {
  const grid = document.getElementById('initPhotoPreviewGrid');
  if (!grid) return;
  if (editingInitiativePhotos.length === 0) {
    grid.innerHTML = '';
    return;
  }
  grid.innerHTML = editingInitiativePhotos.map((raw, idx) => {
    const p = normalizeInitPhoto(raw);
    return `
      <div class="flex items-center gap-2 p-2 rounded-xl border border-slate-700 bg-slate-950/90 relative">
        <img src="${p.src}" alt="প্রিভিউ" class="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-800">
        <div class="flex-1 min-w-0">
          <div class="text-[10px] text-slate-400 mb-0.5">ছবি ${(idx + 1).toLocaleString('bn-BD')} এর শিরোনাম</div>
          <input type="text" value="${escapeHtmlSafe(p.title)}" oninput="updateEditingPhotoTitle(${idx}, this.value)" placeholder="যেমন: কম্বল বিতরণ মুহূর্ত" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none focus:border-sky-500">
        </div>
        <button type="button" onclick="removeEditingInitiativePhoto(${idx})" class="w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white text-xs flex items-center justify-center shadow cursor-pointer shrink-0" title="ছবিটি সরান">&times;</button>
      </div>
    `;
  }).join('');
}

function updateEditingPhotoTitle(idx, val) {
  if (!editingInitiativePhotos[idx]) return;
  const norm = normalizeInitPhoto(editingInitiativePhotos[idx]);
  norm.title = String(val || '');
  editingInitiativePhotos[idx] = norm;
}

function removeEditingInitiativePhoto(idx) {
  editingInitiativePhotos.splice(idx, 1);
  renderInitiativePhotoPreviews();
}

function compressInitiativeImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 880;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => resolve(null);
      img.src = ev.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function handleInitiativePhotoFiles(fileList) {
  if (!fileList || !fileList.length) return;
  const files = Array.from(fileList).slice(0, 8);
  for (const file of files) {
    const dataUrl = await compressInitiativeImage(file);
    if (dataUrl) editingInitiativePhotos.push({ src: dataUrl, title: '' });
  }
  renderInitiativePhotoPreviews();
}

async function saveInitiativeTrial(e) {
  e.preventDefault();
  if (!isAdmin) return;
  const id = document.getElementById('inpInitId').value.trim();
  const title = document.getElementById('inpInitTitle').value.trim();
  const date = document.getElementById('inpInitDate').value.trim();
  const status = document.getElementById('inpInitStatus').value;
  const raised = document.getElementById('inpInitRaised')?.value.trim() || '';
  const expense = document.getElementById('inpInitExpense')?.value.trim() || '';
  const fund = document.getElementById('inpInitFund')?.value.trim() || '';
  const families = document.getElementById('inpInitFamilies')?.value.trim() || '';
  const beneficiaryUnit = document.getElementById('inpInitBeneficiaryUnit')?.value || 'জন';
  const desc = document.getElementById('inpInitDesc').value.trim();

  if (!title || !date) return;

  const btn = document.getElementById('saveInitiativeSubmitBtn');
  const alertEl = document.getElementById('initModalAlert');
  if (alertEl) alertEl.classList.add('hidden');
  const showModalAlert = (msg) => {
    if (alertEl) {
      alertEl.textContent = msg;
      alertEl.className = 'rounded-xl px-3 py-2 text-xs font-semibold border bg-rose-950/90 border-rose-500/50 text-rose-200';
      alertEl.classList.remove('hidden');
    }
    showToast(msg, true);
  };
  const origText = btn ? btn.textContent : 'সংরক্ষণ ও লাইভ করুন';
  if (btn) {
    btn.disabled = true;
    btn.textContent = editingInitiativePhotos.some(p => normalizeInitPhoto(p).src.startsWith('data:'))
      ? 'Google Drive-এ ছবি আপলোড হচ্ছে...'
      : 'সংরক্ষণ হচ্ছে...';
  }

  const entry = {
    id: id || ('init_' + Date.now()),
    title,
    date,
    status,
    raised,
    expense,
    fund,
    families,
    beneficiaryUnit,
    desc,
    photos: editingInitiativePhotos.map(normalizeInitPhoto)
  };

  const apiUrl = getActiveApiUrl();
  if (apiUrl) {
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveInitiative',
          pin: getStoredPin(),
          ...entry
        })
      });
      const rawText = await res.text();
      let resData = null;
      try {
        resData = JSON.parse(rawText);
      } catch (parseErr) {
        showModalAlert('⚠ সার্ভার থেকে সঠিক JSON আসেনি (HTTP ' + res.status + ')। Apps Script-এ ড্রাইভ পারমিশন (authorizeDriveAccess) অনুমোদন করা হয়েছে কি না চেক করুন।');
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        return;
      }
      if (resData && resData.status === 'success') {
        const saved = resData.initiative || entry;
        const baseList = [...getTrialInitiatives()];
        const idx = baseList.findIndex(i => i.id === saved.id);
        if (idx >= 0) baseList[idx] = saved;
        else baseList.unshift(saved);
        if (!currentData) currentData = {};
        currentData.initiatives = baseList;
        syncLiveInitiativesFromServer(baseList);
        closeModal('initiativeTrialModal');
        renderAdminTrialInitiatives();
        showToast('✓ উদ্যোগ ও ছবি Google Drive-এ সেভ হয়ে সবার জন্য লাইভ হয়েছে!');
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        return;
      } else {
        showModalAlert('⚠ ' + (resData?.message || 'Apps Script আপডেট করা হয়নি!'));
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        return;
      }
    } catch (err) {
      showModalAlert('⚠ সার্ভারে সংযোগ ব্যর্থ! Apps Script Deploy হয়েছে কি না চেক করুন।');
      if (btn) { btn.disabled = false; btn.textContent = origText; }
      return;
    }
  }

  const list = getTrialInitiatives();
  if (id) {
    const idx = list.findIndex(i => i.id === id);
    if (idx >= 0) list[idx] = entry;
    else list.unshift(entry);
  } else {
    list.unshift(entry);
  }
  saveTrialInitiatives(list);
  closeModal('initiativeTrialModal');
  renderAdminTrialInitiatives();
  showToast('✓ লোকালি সেভ হয়েছে!');
  if (btn) { btn.disabled = false; btn.textContent = origText; }
}

async function deleteInitiativeTrial(id) {
  if (!isAdmin) return;
  if (!confirm('এই উদ্যোগটি তালিকা ও Google Drive থেকে মুছে ফেলতে চান?')) return;

  const apiUrl = getActiveApiUrl();
  if (apiUrl) {
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'deleteInitiative',
          pin: getStoredPin(),
          id
        })
      });
      const rawText = await res.text();
      let resData = null;
      try {
        resData = JSON.parse(rawText);
      } catch (parseErr) {
        showModalAlert('⚠ সার্ভার থেকে সঠিক JSON আসেনি (HTTP ' + res.status + ')। Apps Script-এ ড্রাইভ পারমিশন (authorizeDriveAccess) অনুমোদন করা হয়েছে কি না চেক করুন।');
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        return;
      }
      if (resData && resData.status === 'success') {
        const list = getTrialInitiatives().filter(i => i.id !== id);
        if (!currentData) currentData = {};
        currentData.initiatives = list;
        syncLiveInitiativesFromServer(list);
        renderAdminTrialInitiatives();
        showToast('✓ উদ্যোগটি মুছে ফেলা হয়েছে।');
        return;
      } else {
        showToast('⚠ ' + (resData?.message || 'মুছতে ব্যর্থ হয়েছে!'), true);
        return;
      }
    } catch (err) {
      showToast('⚠ সার্ভারে সংযোগ ব্যর্থ!', true);
      return;
    }
  }

  const list = getTrialInitiatives().filter(i => i.id !== id);
  saveTrialInitiatives(list);
  renderAdminTrialInitiatives();
  showToast('উদ্যোগটি মুছে ফেলা হয়েছে।');
}

function openInitiativePhotoList(id) {
  const item = getTrialInitiatives().find(i => i.id === id);
  if (!item || !Array.isArray(item.photos) || item.photos.length === 0) return;
  const photos = item.photos.map(normalizeInitPhoto).filter(p => p.src);
  const titleEl = document.getElementById('photoListInitTitle');
  const badgeEl = document.getElementById('photoListInitBadge');
  const descEl = document.getElementById('photoListInitDesc');
  const statsEl = document.getElementById('photoListInitStats');
  const subEl = document.getElementById('photoListInitSubtitle');
  const gridEl = document.getElementById('initiativePhotoListGrid');

  if (titleEl) titleEl.textContent = item.title || 'উদ্যোগের ছবিসমূহ';
  if (badgeEl) {
    const isDone = item.status === 'completed';
    badgeEl.className = isDone
      ? 'px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold'
      : 'px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold';
    badgeEl.textContent = (isDone ? '✓ সম্পন্ন' : '⏳ চলমান') + (item.date ? ' • ' + item.date : '');
  }
  if (descEl) {
    if (item.desc) {
      descEl.textContent = item.desc;
      descEl.classList.remove('hidden');
    } else {
      descEl.classList.add('hidden');
    }
  }
  if (statsEl) {
    let benDisplay = '';
    if (item.families) {
      const f = String(item.families).trim();
      benDisplay = /(জন|পরিবার)/.test(f) ? f : `${f} ${item.beneficiaryUnit || 'জন'}`;
    }
    if (item.raised || item.expense || item.fund || benDisplay) {
      statsEl.innerHTML = `
        ${item.raised ? `<div class="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5"><div class="text-[10px] text-emerald-300/80">মোট উঠেছে</div><div class="text-xs font-bold text-emerald-300">৳ ${escapeHtmlSafe(item.raised)}</div></div>` : ''}
        ${item.expense ? `<div class="rounded-xl bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5"><div class="text-[10px] text-rose-300/80">মোট খরচ</div><div class="text-xs font-bold text-rose-300">৳ ${escapeHtmlSafe(item.expense)}</div></div>` : ''}
        ${item.fund ? `<div class="rounded-xl bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1.5"><div class="text-[10px] text-cyan-300/80">ফান্ডে আছে</div><div class="text-xs font-bold text-cyan-300">৳ ${escapeHtmlSafe(item.fund)}</div></div>` : ''}
        ${benDisplay ? `<div class="rounded-xl bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5"><div class="text-[10px] text-amber-300/80">সহায়তা পেয়েছে</div><div class="text-xs font-bold text-amber-300">${escapeHtmlSafe(benDisplay)}</div></div>` : ''}
      `;
      statsEl.classList.remove('hidden');
    } else {
      statsEl.classList.add('hidden');
    }
  }
  if (subEl) subEl.innerHTML = `<i data-lucide="camera" class="w-3.5 h-3.5"></i><span>মোট ${photos.length.toLocaleString('bn-BD')}টি ডকুমেন্টেশন ছবি — যেকোনো ছবিতে ক্লিক করে বড় করে দেখুন</span>`;

  if (gridEl) {
    gridEl.innerHTML = photos.map((p, idx) => {
      const caption = p.title ? escapeHtmlSafe(p.title) : `ছবি ${(idx + 1).toLocaleString('bn-BD')}`;
      return `
        <button type="button" onclick="openInitiativeLightbox('${item.id}', ${idx})" class="group rounded-2xl overflow-hidden border border-slate-700/80 hover:border-sky-400 bg-slate-950 transition-all cursor-pointer shadow-lg flex flex-col text-left">
          <div class="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
            <img src="${p.src}" alt="${caption}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
            <span class="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/65 text-slate-200 text-[10px] font-mono">#${idx + 1}</span>
            <span class="absolute bottom-2 right-2 p-1.5 rounded-full bg-black/65 text-sky-300 opacity-0 group-hover:opacity-100 transition-opacity">
              <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
            </span>
          </div>
          <div class="px-2.5 py-2 border-t border-slate-800/80 bg-slate-950/90 w-full">
            <div class="text-xs font-semibold text-slate-100 truncate">${caption}</div>
          </div>
        </button>`;
    }).join('');
  }
  openModal('initiativePhotoListModal');
  if (window.lucide) lucide.createIcons();
}

function openInitiativeLightbox(id, startIdx) {
  const item = getTrialInitiatives().find(i => i.id === id);
  if (!item || !Array.isArray(item.photos) || item.photos.length === 0) return;
  const photos = item.photos.map(normalizeInitPhoto).filter(p => p.src);
  lightboxState = {
    title: item.title,
    photos,
    index: Math.max(0, Math.min(startIdx || 0, photos.length - 1))
  };
  updateInitiativeLightboxView();
  openModal('initiativeLightboxModal');
}

function stepInitiativeLightbox(delta) {
  if (!lightboxState.photos.length) return;
  const len = lightboxState.photos.length;
  lightboxState.index = (lightboxState.index + delta + len) % len;
  updateInitiativeLightboxView();
}

function updateInitiativeLightboxView() {
  const titleEl = document.getElementById('lightboxInitTitle');
  const counterEl = document.getElementById('lightboxInitCounter');
  const imgEl = document.getElementById('lightboxInitImg');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');
  const stripEl = document.getElementById('lightboxThumbStrip');
  const len = lightboxState.photos.length;
  const current = normalizeInitPhoto(lightboxState.photos[lightboxState.index]);

  if (titleEl) titleEl.textContent = lightboxState.title || '';
  if (counterEl) {
    const base = `ছবি ${(lightboxState.index + 1).toLocaleString('bn-BD')} / ${len.toLocaleString('bn-BD')}`;
    counterEl.textContent = current.title ? `${base} — ${current.title}` : base;
  }
  if (imgEl) imgEl.src = current.src || '';
  if (prevBtn) prevBtn.style.display = len > 1 ? '' : 'none';
  if (nextBtn) nextBtn.style.display = len > 1 ? '' : 'none';
  if (stripEl) {
    stripEl.innerHTML = len > 1 ? lightboxState.photos.map((raw, i) => {
      const p = normalizeInitPhoto(raw);
      return `
        <button type="button" onclick="jumpInitiativeLightbox(${i})" class="w-11 h-11 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${i === lightboxState.index ? 'border-sky-400 scale-105' : 'border-slate-700 opacity-60 hover:opacity-100'}">
          <img src="${p.src}" alt="" class="w-full h-full object-cover">
        </button>`;
    }).join('') : '';
  }
}

function jumpInitiativeLightbox(idx) {
  if (!lightboxState.photos.length) return;
  lightboxState.index = Math.max(0, Math.min(idx, lightboxState.photos.length - 1));
  updateInitiativeLightboxView();
}

window.jumpInitiativeLightbox = jumpInitiativeLightbox;

function openInitiativesPage(updateHash = true) {
  const dash = document.getElementById('dashboardView');
  const distPage = document.getElementById('distributionPageView');
  const sumPage = document.getElementById('summaryPageView');
  const initPage = document.getElementById('initiativesPageView');
  if (dash) dash.classList.add('hidden');
  if (distPage) distPage.classList.add('hidden');
  if (sumPage) sumPage.classList.add('hidden');
  if (initPage) initPage.classList.remove('hidden');
  renderAdminTrialInitiatives();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.lucide) lucide.createIcons();
  if (updateHash && window.location.hash !== '#initiatives') {
    history.pushState({ page: 'initiatives' }, '', '#initiatives');
  }
}

function updateInitiativeEntryMeta() {
  const metaEl = document.getElementById('trialInitiativesEntryMeta');
  if (!metaEl) return;
  const all = getTrialInitiatives();
  const photoCount = all.filter(i => Array.isArray(i.photos) && i.photos.length > 0).length;
  metaEl.textContent = `এ পর্যন্ত মোট ${all.length.toLocaleString('bn-BD')}টি উদ্যোগ • ${photoCount.toLocaleString('bn-BD')}টি ছবিসহ — বিস্তারিত ও গ্যালারি দেখুন`;
}

window.openInitiativesPage = openInitiativesPage;
window.setInitiativeTrialFilter = setInitiativeTrialFilter;
window.openInitiativeTrialModal = openInitiativeTrialModal;
window.removeEditingInitiativePhoto = removeEditingInitiativePhoto;
window.updateEditingPhotoTitle = updateEditingPhotoTitle;
window.handleInitiativePhotoFiles = handleInitiativePhotoFiles;
window.saveInitiativeTrial = saveInitiativeTrial;
window.deleteInitiativeTrial = deleteInitiativeTrial;
window.openInitiativePhotoList = openInitiativePhotoList;
window.openInitiativeLightbox = openInitiativeLightbox;
window.stepInitiativeLightbox = stepInitiativeLightbox;
