/**
 * Google Apps Script for "বাঁশগাড়ি মানবতার ফেরিওয়ালা" Sheet to Web Dashboard
 * 
 * কিভাবে সেটআপ করবেন:
 * ১. আপনার Google Sheet ওপেন করুন।
 * ২. মেনু থেকে Extensions -> Apps Script এ ক্লিক করুন।
 * ৩. কোড এডিটরে থাকা আগের সব কোড মুছে দিয়ে নিচের পুরো কোডটি পেস্ট করুন।
 * ৪. উপরে 'Save' (💾) আইকনে ক্লিক করুন।
 * ৫. ডানদিকের উপরে 'Deploy' -> 'New deployment' (বা Manage deployments -> Edit -> New version) এ ক্লিক করুন।
 * ৬. Select type (গিয়ার আইকন) থেকে 'Web app' সিলেক্ট করুন।
 * ৭. 'Description' এ লিখুন: "Bashgari Manobotar Feriwala API"
 * ৮. 'Execute as' রাখুন: "Me"
 * ৯. 'Who has access' অবশ্যই রাখুন: "Anyone"
 * ১০. 'Deploy' বাটনে চাপ দিন এবং প্রয়োজনে অনুমতি (Authorize access) দিন।
 * ১১. যে "Web app URL" পাবেন, সেটি ড্যাশবোর্ডে সেট করে দিন।
 */

var DEFAULT_CONFIG = {
  ADMIN_PIN: "1234",
  ACTIVE_TAB: "Ramadan 2027",
  NOTICE_TEXT: "🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।",
  NOTICE_VISIBLE: "true",
  BKASH_NUMBER: "01517-824188",
  NAGAD_NUMBER: "01517-824188",
  BANK_ACCOUNT: "1051260048732",
  BANK_NAME: "Eastern Bank PLC.",
  BANK_ACCOUNT_NAME: "Rejaul Karim",
  BANK_BRANCH: "Sonargaon Road",
  INITIATIVE_TARGET: "50000"
};

// সেন্ট্রাল কনফিগারেশন বা সেটিংস শিট থেকে সমস্ত কনফিগ পড়া
function getAllConfigs(ss) {
  var configs = {};
  for (var key in DEFAULT_CONFIG) {
    configs[key] = DEFAULT_CONFIG[key];
  }
  try {
    var configSheet = ss.getSheetByName("Config");
    if (!configSheet) {
      configSheet = ss.insertSheet("Config");
      configSheet.appendRow(["Key", "Value", "Description (বিবরণ)"]);
      configSheet.appendRow(["ADMIN_PIN", DEFAULT_CONFIG.ADMIN_PIN, "এডমিন লগইন পিন"]);
      configSheet.appendRow(["ACTIVE_TAB", DEFAULT_CONFIG.ACTIVE_TAB, "সাধারণ ভিজিটরদের জন্য ডিফল্ট সক্রিয় উদ্যোগ"]);
      configSheet.appendRow(["NOTICE_TEXT", DEFAULT_CONFIG.NOTICE_TEXT, "শীর্ষ ঘোষণার লেখা"]);
      configSheet.appendRow(["NOTICE_VISIBLE", DEFAULT_CONFIG.NOTICE_VISIBLE, "ঘোষণা অন (true) বা অফ (false)"]);
      configSheet.appendRow(["BKASH_NUMBER", DEFAULT_CONFIG.BKASH_NUMBER, "অফিসিয়াল বিকাশ নম্বর"]);
      configSheet.appendRow(["NAGAD_NUMBER", DEFAULT_CONFIG.NAGAD_NUMBER, "অফিসিয়াল নগদ নম্বর"]);
      configSheet.appendRow(["BANK_ACCOUNT", DEFAULT_CONFIG.BANK_ACCOUNT, "ব্যাংক হিসাব নম্বর"]);
      configSheet.appendRow(["BANK_NAME", DEFAULT_CONFIG.BANK_NAME, "ব্যাংকের নাম"]);
      configSheet.appendRow(["BANK_ACCOUNT_NAME", DEFAULT_CONFIG.BANK_ACCOUNT_NAME, "একাউন্ট হোল্ডারের নাম"]);
      configSheet.appendRow(["BANK_BRANCH", DEFAULT_CONFIG.BANK_BRANCH, "ব্যাংক শাখা"]);
      configSheet.appendRow(["INITIATIVE_TARGET", DEFAULT_CONFIG.INITIATIVE_TARGET, "চলতি উদ্যোগের তহবিল লক্ষ্যমাত্রা (টাকা)"]);
      configSheet.getRange(1, 1, 1, 3).setFontWeight("bold").setBackground("#e0f2fe");
      return configs;
    }

    var data = configSheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      var k = String(data[i][0]).trim();
      var v = data[i][1];
      if (k) {
        configs[k] = (v !== null && v !== undefined) ? String(v).trim() : "";
      }
    }

    // অনুপস্থিত ডিফল্ট ফিল্ডগুলো অটো যুক্ত করা
    for (var dKey in DEFAULT_CONFIG) {
      if (configs[dKey] === undefined) {
        configSheet.appendRow([dKey, DEFAULT_CONFIG[dKey], ""]);
        configs[dKey] = DEFAULT_CONFIG[dKey];
      }
    }
    return configs;
  } catch (e) {
    return configs;
  }
}

// সেন্ট্রাল কনফিগারেশন শিটে যেকোনো ফিল্ড আপডেট করা
function setStoredConfig(ss, key, val) {
  var configSheet = ss.getSheetByName("Config");
  if (!configSheet) {
    getAllConfigs(ss);
    configSheet = ss.getSheetByName("Config");
  }
  var data = configSheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === key) {
      configSheet.getRange(i + 1, 2).setValue(String(val).trim());
      return true;
    }
  }
  configSheet.appendRow([key, String(val).trim(), ""]);
  return true;
}

// ১. ডাটা পড়ার ফাংশন (Read-Only API - হাই স্পিড ক্যাশ ও লাইভ অটো-সিঙ্ক এক্সিলারেশন সহ)
function doGet(e) {
  try {
    var tabParam = (e && e.parameter && e.parameter.tab) ? e.parameter.tab.trim() : "";
    var cacheKey = "manobota_cache_" + (tabParam ? encodeURIComponent(tabParam) : "default");
    var forceNoCache = (e && e.parameter && (e.parameter.nocache === "1" || e.parameter._fresh === "1" || e.parameter._t || e.parameter.t));
    
    // গুগল ইন-মেমোরি ক্যাশ চেক: যদি থাকে তবে নিমেষে ০.২–০.৩ সেকেন্ডে ডাটা রিটার্ন হবে!
    if (!forceNoCache) {
      try {
        var cache = CacheService.getScriptCache();
        var cachedOutput = cache.get(cacheKey);
        if (cachedOutput) {
          return ContentService.createTextOutput(cachedOutput).setMimeType(ContentService.MimeType.JSON);
        }
      } catch (errCacheGet) {}
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var configs = getAllConfigs(ss);
    
    // উদ্যোগ / শিট ট্যাব নির্বাচন:
    // প্যারামিটারে tab দিলে সেটি পড়বে, না দিলে Config-এ থাকা ACTIVE_TAB পড়বে, তাও না থাকলে অ্যাক্টিভ শিট
    var targetTabName = tabParam || (configs.ACTIVE_TAB || "");
    var sheet = targetTabName ? ss.getSheetByName(targetTabName) : null;
    if (!sheet) {
      var fallbackSheets = ss.getSheets();
      for (var k = 0; k < fallbackSheets.length; k++) {
        var fName = fallbackSheets[k].getName();
        if (fName !== "Config" && fName !== "Notice" && fName !== "Transfers") {
          sheet = fallbackSheets[k];
          break;
        }
      }
      if (!sheet) sheet = ss.getSheets()[0];
    }
    
    var data = sheet.getDataRange().getValues();
    
    var allSheets = ss.getSheets();
    var availableTabs = [];
    for (var i = 0; i < allSheets.length; i++) {
      var sName = allSheets[i].getName();
      if (sName !== "Notice" && sName !== "Transfers" && sName !== "Config" && sName !== "Initiatives") {
        availableTabs.push(sName);
      }
    }

    // নোটিশ পড়া: সরাসরি সেন্ট্রাল Config ট্যাব থেকে
    var noticeText = configs.NOTICE_TEXT || "";
    var noticeVisible = (configs.NOTICE_VISIBLE !== "false");

    // ফলব্যাক: যদি পুরনো Notice ট্যাব এখনও থাকে, তার টেক্সট Config-এ এনে Notice ট্যাব অটো ডিলিট করা হবে
    try {
      var noticeSheet = ss.getSheetByName("Notice");
      if (noticeSheet && noticeSheet.getLastRow() >= 1) {
        var nText = noticeSheet.getRange(1, 1).getValue();
        var nVis = noticeSheet.getRange(1, 2).getValue();
        if (nText !== null && nText !== undefined && String(nText).trim() !== "") {
          noticeText = String(nText).trim();
          setStoredConfig(ss, "NOTICE_TEXT", noticeText);
        }
        if (nVis !== null && nVis !== undefined && String(nVis).trim() !== "") {
          noticeVisible = (String(nVis).toLowerCase() !== "false");
          setStoredConfig(ss, "NOTICE_VISIBLE", noticeVisible ? "true" : "false");
        }
        ss.deleteSheet(noticeSheet);
      }
    } catch (errNoticeClean) {}

    if (!noticeText) {
      noticeText = "🌙 আসন্ন পবিত্র মাহে রমজান উপলক্ষে অসহায় পরিবারের মাঝে ইফতার ও খাদ্যসামগ্রী বিতরণের উদ্যোগ নেওয়া হয়েছে — যারা এই মহৎ কাজে শরিক হতে চান, আমাদের সাথে শরিক হতে পারেন।";
    }

    var result = {
      status: "success",
      tabName: sheet.getName(),
      defaultTab: configs.ACTIVE_TAB || sheet.getName(),
      availableTabs: availableTabs,
      adminPin: configs.ADMIN_PIN || "1234",
      config: configs,
      lastUpdated: new Date().toISOString(),
      summary: {
        totalDeposit: 0,
        totalExpense: 0,
        currentBalance: 0
      },
      notice: {
        text: noticeText,
        visible: noticeVisible
      },
      deposits: [],
      expenses: [],
      receivers: [],
      transfers: [],
      distributions: [],
      initiatives: getInitiativesList(ss)
    };
    
    // ==========================================
    // আদর্শ কাঠামো অনুযায়ী ডাটা রিড করা:
    // Row 3 (Index 2): হেডার
    // Row 4 (Index 3) থেকে ডাটা শুরু
    // ==========================================

    // ১. জমার তালিকা (Donations)
    // কলাম: Col A=SL, Col B=Date, Col C=Donator Name, Col D=Payment Method, Col E=Receiver, Col F=Amount
    for (var r = 3; r < data.length; r++) {
      var sl = data[r][0];
      var dateVal = data[r][1];
      var donor = data[r][2] ? String(data[r][2]).trim() : "";
      var method = data[r][3] ? String(data[r][3]).trim() : "Bkash";
      var receiver = data[r][4] ? String(data[r][4]).trim() : "";
      var amount = cleanNumber(data[r][5]);
      
      var formattedDate = "";
      if (dateVal instanceof Date) {
        formattedDate = Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (dateVal) {
        formattedDate = String(dateVal).trim();
      }

      // যদি দাতার নাম থাকে তবেই জমা হিসেবে গ্রহণ
      if (donor && donor !== "Total" && donor !== "মোট" && donor !== "মোটঃ") {
        var isTrans = (amount < 0) || (donor.indexOf("হস্তান্তর") !== -1 || donor.toLowerCase().indexOf("transfer") !== -1);
        result.deposits.push({
          id: cleanNumber(sl) || (result.deposits.length + 1),
          date: formattedDate,
          donor: donor,
          method: method || "Cash",
          receiver: receiver || "Rejaul",
          amount: amount,
          isTransfer: isTrans
        });
      }
    }
    
    // ২. খরচের তালিকা (Details of total Cost)
    // কলাম: Col H=SL, Col I=Date, Col J=Spender, Col K=Description, Col L=Per kg, Col M=KG/Box, Col N=Amount
    for (var r = 3; r < data.length; r++) {
      var expSL = data[r][7];
      var expDateVal = data[r][8];
      var spender = data[r][9] ? String(data[r][9]).trim() : "";
      var description = data[r][10] ? String(data[r][10]).trim() : "";
      var perKg = cleanNumber(data[r][11]);
      var kgBox = cleanNumber(data[r][12]);
      var costAmount = cleanNumber(data[r][13]);

      var formattedExpDate = "";
      if (expDateVal instanceof Date) {
        formattedExpDate = Utilities.formatDate(expDateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (expDateVal) {
        formattedExpDate = String(expDateVal).trim();
      }
      
      // যদি খরচের বিবরণ থাকে তবে গ্রহণ
      if (description && description !== "Total" && description !== "মোট" && description !== "মোটঃ") {
        result.expenses.push({
          id: cleanNumber(expSL) || (result.expenses.length + 1),
          date: formattedExpDate,
          spender: spender || "Rejaul",
          description: description || "খরচের বিবরণ",
          perKg: perKg,
          kgBox: kgBox,
          amount: costAmount
        });
      }
    }
    
    // ৩. দায়িত্বশীলদের তহবিল হিসাব (Total Donation Receiver)
    // কলাম: Col R=SL (17), Col S=Received Person (18), Col T=Received (19), Col U=Expense (20), Col V=Balance (21)
    for (var r = 3; r < data.length; r++) {
      var rSL = data[r][17];
      var rName = data[r][18] ? String(data[r][18]).trim() : "";
      var rReceived = cleanNumber(data[r][19]);
      var rExpense = cleanNumber(data[r][20]);
      var rBalance = cleanNumber(data[r][21]);
      
      if (rName && rName !== "Received Person" && rName !== "Person" && isNaN(Number(rName))) {
        result.receivers.push({
          sl: cleanNumber(rSL) || (result.receivers.length + 1),
          name: rName,
          received: rReceived,
          expense: rExpense,
          balance: (rBalance !== 0 || (rReceived === 0 && rExpense === 0)) ? rBalance : (rReceived - rExpense)
        });
      }
    }

    // দায়িত্বশীলদের নিট তহবিল ও স্থানান্তর হিসাব করা
    for (var i = 0; i < result.receivers.length; i++) {
      var rec = result.receivers[i];
      var rNameLower = rec.name.toLowerCase();
      var totalIn = 0;
      var totalTransOut = 0;

      for (var d = 0; d < result.deposits.length; d++) {
        var dep = result.deposits[d];
        var depRecv = String(dep.receiver || "").trim().toLowerCase();
        var depDonor = String(dep.donor || "").trim().toLowerCase();

        // এই ব্যক্তি যদি টাকা পেয়ে থাকেন (দান বা ট্রান্সফার গ্রহণ)
        if (depRecv === rNameLower) {
          totalIn += dep.amount;
        }

        // এই ব্যক্তি যদি অন্যকে ট্রান্সফার দিয়ে থাকেন (যেমন: Rejaul (Transfer))
        if (dep.isTransfer && depDonor.indexOf(rNameLower) !== -1) {
          totalTransOut += dep.amount;
        }
      }

      var netReceived = totalIn - totalTransOut;
      // যদি শিটের ফর্মুলাতে স্থানান্তর বিয়োগ করা না থাকে, তবে সঠিক নিট রিসিভ সেট করা
      rec.received = netReceived;
      rec.transferredOut = totalTransOut;
      rec.balance = rec.received - rec.expense;
    }

    // ৪. জমার তালিকা থেকেই স্থানান্তরের ইতিহাস প্রস্তুত করা (আলাদা ট্যাবের প্রয়োজন নেই)
    for (var d = 0; d < result.deposits.length; d++) {
      var depItem = result.deposits[d];
      if (depItem.isTransfer) {
        var fromName = depItem.donor.replace(/\s*\([^)]*\)/g, '').trim();
        result.transfers.push({
          id: depItem.id,
          date: depItem.date,
          from: fromName,
          to: depItem.receiver,
          amount: depItem.amount,
          method: depItem.method,
          note: "অভ্যন্তরীণ তহবিল হস্তান্তর"
        });
      }
    }
    
    // ৪খ. বন্টন তালিকা (Distribution List: Col X=SL (23), Col Y=Name (24), Col Z=Address (25), Col AA=Item (26))
    for (var r = 3; r < data.length; r++) {
      var bSL = data[r][23];
      var bName = data[r][24] ? String(data[r][24]).trim() : "";
      var bAddress = data[r][25] ? String(data[r][25]).trim() : "";
      var bItem = data[r][26] ? String(data[r][26]).trim() : "";

      if (bName && bName !== "Total" && bName !== "মোট" && bName !== "মোটঃ" && bName !== "Beneficiary Name") {
        result.distributions.push({
          id: cleanNumber(bSL) || (result.distributions.length + 1),
          name: bName,
          address: bAddress || "",
          item: bItem || "প্যাকেজ"
        });
      }
    }

    // ৫. সামারি ক্যালকুলেশন (ট্রান্সফার ছাড়া প্রকৃত মোট অনুদান হিসাব)
    var totalDepositCalc = result.deposits.filter(function(item) {
      return !item.isTransfer;
    }).reduce(function(acc, item) {
      return acc + item.amount;
    }, 0);

    var totalExpenseCalc = result.expenses.reduce(function(acc, item) { 
      return acc + item.amount; 
    }, 0);
    
    // যদি Row 2-এ শিটের ফর্মুলা ভ্যালু থাকে: Col N=মোট খরচ (13)
    var sheetRow2 = (data.length > 1) ? data[1] : [];
    var sheetExpRow2 = cleanNumber(sheetRow2[13]);

    result.summary.totalDeposit = totalDepositCalc;
    result.summary.totalExpense = totalExpenseCalc || sheetExpRow2;
    result.summary.currentBalance = result.summary.totalDeposit - result.summary.totalExpense;
    
    var outputJson = JSON.stringify(result);
    // পরবর্তী ১০ সেকেন্ডের জন্য ইন-মেমোরি ক্যাশ সংরক্ষণ (যাতে লাইভ রিয়েল-টাইম অটো-সিঙ্ক দ্রুত কাজ করে)
    try {
      if (outputJson.length < 95000) {
        var cache = CacheService.getScriptCache();
        cache.put(cacheKey, outputJson, 10);
      }
    } catch (errCachePut) {}

    return ContentService.createTextOutput(outputJson).setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ইন-মেমোরি ক্যাশ ক্লিয়ার করার হেল্পার
function clearScriptCache() {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove("manobota_cache_default");
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheets = ss.getSheets();
    for (var i = 0; i < sheets.length; i++) {
      cache.remove("manobota_cache_" + encodeURIComponent(sheets[i].getName()));
    }
  } catch (e) {}
}

// গুগল শিটে কেউ সরাসরি কোনো সেল পরিবর্তন বা এডিট করলে স্বয়ংক্রিয়ভাবে ক্যাশ মুছে যাবে এবং বন্টন টেবিল পরিষ্কার থাকবে
function onEdit(e) {
  clearScriptCache();
  try {
    if (e && e.range) {
      var col = e.range.getColumn();
      var lastCol = e.range.getLastColumn();
      if (lastCol >= 24 && col <= 27 && e.range.getLastRow() >= 4) {
        styleDistributionTable(e.range.getSheet());
      }
    }
  } catch (errOnEdit) {}
}

// ২. ডাটা যোগ ও পরিবর্তন করার ফাংশন (Write API)
function doPost(e) {
  try {
    var raw = e.postData ? e.postData.contents : "";
    var body = {};
    if (raw) {
      body = JSON.parse(raw);
    } else if (e.parameter) {
      body = e.parameter;
    }

    // প্রতিবার ডাটা পরিবর্তন বা যোগ হলে সাথে সাথে ক্যাশ ক্লিয়ার হবে
    clearScriptCache();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var configs = getAllConfigs(ss);
    var currentPin = configs.ADMIN_PIN || "1234";

    // পিন পরিবর্তন করার বিশেষ অ্যাকশন
    if (body.action === "updatePin") {
      if (String(body.oldPin).trim() !== currentPin) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "পুরাতন পিন সঠিক নয়! পিন পরিবর্তন ব্যর্থ হয়েছে।"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      var newPin = String(body.newPin).trim();
      if (!newPin || newPin.length < 4) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "নতুন পিন কমপক্ষে ৪ সংখ্যার হতে হবে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      setStoredConfig(ss, "ADMIN_PIN", newPin);
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        newPin: newPin,
        message: "সেন্ট্রাল এডমিন পিন সফলভাবে গুগল শিটে আপডেট হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // সক্রিয় উদ্যোগ / ডিফল্ট ট্যাব পরিবর্তন করার অ্যাকশন
    if (body.action === "setActiveTab") {
      if (String(body.pin).trim() !== currentPin) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "অননুমোদিত এক্সেস! ভুল পিন।"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      var tabToSet = String(body.activeTab || "").trim();
      if (tabToSet) {
        setStoredConfig(ss, "ACTIVE_TAB", tabToSet);
        clearScriptCache();
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          activeTab: tabToSet,
          message: "সক্রিয় উদ্যোগ '" + tabToSet + "' সফলভাবে ডিফল্ট হিসেবে সেট হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    // নতুন উদ্যোগের ট্যাব স্বয়ংক্রিয়ভাবে তৈরি করা (সব হেডার ও ফর্মুলা সহ)
    if (body.action === "createInitiativeTab") {
      if (String(body.pin).trim() !== currentPin) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "অননুমোদিত এক্সেস! ভুল পিন।"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      var newTabName = String(body.tabName || "").trim();
      if (!newTabName) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "নতুন উদ্যোগের নাম লিখুন!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      if (ss.getSheetByName(newTabName)) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "'" + newTabName + "' নামে ট্যাব ইতিমধ্যেই আছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      var newSheet = ss.insertSheet(newTabName, ss.getNumSheets());
      // Row 2 Totals & Formulas
      newSheet.getRange(2, 2).setValue("Total Deposit Amount");
      newSheet.getRange(2, 6).setFormula('=SUMIF(C4:C, "<>*Transfer*", F4:F)');
      newSheet.getRange(2, 11).setValue("Total Cost");
      newSheet.getRange(2, 14).setFormula('=SUM(N4:N)');

      // Row 3 Headers: Deposits (A-F), Expenses (H-N), Receivers (R-V), Distribution (X-AA)
      newSheet.getRange(3, 1, 1, 6).setValues([["SL", "Date", "Donator Person", "Payment Method", "Receiver Person", "Amount"]]);
      newSheet.getRange(3, 8, 1, 7).setValues([["SL", "Date", "Spender", "Description", "Per kg", "KG/Box", "Amount"]]);
      newSheet.getRange(3, 18, 1, 5).setValues([["SL", "Received Person", "Received", "Expense", "Balance"]]);
      newSheet.getRange(3, 24, 1, 4).setValues([["SL", "Beneficiary Name", "Address", "Item"]]);

      // Default 4 Receivers with automatic formulas
      var defMembers = ["Rejaul", "Arman", "Fayez", "Faruk"];
      for (var mIdx = 0; mIdx < defMembers.length; mIdx++) {
        var rNum = 4 + mIdx;
        newSheet.getRange(rNum, 18).setValue(mIdx + 1);
        newSheet.getRange(rNum, 19).setValue(defMembers[mIdx]);
        newSheet.getRange(rNum, 20).setFormula('=SUMIF(E:E, S' + rNum + ', F:F) - SUMIF(C:C, S' + rNum + ' & " *Transfer*", F:F)');
        newSheet.getRange(rNum, 21).setFormula('=SUMIF(J:J, S' + rNum + ', N:N)');
        newSheet.getRange(rNum, 22).setFormula('=T' + rNum + '-U' + rNum);
      }

      if (body.makeDefault !== false) {
        setStoredConfig(ss, "ACTIVE_TAB", newTabName);
      }
      styleNewInitiativeSheet(newSheet);
      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        tabName: newTabName,
        message: "নতুন উদ্যোগ '" + newTabName + "' সব ফর্মুলাসহ স্বয়ংক্রিয়ভাবে তৈরি হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // অন্যান্য এডমিন অ্যাকশনের জন্য পিন ভেরিফিকেশন
    if (String(body.pin).trim() !== currentPin) {
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "ভুল এডমিন পিন কোড! অ্যাক্সেস প্রত্যাখ্যাত।"
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    var targetTabName = (body.tab) ? String(body.tab).trim() : (configs.ACTIVE_TAB || "");
    var sheet = targetTabName ? ss.getSheetByName(targetTabName) : null;
    if (!sheet) {
      sheet = ss.getActiveSheet() || ss.getSheets()[0];
    }
    var data = sheet.getDataRange().getValues();

    // ক) নতুন অনুদান যোগ করা (Col A: SL, Col B: Date, Col C: Donor, Col D: Method, Col E: Receiver, Col F: Amount)
    if (body.action === "addDeposit") {
      var targetRow = -1;
      for (var r = 3; r < data.length; r++) {
        var donor = data[r][2] ? String(data[r][2]).trim() : "";
        var amt = cleanNumber(data[r][5]);
        // খালি রো অথবা পূর্ববর্তী অসম্পূর্ণ রো (যেখানে টাকার পরিমাণ ০ বা খালি)
        if (!donor && amt === 0) {
          targetRow = r + 1;
          break;
        }
        if (donor && amt === 0 && (donor === String(body.donor || "").trim() || donor.toLowerCase() === String(body.donor || "").trim().toLowerCase())) {
          targetRow = r + 1;
          break;
        }
      }
      if (targetRow === -1) {
        targetRow = data.length + 1;
      }

      var nextSL = targetRow - 3;
      sheet.getRange(targetRow, 1).setValue(nextSL);
      sheet.getRange(targetRow, 2).setValue(body.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"));
      sheet.getRange(targetRow, 3).setValue(body.donor || "অজ্ঞাত");

      // পেমেন্ট মাধ্যম লিখা (শিটের ড্রপডাউন ভ্যালিডেশন এরর প্রিভেনশন সহ)
      var methodVal = normalizeMethod(body.method);
      try {
        sheet.getRange(targetRow, 4).setValue(methodVal);
      } catch (errMethod) {
        try {
          sheet.getRange(targetRow, 4).clearDataValidations().setValue(methodVal);
        } catch (e2) {}
      }

      // সংগ্রহক লিখা
      var receiverVal = body.receiver || "Rejaul";
      try {
        sheet.getRange(targetRow, 5).setValue(receiverVal);
      } catch (errRecv) {
        try {
          sheet.getRange(targetRow, 5).clearDataValidations().setValue(receiverVal);
        } catch (e3) {}
      }

      // টাকার পরিমাণ লিখা (টাকা অবশ্যই ১০০% নিশ্চিতভাবে সেভ হবে)
      sheet.getRange(targetRow, 6).setValue(cleanNumber(body.amount));

      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নতুন অনুদান সফলভাবে শিটে যুক্ত হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // খ) নতুন খরচ যোগ করা (Col H: SL, Col I: Date, Col J: Spender, Col K: Desc, Col L: Per kg, Col M: KG/Box, Col N: Amount)
    if (body.action === "addExpense") {
      var targetExpRow = -1;
      for (var r = 3; r < data.length; r++) {
        var spender = data[r][9] ? String(data[r][9]).trim() : "";
        var desc = data[r][10] ? String(data[r][10]).trim() : "";
        var amt = cleanNumber(data[r][13]);
        if (!spender && !desc && amt === 0) {
          targetExpRow = r + 1;
          break;
        }
      }
      if (targetExpRow === -1) {
        targetExpRow = data.length + 1;
      }

      var nextExpSL = targetExpRow - 3;
      sheet.getRange(targetExpRow, 8).setValue(nextExpSL);
      sheet.getRange(targetExpRow, 9).setValue(body.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"));
      
      var spenderVal = body.spender || "Rejaul";
      try {
        sheet.getRange(targetExpRow, 10).setValue(spenderVal);
      } catch (errSpender) {
        try {
          sheet.getRange(targetExpRow, 10).clearDataValidations().setValue(spenderVal);
        } catch (e4) {}
      }

      sheet.getRange(targetExpRow, 11).setValue(body.description || "খরচ");
      sheet.getRange(targetExpRow, 12).setValue(cleanNumber(body.perKg));
      sheet.getRange(targetExpRow, 13).setValue(cleanNumber(body.kgBox));
      sheet.getRange(targetExpRow, 14).setValue(cleanNumber(body.amount));

      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নতুন খরচ সফলভাবে শিটে যুক্ত হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // গ) তহবিল স্থানান্তর রেকর্ড করা (কোনো আলাদা ট্যাব ছাড়াই সরাসরি সক্রিয় উদ্যোগের Deposit টেবিলে এন্ট্রি)
    if (body.action === "transferFund") {
      var from = String(body.from || "").trim();
      var to = String(body.to || "").trim();
      var amt = Math.abs(cleanNumber(body.amount));
      var dateStr = body.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
      var methodVal = normalizeMethod(body.method || "Cash");

      if (!from || !to || amt <= 0 || from.toLowerCase() === to.toLowerCase()) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "স্থানান্তরের তথ্য সঠিক নয়! প্রদানকারী ও গ্রহণকারী একই বা টাকার পরিমাণ শূন্য হতে পারবে না।"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // সক্রিয় শিটের জমার তালিকায় (Deposit Table: Col A-F) ১টি পরিষ্কার এন্ট্রি যোগ করা:
      // Col A (SL): পরবর্তী ক্রমিক
      // Col B (Date): তারিখ
      // Col C (Donator Person): [from] (Transfer) -> যেমন: Rejaul (Transfer)
      // Col D (Payment Method): Cash / Bkash / Nagad / Bank
      // Col E (Receiver Person): [to] -> যেমন: Arman
      // Col F (Amount): amt -> যেমন: 2000
      var targetTabName = (body.tab) ? String(body.tab).trim() : (configs.ACTIVE_TAB || "");
      var targetSheet = targetTabName ? ss.getSheetByName(targetTabName) : null;
      if (!targetSheet) {
        targetSheet = ss.getActiveSheet() || ss.getSheets()[0];
      }
      var tData = targetSheet.getDataRange().getValues();

      // প্রথম খালি রো খোঁজা
      var targetRow = -1;
      for (var r = 3; r < tData.length; r++) {
        var donorVal = tData[r][2] ? String(tData[r][2]).trim() : "";
        var amtVal = cleanNumber(tData[r][5]);
        if (!donorVal && amtVal === 0) {
          targetRow = r + 1;
          break;
        }
      }
      if (targetRow === -1) {
        targetRow = tData.length + 1;
      }
      var nextSL = targetRow - 3;

      targetSheet.getRange(targetRow, 1).setValue(nextSL);
      targetSheet.getRange(targetRow, 2).setValue(dateStr);
      
      // Col C: দাতার ঘরে প্রদানকারীর নাম + (Transfer)
      targetSheet.getRange(targetRow, 3).setValue(from + " (Transfer)");

      // Col D: পেমেন্ট মাধ্যম
      try { 
        targetSheet.getRange(targetRow, 4).setValue(methodVal); 
      } catch(eM) {
        try { targetSheet.getRange(targetRow, 4).clearDataValidations().setValue(methodVal); } catch(eM2) {}
      }

      // Col E: রিসিভারের ঘরে গ্রহণকারীর নাম
      try { 
        targetSheet.getRange(targetRow, 5).setValue(to); 
      } catch(eR) {
        try { targetSheet.getRange(targetRow, 5).clearDataValidations().setValue(to); } catch(eR2) {}
      }

      // Col F: টাকার পরিমাণ
      targetSheet.getRange(targetRow, 6).setValue(amt);

      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: from + " থেকে " + to + "-কে ৳" + amt + " (" + methodVal + ") স্থানান্তর সফলভাবে শিটে যুক্ত হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ঘ) নোটিশ আপডেট করা (সরাসরি সেন্ট্রাল Config ট্যাবে সেভ হবে)
    if (body.action === "updateNotice") {
      var noticeText = String(body.text || "").trim();
      var noticeVis = (body.visible !== false && String(body.visible) !== "false") ? "true" : "false";

      // সেন্ট্রাল Config শিটে আপডেট করা
      setStoredConfig(ss, "NOTICE_TEXT", noticeText);
      setStoredConfig(ss, "NOTICE_VISIBLE", noticeVis);

      // পুরানো Notice ট্যাব থাকলে তা ডিলিট করে দেওয়া যাতে অপ্রয়োজনীয় ট্যাব না থাকে
      try {
        var oldNoticeSheet = ss.getSheetByName("Notice");
        if (oldNoticeSheet) {
          ss.deleteSheet(oldNoticeSheet);
        }
      } catch (errDelNotice) {}

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নোটিশ সফলভাবে Config ট্যাবে আপডেট হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ঙ) জমা এন্ট্রি আপডেট করা (Edit Deposit)
    if (body.action === "editDeposit") {
      var slToFind = cleanNumber(body.id || body.sl);
      var editRow = -1;

      // ১. ক্রমিক নম্বর (SL) দিয়ে Col A তে খোঁজা
      if (slToFind > 0) {
        for (var r = 3; r < data.length; r++) {
          if (cleanNumber(data[r][0]) === slToFind) {
            editRow = r + 1;
            break;
          }
        }
      }

      // ২. ফলব্যাক: পুরানো দাতার নাম অথবা বর্তমান নাম দিয়ে খোঁজা
      if (editRow === -1 && (body.oldDonor || body.donor)) {
        var matchDonor = String(body.oldDonor || body.donor).trim().toLowerCase();
        for (var r = 3; r < data.length; r++) {
          var rowDonor = String(data[r][2] || "").trim().toLowerCase();
          if (rowDonor && rowDonor === matchDonor) {
            editRow = r + 1;
            break;
          }
        }
      }

      // ৩. ফলব্যাক: স্বাভাবিক রো ইনডেক্স চেক (Header 3 rows, so row = sl + 3)
      if (editRow === -1 && slToFind > 0 && (slToFind + 3) <= data.length) {
        var candRow = slToFind + 3;
        if (data[candRow - 1] && (data[candRow - 1][2] || cleanNumber(data[candRow - 1][5]) > 0)) {
          editRow = candRow;
        }
      }

      if (editRow !== -1) {
        // Col A: SL নিশ্চিত করা (যদি খালি থাকে)
        if (!cleanNumber(sheet.getRange(editRow, 1).getValue()) && slToFind > 0) {
          sheet.getRange(editRow, 1).setValue(slToFind);
        }
        // Col B: Date
        if (body.date) {
          sheet.getRange(editRow, 2).setValue(body.date);
        }
        // Col C: Donor Name
        if (body.donor !== undefined) {
          sheet.getRange(editRow, 3).setValue(body.donor);
        }
        // Col D: Payment Method
        if (body.method !== undefined) {
          var mVal = normalizeMethod(body.method);
          try { 
            sheet.getRange(editRow, 4).setValue(mVal); 
          } catch(e) {
            try { 
              sheet.getRange(editRow, 4).clearDataValidations().setValue(mVal); 
            } catch(e2) {}
          }
        }
        // Col E: Receiver
        if (body.receiver !== undefined) {
          var rVal = String(body.receiver).trim();
          try { 
            sheet.getRange(editRow, 5).setValue(rVal); 
          } catch(e) {
            try { 
              sheet.getRange(editRow, 5).clearDataValidations().setValue(rVal); 
            } catch(e3) {}
          }
        }
        // Col F: Amount (টাকা ১০০% নিশ্চিতভাবে সেভ হবে)
        if (body.amount !== undefined) {
          sheet.getRange(editRow, 6).setValue(cleanNumber(body.amount));
        }

        clearScriptCache();

        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          message: "জমা সফলভাবে শিটে আপডেট হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "সংশ্লিষ্ট জমা ক্রমিক (SL " + slToFind + ") খুঁজে পাওয়া যায়নি!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // চ) খরচ এন্ট্রি আপডেট করা (Edit Expense)
    if (body.action === "editExpense") {
      var expSlToFind = cleanNumber(body.id || body.sl);
      var editExpRow = -1;

      // ১. ক্রমিক নম্বর (SL) দিয়ে Col H তে খোঁজা
      if (expSlToFind > 0) {
        for (var r = 3; r < data.length; r++) {
          if (cleanNumber(data[r][7]) === expSlToFind) {
            editExpRow = r + 1;
            break;
          }
        }
      }

      // ২. ফলব্যাক: পুরানো খরচের বিবরণ দিয়ে খোঁজা
      if (editExpRow === -1 && (body.oldDesc || body.description)) {
        var matchDesc = String(body.oldDesc || body.description).trim().toLowerCase();
        for (var r = 3; r < data.length; r++) {
          var rowDesc = String(data[r][10] || "").trim().toLowerCase();
          if (rowDesc && rowDesc === matchDesc) {
            editExpRow = r + 1;
            break;
          }
        }
      }

      // ৩. ফলব্যাক: স্বাভাবিক রো ইনডেক্স চেক
      if (editExpRow === -1 && expSlToFind > 0 && (expSlToFind + 3) <= data.length) {
        var candExpRow = expSlToFind + 3;
        if (data[candExpRow - 1] && (data[candExpRow - 1][10] || cleanNumber(data[candExpRow - 1][13]) > 0)) {
          editExpRow = candExpRow;
        }
      }

      if (editExpRow !== -1) {
        // Col H: SL নিশ্চিত করা
        if (!cleanNumber(sheet.getRange(editExpRow, 8).getValue()) && expSlToFind > 0) {
          sheet.getRange(editExpRow, 8).setValue(expSlToFind);
        }
        // Col I: Date
        if (body.date) {
          sheet.getRange(editExpRow, 9).setValue(body.date);
        }
        // Col J: Spender
        if (body.spender) {
          try { 
            sheet.getRange(editExpRow, 10).setValue(body.spender); 
          } catch(e) {
            try { 
              sheet.getRange(editExpRow, 10).clearDataValidations().setValue(body.spender); 
            } catch(e4) {}
          }
        }
        // Col K: Description
        if (body.description) {
          sheet.getRange(editExpRow, 11).setValue(body.description);
        }
        // Col L: Per kg
        if (body.perKg !== undefined) {
          sheet.getRange(editExpRow, 12).setValue(cleanNumber(body.perKg));
        }
        // Col M: KG/Box
        if (body.kgBox !== undefined) {
          sheet.getRange(editExpRow, 13).setValue(cleanNumber(body.kgBox));
        }
        // Col N: Amount
        if (body.amount !== undefined) {
          sheet.getRange(editExpRow, 14).setValue(cleanNumber(body.amount));
        }

        clearScriptCache();

        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          message: "খরচ সফলভাবে শিটে আপডেট হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "খরচের ক্রমিক (SL " + expSlToFind + ") খুঁজে পাওয়া যায়নি!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // চ) বন্টন তালিকা যোগ করা (Col X=24: SL, Col Y=25: Name, Col Z=26: Address, Col AA=27: Item)
    if (body.action === "addDistribution") {
      var dName = String(body.name || "").trim();
      var dAddress = String(body.address || "").trim();
      var dItem = String(body.item || "প্যাকেজ").trim();

      if (!dName) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "প্রাপকের নাম আবশ্যক!"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // Row 3 (Index 2)-এ হেডার না থাকলে স্বয়ংক্রিয়ভাবে বসিয়ে দেওয়া
      var headerCell = sheet.getRange(3, 25).getValue();
      if (!headerCell) {
        sheet.getRange(3, 24, 1, 4).setValues([["SL", "Beneficiary Name", "Address", "Item"]]);
      }

      // Row 4 (Index 3) থেকে প্রথম খালি রো খোঁজা
      var targetRow = -1;
      for (var r = 3; r < data.length; r++) {
        var nameVal = data[r][24] ? String(data[r][24]).trim() : "";
        if (!nameVal) {
          targetRow = r + 1;
          break;
        }
      }
      if (targetRow === -1) {
        targetRow = Math.max(4, data.length + 1);
      }
      var nextSL = targetRow - 3;

      sheet.getRange(targetRow, 24).setValue(nextSL);
      sheet.getRange(targetRow, 25).setValue(dName);
      sheet.getRange(targetRow, 26).setValue(dAddress);
      sheet.getRange(targetRow, 27).setValue(dItem);

      styleDistributionTable(sheet, targetRow);
      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        id: nextSL,
        message: "বন্টন তালিকা শিটে যোগ হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ছ) বন্টন তালিকা সংশোধন করা (Edit Distribution)
    if (body.action === "editDistribution") {
      var slToFind = cleanNumber(body.id);
      var oldName = body.oldName ? String(body.oldName).trim() : "";
      var editRow = -1;

      if (slToFind > 0) {
        for (var r = 3; r < data.length; r++) {
          var rowName = data[r][24] ? String(data[r][24]).trim() : "";
          var rowSL = cleanNumber(data[r][23]);
          if (rowName && (rowSL === slToFind || (r - 2) === slToFind)) {
            editRow = r + 1;
            break;
          }
        }
      }

      if (editRow === -1 && oldName) {
        for (var r = 3; r < data.length; r++) {
          var rowName = data[r][24] ? String(data[r][24]).trim() : "";
          if (rowName === oldName) {
            editRow = r + 1;
            break;
          }
        }
      }

      if (editRow !== -1) {
        if (body.name) sheet.getRange(editRow, 25).setValue(String(body.name).trim());
        if (body.address !== undefined) sheet.getRange(editRow, 26).setValue(String(body.address).trim());
        if (body.item) sheet.getRange(editRow, 27).setValue(String(body.item).trim());

        styleDistributionTable(sheet, editRow);
        clearScriptCache();
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          message: "বন্টন তালিকা সফলভাবে আপডেট হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "বন্টন এন্ট্রি খুঁজে পাওয়া যায়নি!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // জ) বন্টন তালিকা থেকে মুছে ফেলা (Delete Distribution)
    if (body.action === "deleteDistribution") {
      var delSL = cleanNumber(body.id);
      var delOldName = body.oldName ? String(body.oldName).trim() : "";
      var delRow = -1;

      if (delSL > 0) {
        for (var r = 3; r < data.length; r++) {
          var rowName = data[r][24] ? String(data[r][24]).trim() : "";
          var rowSL = cleanNumber(data[r][23]);
          if (rowName && (rowSL === delSL || (r - 2) === delSL)) {
            delRow = r + 1;
            break;
          }
        }
      }
      if (delRow === -1 && delOldName) {
        for (var r = 3; r < data.length; r++) {
          var rowName = data[r][24] ? String(data[r][24]).trim() : "";
          if (rowName === delOldName) {
            delRow = r + 1;
            break;
          }
        }
      }

      if (delRow !== -1) {
        // রো মুছে ফেলার পর নিচের সব ডাটা উপরে তুলে আনা এবং SL নতুন করে ১, ২, ৩... সাজানো
        var lastDistCheck = Math.max(sheet.getLastRow(), delRow);
        var remainRows = [];
        for (var r = 3; r < lastDistCheck; r++) {
          if ((r + 1) === delRow) continue;
          var rName = sheet.getRange(r + 1, 25).getValue();
          var rAddr = sheet.getRange(r + 1, 26).getValue();
          var rItem = sheet.getRange(r + 1, 27).getValue();
          if (String(rName || "").trim() !== "") {
            remainRows.push([remainRows.length + 1, rName, rAddr, rItem]);
          }
        }

        // Row 4 থেকে পুরোনো অংশ পরিষ্কার করে নতুন সাজানো ডাটা বসানো
        var clearCount = Math.max(1, lastDistCheck - 3);
        sheet.getRange(4, 24, clearCount, 4).clearContent();
        if (remainRows.length > 0) {
          sheet.getRange(4, 24, remainRows.length, 4).setValues(remainRows);
        }

        styleDistributionTable(sheet);
        clearScriptCache();
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          message: "বন্টন এন্ট্রি মুছে ফেলা হয়েছে এবং ক্রমিক সমন্বয় করা হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "মুছে ফেলার জন্য এন্ট্রি খুঁজে পাওয়া যায়নি!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ঝ) উদ্যোগ ও গ্যালারি সংরক্ষণ (Save / Update Initiative + Google Drive Photo Upload)
    if (body.action === "saveInitiative") {
      var initSheet = getOrCreateInitiativesSheet(ss);
      var initId = body.id ? String(body.id).trim() : ("init_" + new Date().getTime());
      var rawPhotos = Array.isArray(body.photos) ? body.photos : [];
      var savedPhotos = [];
      var driveFolder = null;

      for (var pIdx = 0; pIdx < rawPhotos.length; pIdx++) {
        var pItem = rawPhotos[pIdx];
        var pSrc = (typeof pItem === "string") ? pItem : (pItem && pItem.src ? String(pItem.src) : "");
        var pTitle = (pItem && typeof pItem === "object" && pItem.title) ? String(pItem.title).trim() : "";
        var pFileId = (pItem && typeof pItem === "object" && pItem.fileId) ? String(pItem.fileId).trim() : "";

        if (!pSrc) continue;
        if (pSrc.indexOf("data:image/") === 0) {
          if (!driveFolder) driveFolder = getOrCreateInitiativesDriveFolder();
          var uploaded = uploadBase64PhotoToDrive(driveFolder, pSrc, initId + "_" + (pIdx + 1) + ".jpg");
          if (uploaded && uploaded.src) {
            savedPhotos.push({ src: uploaded.src, fileId: uploaded.fileId, title: pTitle });
          }
        } else {
          savedPhotos.push({ src: pSrc, fileId: pFileId, title: pTitle });
        }
      }

      var rowValues = [
        initId,
        String(body.title || "").trim(),
        String(body.date || "").trim(),
        String(body.status || "completed").trim(),
        String(body.raised || "").trim(),
        String(body.expense || "").trim(),
        String(body.fund || "").trim(),
        String(body.families || "").trim(),
        String(body.beneficiaryUnit || "জন").trim(),
        String(body.desc || "").trim(),
        JSON.stringify(savedPhotos)
      ];

      var initData = initSheet.getDataRange().getValues();
      var foundRow = -1;
      for (var ir = 1; ir < initData.length; ir++) {
        if (String(initData[ir][0] || "").trim() === initId) {
          foundRow = ir + 1;
          break;
        }
      }

      if (foundRow !== -1) {
        initSheet.getRange(foundRow, 1, 1, 11).setValues([rowValues]);
      } else {
        // নতুন উদ্যোগ সবার উপরে (Row 2) অথবা শেষে যোগ করুন — এখানে Row 2-এ ইনসার্ট করে নতুনটা সবার আগে রাখা হলো
        initSheet.insertRowBefore(2);
        initSheet.getRange(2, 1, 1, 11).setValues([rowValues]);
      }

      clearScriptCache();
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        initiative: {
          id: rowValues[0],
          title: rowValues[1],
          date: rowValues[2],
          status: rowValues[3],
          raised: rowValues[4],
          expense: rowValues[5],
          fund: rowValues[6],
          families: rowValues[7],
          beneficiaryUnit: rowValues[8],
          desc: rowValues[9],
          photos: savedPhotos
        },
        message: "উদ্যোগ ও ছবিগুলো Google Drive ও Google Sheet-এ সেভ হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ঞ) উদ্যোগ ও তার ড্রাইভ ফাইল মুছে ফেলা (Delete Initiative)
    if (body.action === "deleteInitiative") {
      var delInitId = String(body.id || "").trim();
      var initSheetDel = ss.getSheetByName("Initiatives");
      if (initSheetDel && delInitId) {
        var delData = initSheetDel.getDataRange().getValues();
        for (var dr = 1; dr < delData.length; dr++) {
          if (String(delData[dr][0] || "").trim() === delInitId) {
            try {
              var oldPhotos = JSON.parse(String(delData[dr][10] || "[]"));
              if (Array.isArray(oldPhotos)) {
                for (var op = 0; op < oldPhotos.length; op++) {
                  if (oldPhotos[op] && oldPhotos[op].fileId) {
                    try { DriveApp.getFileById(oldPhotos[op].fileId).setTrashed(true); } catch (errTrash) {}
                  }
                }
              }
            } catch (errParseDel) {}
            initSheetDel.deleteRow(dr + 1);
            clearScriptCache();
            return ContentService.createTextOutput(JSON.stringify({
              status: "success",
              message: "উদ্যোগটি মুছে ফেলা হয়েছে!"
            })).setMimeType(ContentService.MimeType.JSON);
          }
        }
      }
      return ContentService.createTextOutput(JSON.stringify({
        status: "error",
        message: "উদ্যোগটি খুঁজে পাওয়া যায়নি!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: "অজানা অ্যাকশন!"
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// সংখ্যা ক্লিন করার হেল্পার (ইংরেজি ও বাংলা সংখ্যা এবং নেগেটিভ চিহ্ন উভয়ই সাপোর্ট করে)
function cleanNumber(val) {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return val;
  var s = String(val);
  var bengaliDigits = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
  for (var i = 0; i < 10; i++) {
    s = s.split(bengaliDigits[i]).join(String(i));
  }
  var isNegative = (s.indexOf("-") !== -1 || (s.indexOf("(") !== -1 && s.indexOf(")") !== -1));
  var cleaned = s.replace(/[^0-9.]+/g, "");
  var num = parseFloat(cleaned);
  if (isNaN(num)) return 0;
  return isNegative ? -num : num;
}

// পেমেন্ট মাধ্যম নরমালাইজ করার হেল্পার (গুগল শিটের ড্রপডাউন ডাটা ভ্যালিডেশনের সাথে মিল রেখে)
function normalizeMethod(m) {
  if (!m) return "Bkash";
  var s = String(m).trim().toLowerCase();
  if (s.indexOf("bkash") !== -1 || s.indexOf("বিকাশ") !== -1) return "Bkash";
  if (s.indexOf("nagad") !== -1 || s.indexOf("মোবাইল") !== -1) return "Nagad";
  if (s.indexOf("cash") !== -1 || s.indexOf("হাতে") !== -1 || s === "নগদ") return "Cash";
  if (s.indexOf("bank") !== -1 || s.indexOf("ব্যাংক") !== -1) return "Bank";
  if (s.indexOf("rocket") !== -1 || s.indexOf("রকেট") !== -1) return "Rocket";
  return "Bkash";
}

// ==========================================
// নতুন ভার্সন Deploy না করেই টেস্ট করার হেল্পার ফাংশন
// ==========================================

// ১. শিট থেকে ডাটা পড়ার টেস্ট (উপরে ফাংশন সিলেক্ট করে 'Run' চাপুন)
function testFetchData() {
  var output = doGet();
  var json = JSON.parse(output.getContent());
  Logger.log("=== মোট জমা (ট্রান্সফার ছাড়া) ===");
  Logger.log(json.summary.totalDeposit);
  Logger.log("=== দায়িত্বশীলদের হিসাব ===");
  Logger.log(json.receivers);
  Logger.log("=== জমার তালিকা (প্রথম ৩টি) ===");
  Logger.log(json.deposits.slice(0, 3));
}

// বন্টন তালিকা টেবিল (Col W-AA) সুন্দরভাবে ফরম্যাট ও কালার করার হেল্পার (শুধু যতটুকু ডাটা আছে ততটুকুই কালার হবে)
function styleDistributionTable(sheet, targetRowOpt) {
  try {
    var sheetLast = Math.max(sheet.getLastRow(), 4);
    var colYVals = sheet.getRange(4, 25, sheetLast - 3, 1).getValues();
    var actualDistLastRow = 3;
    for (var idx = 0; idx < colYVals.length; idx++) {
      if (String(colYVals[idx][0] || "").trim() !== "") {
        actualDistLastRow = 4 + idx;
      }
    }
    if (targetRowOpt && targetRowOpt > actualDistLastRow && targetRowOpt >= 4) {
      var checkVal = String(sheet.getRange(targetRowOpt, 25).getValue() || "").trim();
      if (checkVal) actualDistLastRow = targetRowOpt;
    }

    var clearEnd = Math.max(sheet.getMaxRows(), sheetLast, 20);
    // Col W (23) স্পেসার কলাম পরিষ্কার ডিফল্ট রাখা
    sheet.getRange(2, 23, clearEnd - 1, 1)
      .setBackground(null)
      .setBorder(false, false, false, false, false, false);

    // Row 2: Cyan সারসংক্ষেপ হেডার (মূল শিটের Total Deposit Amount-এর সাথে মিল রেখে)
    var r2Label = sheet.getRange(2, 24, 1, 3); // X2:Z2
    try { r2Label.breakApart(); } catch (e) {}
    r2Label.merge()
      .setValue("Total Distribution")
      .setBackground("#00ffff")
      .setFontColor("#000000")
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle")
      .setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);

    var r2Count = sheet.getRange(2, 27); // AA2
    r2Count.setFormula('=COUNTA(Y4:Y)')
      .setNumberFormat('0" পরিবার"')
      .setBackground("#00ffff")
      .setFontColor("#000000")
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle")
      .setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);

    // Row 3: টেবিল হেডার (Soft Coral/Rose, মূল শিটের হেডারের সাথে মিল রেখে)
    var r3Header = sheet.getRange(3, 24, 1, 4); // X3:AA3
    r3Header.setValues([["SL", "Beneficiary Name", "Address", "Item"]])
      .setBackground("#ea9999")
      .setFontColor("#000000")
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle")
      .setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);

    // শুধুমাত্র ডাটা থাকা রো-গুলো (Row 4 থেকে actualDistLastRow পর্যন্ত) কালার ও বর্ডার করা
    var numRows = actualDistLastRow - 3;
    if (numRows > 0) {
      var rowVals = sheet.getRange(4, 25, numRows, 1).getValues();
      for (var i = 0; i < numRows; i++) {
        var rCellRange = sheet.getRange(4 + i, 24, 1, 4);
        var hasVal = String(rowVals[i][0] || "").trim() !== "";
        if (hasVal) {
          var rowBg = (i % 2 === 0) ? "#ffffff" : "#fff2cc";
          rCellRange.setBackground(rowBg)
            .setFontColor("#000000")
            .setFontWeight("normal")
            .setVerticalAlignment("middle")
            .setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
          sheet.getRange(4 + i, 24).setHorizontalAlignment("center");
          sheet.getRange(4 + i, 25, 1, 2).setHorizontalAlignment("left");
          sheet.getRange(4 + i, 27).setHorizontalAlignment("center").setFontWeight("bold");
        } else {
          rCellRange.setBackground(null)
            .setBorder(false, false, false, false, false, false);
        }
      }
    }

    // নিচের খালি রো-গুলো পরিষ্কার ডিফল্ট ও বর্ডারমুক্ত রাখা (শুধু হেডিং থাকবে যতক্ষণ না ডাটা যোগ হয়)
    var emptyStart = actualDistLastRow + 1;
    if (clearEnd >= emptyStart) {
      sheet.getRange(emptyStart, 24, clearEnd - emptyStart + 1, 4)
        .setBackground(null)
        .setBorder(false, false, false, false, false, false);
    }

    // কলামের প্রস্থ ঠিক করা
    sheet.setColumnWidth(23, 25);  // W spacer
    sheet.setColumnWidth(24, 48);  // X SL
    sheet.setColumnWidth(25, 165); // Y Beneficiary Name
    sheet.setColumnWidth(26, 155); // Z Address
    sheet.setColumnWidth(27, 130); // AA Item
  } catch (errStyle) {}
}

// নতুন উদ্যোগের ট্যাব তৈরি হলে পুরো শিটটি সুন্দরভাবে ডিজাইন করা
function styleNewInitiativeSheet(sheet) {
  try {
    // Row 2 Totals Styling
    sheet.getRange(2, 2, 1, 4).merge().setBackground("#00ffff").setFontColor("#000000").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(2, 6).setBackground("#00ffff").setFontColor("#000000").setFontWeight("bold").setNumberFormat("৳#,##0.00").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(2, 11, 1, 3).merge().setBackground("#00ffff").setFontColor("#000000").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(2, 14).setBackground("#00ffff").setFontColor("#000000").setFontWeight("bold").setNumberFormat("৳#,##0.00").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);

    // Row 3 Headers
    sheet.getRange(3, 1, 1, 6).setBackground("#ea9999").setFontColor("#000000").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(3, 8, 1, 7).setBackground("#ea9999").setFontColor("#000000").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(3, 18, 1, 5).setBackground("#ea9999").setFontColor("#000000").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);

    // Receivers rows 4-7
    sheet.getRange(4, 18, 4, 5).setFontColor("#000000").setBorder(true, true, true, true, true, true, "#000000", SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(4, 20, 4, 3).setNumberFormat("৳#,##0.00");

    // Distribution table styling
    styleDistributionTable(sheet, 15);

    // ফাঁকা গ্যাপ কলাম (Col O-P = 15-16) স্বয়ংক্রিয়ভাবে লুকিয়ে রাখুন, Col Q দৃশ্যমান থাকবে
    sheet.hideColumns(15, 2);
  } catch (errNewStyle) {}
}

// বর্তমান সক্রিয় শিটের বন্টন টেবিল (Col W-AA) ১ ক্লিকে সুন্দর ফরম্যাট ও ক্রমিক (1,2,3...) ঠিক করার ফাংশন (Apps Script থেকে Run দিন)
function formatCurrentSheetDesign() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var configs = getAllConfigs(ss);
  var sheet = configs.ACTIVE_TAB ? ss.getSheetByName(configs.ACTIVE_TAB) : ss.getActiveSheet();
  if (!sheet) sheet = ss.getSheets()[0];

  var lastR = Math.max(sheet.getLastRow(), 4);
  if (lastR >= 4) {
    var vals = sheet.getRange(4, 24, lastR - 3, 4).getValues();
    var compacted = [];
    for (var i = 0; i < vals.length; i++) {
      if (String(vals[i][1] || "").trim() !== "") {
        compacted.push([compacted.length + 1, vals[i][1], vals[i][2], vals[i][3]]);
      }
    }
    sheet.getRange(4, 24, lastR - 3, 4).clearContent();
    if (compacted.length > 0) {
      sheet.getRange(4, 24, compacted.length, 4).setValues(compacted);
    }
  }

  styleDistributionTable(sheet);
  clearScriptCache();
  Logger.log("Formatted and compacted distribution table on sheet: " + sheet.getName());
}

function getOrCreateInitiativesSheet(ss) {
  var sh = ss.getSheetByName("Initiatives");
  if (!sh) {
    sh = ss.insertSheet("Initiatives", ss.getNumSheets());
    sh.getRange(1, 1, 1, 11).setValues([["ID", "Title", "Date", "Status", "Raised", "Expense", "Fund", "Families", "Unit", "Desc", "PhotosJSON"]]);
    sh.getRange(1, 1, 1, 11).setFontWeight("bold").setBackground("#d1fae5");
  }
  return sh;
}

function getInitiativesList(ss) {
  try {
    var sh = ss.getSheetByName("Initiatives");
    if (!sh || sh.getLastRow() < 2) return [];
    var rows = sh.getDataRange().getValues();
    var list = [];
    for (var i = 1; i < rows.length; i++) {
      var id = String(rows[i][0] || "").trim();
      var title = String(rows[i][1] || "").trim();
      if (!id && !title) continue;
      var photos = [];
      try {
        var parsed = JSON.parse(String(rows[i][10] || "[]"));
        if (Array.isArray(parsed)) photos = parsed;
      } catch (e) {}
      list.push({
        id: id || ("init_" + i),
        title: title,
        date: String(rows[i][2] || "").trim(),
        status: String(rows[i][3] || "completed").trim(),
        raised: String(rows[i][4] || "").trim(),
        expense: String(rows[i][5] || "").trim(),
        fund: String(rows[i][6] || "").trim(),
        families: String(rows[i][7] || "").trim(),
        beneficiaryUnit: String(rows[i][8] || "জন").trim(),
        desc: String(rows[i][9] || "").trim(),
        photos: photos
      });
    }
    return list;
  } catch (e) {
    return [];
  }
}

function getOrCreateInitiativesDriveFolder() {
  var folderName = "BMF_Initiatives_Photos";
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return folder;
}

function uploadBase64PhotoToDrive(folder, dataUrl, fileName) {
  try {
    var parts = dataUrl.split(",");
    if (parts.length < 2) return null;
    var mimeMatch = parts[0].match(/data:([^;]+);/);
    var mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    var bytes = Utilities.base64Decode(parts[1]);
    var blob = Utilities.newBlob(bytes, mimeType, fileName || ("photo_" + new Date().getTime() + ".jpg"));
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var fid = file.getId();
    return {
      fileId: fid,
      src: "https://lh3.googleusercontent.com/d/" + fid + "=w1200"
    };
  } catch (e) {
    return null;
  }
}

// ২. তহবিল স্থানান্তর টেস্ট
function testTransferSimulation() {
  var fakeEvent = {
    postData: {
      contents: JSON.stringify({
        action: "transferFund",
        pin: "2026",
        from: "Rejaul",
        to: "Arman",
        amount: 10,
        method: "Cash",
        note: "টেস্ট স্থানান্তর"
      })
    }
  };
  var res = doPost(fakeEvent);
  Logger.log("ফলাফল: " + res.getContent());
}
