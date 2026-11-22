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
  NOTICE_TEXT: "📢 স্বাগতম! বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের আয় ও ব্যয়ের স্বচ্ছ হিসাব বিবরণী।",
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
      sheet = ss.getActiveSheet() || ss.getSheets()[0];
    }
    
    var data = sheet.getDataRange().getValues();
    
    var allSheets = ss.getSheets();
    var availableTabs = [];
    for (var i = 0; i < allSheets.length; i++) {
      var sName = allSheets[i].getName();
      if (sName !== "Notice" && sName !== "Transfers" && sName !== "Config") {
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
      noticeText = "📢 স্বাগতম! বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের আয় ও ব্যয়ের স্বচ্ছ হিসাব বিবরণী।";
    }

    var result = {
      status: "success",
      tabName: sheet.getName(),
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
      transfers: []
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

    // ফলব্যাক সমন্বয়: যদি শিটের সেলে ফর্মুলা না থাকে তবে ডিপোজিট ও খরচ থেকে সমন্বয়
    for (var i = 0; i < result.receivers.length; i++) {
      var rec = result.receivers[i];
      var recDepSum = 0;
      var hasAnyDep = false;
      for (var d = 0; d < result.deposits.length; d++) {
        if (result.deposits[d].receiver && result.deposits[d].receiver.toLowerCase() === rec.name.toLowerCase()) {
          recDepSum += result.deposits[d].amount;
          hasAnyDep = true;
        }
      }
      if (rec.received === 0 && hasAnyDep) {
        rec.received = recDepSum;
      }
      rec.balance = rec.received - rec.expense;
    }

    // ৪. Transfers শিট থেকে স্থানান্তরের ইতিহাস এক্সট্রাক্ট করা (যদি থাকে)
    var transferSheet = ss.getSheetByName("Transfers");
    if (transferSheet && transferSheet.getLastRow() > 1) {
      var tData = transferSheet.getDataRange().getValues();
      for (var t = 1; t < tData.length; t++) {
        var tDateVal = tData[t][1];
        var tDateStr = tDateVal instanceof Date ? Utilities.formatDate(tDateVal, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(tDateVal);
        result.transfers.push({
          id: tData[t][0] || t,
          date: tDateStr,
          from: tData[t][2],
          to: tData[t][3],
          amount: cleanNumber(tData[t][4]),
          note: tData[t][5] || "তহবিল স্থানান্তর"
        });
      }
    }
    
    // ৫. সামারি ক্যালকুলেশন (সরাসরি সংগৃহীত ডাটা থেকে নির্ভুল হিসাব)
    var totalDepositCalc = result.deposits.reduce(function(acc, item) { return acc + item.amount; }, 0);
    var totalExpenseCalc = result.expenses.reduce(function(acc, item) { return acc + item.amount; }, 0);
    
    // যদি Row 2-এ শিটের ফর্মুলা ভ্যালু থাকে: Col F=মোট জমা (5), Col N=মোট খরচ (13)
    var sheetRow2 = (data.length > 1) ? data[1] : [];
    var sheetDepRow2 = cleanNumber(sheetRow2[5]);
    var sheetExpRow2 = cleanNumber(sheetRow2[13]);

    result.summary.totalDeposit = totalDepositCalc || sheetDepRow2;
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

// গুগল শিটে কেউ সরাসরি কোনো সেল পরিবর্তন বা এডিট করলে স্বয়ংক্রিয়ভাবে ক্যাশ মুছে যাবে
function onEdit(e) {
  clearScriptCache();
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
        return ContentService.createTextOutput(JSON.stringify({
          status: "success",
          activeTab: tabToSet,
          message: "সক্রিয় উদ্যোগ '" + tabToSet + "' সফলভাবে সেন্ট্রালি সেট হয়েছে!"
        })).setMimeType(ContentService.MimeType.JSON);
      }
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

    // গ) তহবিল স্থানান্তর রেকর্ড করা (সরাসরি সক্রিয় শিটের Deposit টেবিলে এবং Transfers হিস্ট্রি শিটে)
    if (body.action === "transferFund") {
      var from = String(body.from || "").trim();
      var to = String(body.to || "").trim();
      var amt = Math.abs(cleanNumber(body.amount));
      var dateStr = body.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
      var note = body.note ? String(body.note).trim() : "তহবিল হস্তান্তর";

      if (!from || !to || amt <= 0 || from.toLowerCase() === to.toLowerCase()) {
        return ContentService.createTextOutput(JSON.stringify({
          status: "error",
          message: "স্থানান্তরের তথ্য সঠিক নয়! প্রদানকারী ও গ্রহণকারী একই বা টাকার পরিমাণ শূন্য হতে পারবে না।"
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // ১. সক্রিয় শিটের জমার তালিকায় (Deposit Table) ২টি এন্ট্রি যোগ করা:
      // ক) প্রদানকারীর নাম থেকে মাইনাস (Col E: from, Col F: -amt)
      // খ) গ্রহণকারীর নামের সাথে প্লাস (Col E: to, Col F: +amt)
      var targetTabName = (body.tab) ? String(body.tab).trim() : (configs.ACTIVE_TAB || "");
      var targetSheet = targetTabName ? ss.getSheetByName(targetTabName) : null;
      if (!targetSheet) {
        targetSheet = ss.getActiveSheet() || ss.getSheets()[0];
      }
      var tData = targetSheet.getDataRange().getValues();

      // প্রথম খালি রো খোঁজা (প্রদানকারীর জন্য)
      var rowFrom = -1;
      for (var r = 3; r < tData.length; r++) {
        var donorVal = tData[r][2] ? String(tData[r][2]).trim() : "";
        var amtVal = cleanNumber(tData[r][5]);
        if (!donorVal && amtVal === 0) {
          rowFrom = r + 1;
          break;
        }
      }
      if (rowFrom === -1) {
        rowFrom = tData.length + 1;
      }
      var slFrom = rowFrom - 3;

      // প্রদানকারীর এন্ট্রি লিখা (Negative Amount যাতে ওই ব্যক্তির তহবিল থেকে মাইনাস হয়)
      targetSheet.getRange(rowFrom, 1).setValue(slFrom);
      targetSheet.getRange(rowFrom, 2).setValue(dateStr);
      targetSheet.getRange(rowFrom, 3).setValue("হস্তান্তর: " + to + "-কে প্রদান" + (note && note !== "তহবিল হস্তান্তর" ? " (" + note + ")" : ""));
      try { 
        targetSheet.getRange(rowFrom, 4).setValue("Cash"); 
      } catch(eM1) {
        try { targetSheet.getRange(rowFrom, 4).clearDataValidations().setValue("Cash"); } catch(eM2) {}
      }
      try { 
        targetSheet.getRange(rowFrom, 5).setValue(from); 
      } catch(eR1) {
        try { targetSheet.getRange(rowFrom, 5).clearDataValidations().setValue(from); } catch(eR2) {}
      }
      targetSheet.getRange(rowFrom, 6).setValue(-amt);

      // দ্বিতীয় রো (গ্রহণকারীর জন্য)
      var rowTo = rowFrom + 1;
      var slTo = slFrom + 1;

      // গ্রহণকারীর এন্ট্রি লিখা (Positive Amount যাতে ওই ব্যক্তির তহবিলে প্লাস হয়)
      targetSheet.getRange(rowTo, 1).setValue(slTo);
      targetSheet.getRange(rowTo, 2).setValue(dateStr);
      targetSheet.getRange(rowTo, 3).setValue("হস্তান্তর: " + from + " থেকে গ্রহণ" + (note && note !== "তহবিল হস্তান্তর" ? " (" + note + ")" : ""));
      try { 
        targetSheet.getRange(rowTo, 4).setValue("Cash"); 
      } catch(eM3) {
        try { targetSheet.getRange(rowTo, 4).clearDataValidations().setValue("Cash"); } catch(eM4) {}
      }
      try { 
        targetSheet.getRange(rowTo, 5).setValue(to); 
      } catch(eR3) {
        try { targetSheet.getRange(rowTo, 5).clearDataValidations().setValue(to); } catch(eR4) {}
      }
      targetSheet.getRange(rowTo, 6).setValue(amt);

      // ২. পৃথক 'Transfers' লগ শিটেও সুন্দর রেকর্ড রাখা
      var transferSheet = ss.getSheetByName("Transfers");
      if (!transferSheet) {
        transferSheet = ss.insertSheet("Transfers");
        transferSheet.appendRow(["SL", "তারিখ", "প্রদানকারী (From)", "গ্রহণকারী (To)", "টাকার পরিমাণ (Amount ৳)", "বিবরণ / নোট"]);
        transferSheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#dcfce7");
      }
      var nextTransSL = Math.max(1, transferSheet.getLastRow());
      transferSheet.appendRow([
        nextTransSL,
        dateStr,
        from,
        to,
        amt,
        note
      ]);

      clearScriptCache();

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: from + " থেকে " + to + "-কে ৳" + amt + " সফলভাবে স্থানান্তর ও শিটে সমন্বয় করা হয়েছে!"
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
