/**
 * Google Apps Script for "বাঁশগাড়ি মানবতার ফেরিওয়ালা" Sheet to Web Dashboard
 * 
 * কিভাবে সেটআপ করবেন:
 * ১. আপনার Google Sheet ওপেন করুন।
 * ২. মেনু থেকে Extensions -> Apps Script এ ক্লিক করুন।
 * ৩. কোড এডিটরে থাকা আগের সব কোড মুছে দিয়ে নিচের পুরো কোডটি পেস্ট করুন।
 * ৪. উপরে 'Save' (💾) আইকনে ক্লিক করুন।
 * ৫. ডানদিকের উপরে 'Deploy' -> 'New deployment' এ ক্লিক করুন।
 * ৬. Select type (গিয়ার আইকন) থেকে 'Web app' সিলেক্ট করুন।
 * ৭. 'Description' এ লিখুন: "Bashgari Manobotar Dewal API"
 * ৮. 'Execute as' রাখুন: "Me"
 * ৯. 'Who has access' অবশ্যই রাখুন: "Anyone"
 * ১০. 'Deploy' বাটনে চাপ দিন এবং প্রয়োজনে অনুমতি (Authorize access) দিন।
 * ১১. যে "Web app URL" পাবেন, সেটি ওয়েবসাইটের শিট সেটিংসে দিয়ে দিন।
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

// ১. ডাটা পড়ার ফাংশন (Read-Only API)
function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var configs = getAllConfigs(ss);
    
    // উদ্যোগ / শিট ট্যাব নির্বাচন:
    // প্যারামিটারে tab=শিট_নাম দিলে সেই শিট পড়বে, না দিলে Config-এ থাকা ACTIVE_TAB পড়বে, তাও না থাকলে অ্যাক্টিভ শিট
    var targetTabName = (e && e.parameter && e.parameter.tab) ? e.parameter.tab.trim() : (configs.ACTIVE_TAB || "");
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
        text: configs.NOTICE_TEXT || "📢 স্বাগতম! বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের আয় ও ব্যয়ের স্বচ্ছ হিসাব বিবরণী।",
        visible: (configs.NOTICE_VISIBLE !== "false")
      },
      deposits: [],
      expenses: [],
      receivers: [],
      transfers: []
    };
    
    // রো ৩ (Header row) পরীক্ষা করে কলাম শনাক্ত করা:
    var headerRow = (data.length > 2) ? data[2] : [];
    var hasMethodCol = false;
    for (var c = 0; c < headerRow.length; c++) {
      var hText = String(headerRow[c] || "").toLowerCase();
      if (hText.indexOf("method") !== -1 || hText.indexOf("payment") !== -1 || hText.indexOf("মাধ্যম") !== -1) {
        hasMethodCol = true;
        break;
      }
    }

    // ১. Deposits এক্সট্রাক্ট করা:
    // নতুন লেআউট (যেমন Ramadan 2027): A=SL, B=Date, C=Donor, D=Method, E=Receiver, F=Amount
    // পুরানো লেআউট (যেমন ডোনেশন ২০২৫): A=SL, B=Date, C=Donor, D=Receiver, E=Amount
    for (var r = 3; r < data.length; r++) {
      var sl = data[r][0];
      var dateVal = data[r][1];
      var donor = data[r][2] ? String(data[r][2]).trim() : "";
      var method = "Bkash";
      var receiver = "";
      var amount = 0;

      if (hasMethodCol) {
        method = data[r][3] ? String(data[r][3]).trim() : "Bkash";
        receiver = data[r][4] ? String(data[r][4]).trim() : "";
        amount = cleanNumber(data[r][5]);
      } else {
        receiver = data[r][3] ? String(data[r][3]).trim() : "";
        amount = cleanNumber(data[r][4]);
      }
      
      var formattedDate = "";
      if (dateVal instanceof Date) {
        formattedDate = Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (dateVal) {
        formattedDate = String(dateVal).trim();
      }

      if (donor || receiver || amount > 0) {
        result.deposits.push({
          id: cleanNumber(sl) || (result.deposits.length + 1),
          date: formattedDate,
          donor: donor || "অজ্ঞাত",
          method: method || "Bkash",
          receiver: receiver || "Rejaul",
          amount: amount
        });
      }
    }
    
    // ২. Details of total Cost / Expenses এক্সট্রাক্ট করা:
    for (var r = 3; r < data.length; r++) {
      var expSL = 0;
      var expDateVal = "";
      var spender = "";
      var description = "";
      var perKg = 0;
      var kgBox = 0;
      var costAmount = 0;

      if (hasMethodCol) {
        expSL = data[r][7];
        expDateVal = data[r][8];
        spender = data[r][9] ? String(data[r][9]).trim() : "";
        description = data[r][10] ? String(data[r][10]).trim() : "";
        perKg = cleanNumber(data[r][11]);
        kgBox = cleanNumber(data[r][12]);
        costAmount = cleanNumber(data[r][13]);
      } else {
        expSL = data[r][6];
        expDateVal = data[r][7];
        spender = data[r][8] ? String(data[r][8]).trim() : "";
        description = data[r][9] ? String(data[r][9]).trim() : "";
        perKg = cleanNumber(data[r][10]);
        kgBox = cleanNumber(data[r][11]);
        costAmount = cleanNumber(data[r][12]);
      }
      
      var formattedExpDate = "";
      if (expDateVal instanceof Date) {
        formattedExpDate = Utilities.formatDate(expDateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (expDateVal) {
        formattedExpDate = String(expDateVal).trim();
      }
      
      if (spender || description || costAmount > 0) {
        result.expenses.push({
          id: cleanNumber(expSL) || (result.expenses.length + 1),
          date: formattedExpDate,
          spender: spender || "Rejaul",
          description: description || "খরচের বিবরণ নেই",
          perKg: perKg,
          kgBox: kgBox,
          amount: costAmount
        });
      }
    }
    
    // ৩. Total Donation Receiver এক্সট্রাক্ট করা:
    // শিটের হেডার থেকে "Received Person" বা "Person" কলাম খুঁজে বের করে নির্ভুলভাবে পড়া
    var receiverStartCol = -1;
    for (var c = 12; c < headerRow.length; c++) {
      var hTitle = String(headerRow[c] || "").toLowerCase();
      if (hTitle.indexOf("received person") !== -1 || hTitle.indexOf("person") !== -1) {
        receiverStartCol = c;
        break;
      }
    }
    if (receiverStartCol === -1) {
      receiverStartCol = hasMethodCol ? 18 : 15;
    }

    for (var r = 3; r < data.length; r++) {
      var rName = data[r][receiverStartCol] ? String(data[r][receiverStartCol]).trim() : "";
      var rReceived = cleanNumber(data[r][receiverStartCol + 1]);
      var rExpense = cleanNumber(data[r][receiverStartCol + 2]);
      var rBalance = cleanNumber(data[r][receiverStartCol + 3]);
      var rSL = data[r][receiverStartCol - 1];
      
      if (rName && rName !== "Received" && rName !== "Received Person") {
        result.receivers.push({
          sl: cleanNumber(rSL) || (result.receivers.length + 1),
          name: rName,
          received: rReceived,
          expense: rExpense,
          balance: (rBalance !== 0 || (rReceived === 0 && rExpense === 0)) ? rBalance : (rReceived - rExpense)
        });
      }
    }

    // Transfers শিট থেকে স্থানান্তরের ইতিহাস এক্সট্রাক্ট করা (যদি থাকে)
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
    
    // যদি কোনো ট্যাবে সামারি রো ২ (Row 2)-এ সরাসরি মোট জমা/খরচ/অবশিষ্ট লেখা থাকে, সেটিও চেক করা:
    var row2 = (data.length > 1) ? data[1] : [];
    var sheetTotalDep = 0;
    var sheetTotalExp = 0;
    var sheetBalance = 0;
    for (var c = 0; c < row2.length; c++) {
      var val = cleanNumber(row2[c]);
      if (val > 0) {
        if (!sheetTotalDep) sheetTotalDep = val;
        else if (!sheetTotalExp && c > 5) sheetTotalExp = val;
        else if (!sheetBalance && c > 10) sheetBalance = val;
      }
    }

    // সামারি ক্যালকুলেশন
    var totalDepositCalc = result.deposits.reduce(function(acc, item) { return acc + item.amount; }, 0);
    var totalExpenseCalc = result.expenses.reduce(function(acc, item) { return acc + item.amount; }, 0);
    
    result.summary.totalDeposit = totalDepositCalc || sheetTotalDep;
    result.summary.totalExpense = totalExpenseCalc || sheetTotalExp;
    result.summary.currentBalance = result.summary.totalDeposit - result.summary.totalExpense;
    
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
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
    var targetTabName = (body.tab) ? String(body.tab).trim() : "";
    var sheet = targetTabName ? ss.getSheetByName(targetTabName) : null;
    if (!sheet) {
      sheet = ss.getActiveSheet() || ss.getSheets()[0];
    }
    var data = sheet.getDataRange().getValues();

    // ক) নতুন অনুদান যোগ করা
    if (body.action === "addDeposit") {
      var targetRow = -1;
      for (var r = 3; r < data.length; r++) {
        if (!data[r][2] && !data[r][5]) {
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
      sheet.getRange(targetRow, 4).setValue(body.method || "Bkash");
      sheet.getRange(targetRow, 5).setValue(body.receiver || "Rejaul");
      sheet.getRange(targetRow, 6).setValue(cleanNumber(body.amount));

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নতুন অনুদান সফলভাবে শিটে যুক্ত হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // খ) নতুন খরচ যোগ করা
    if (body.action === "addExpense") {
      var targetExpRow = -1;
      for (var r = 3; r < data.length; r++) {
        if (!data[r][9] && !data[r][10] && !data[r][13]) {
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
      sheet.getRange(targetExpRow, 10).setValue(body.spender || "Rejaul");
      sheet.getRange(targetExpRow, 11).setValue(body.description || "খরচ");
      sheet.getRange(targetExpRow, 12).setValue(cleanNumber(body.perKg));
      sheet.getRange(targetExpRow, 13).setValue(cleanNumber(body.kgBox));
      sheet.getRange(targetExpRow, 14).setValue(cleanNumber(body.amount));

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নতুন খরচ সফলভাবে শিটে যুক্ত হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // গ) তহবিল স্থানান্তর রেকর্ড করা (Transfers ট্যাবে)
    if (body.action === "transferFund") {
      var transferSheet = ss.getSheetByName("Transfers");
      if (!transferSheet) {
        transferSheet = ss.insertSheet("Transfers");
        transferSheet.appendRow(["SL", "তারিখ", "প্রদানকারী (From)", "গ্রহণকারী (To)", "টাকার পরিমাণ (Amount ৳)", "বিবরণ / নোট"]);
        transferSheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#dcfce7");
      }

      var nextSL = Math.max(1, transferSheet.getLastRow());
      transferSheet.appendRow([
        nextSL,
        body.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"),
        body.from,
        body.to,
        cleanNumber(body.amount),
        body.note || "তহবিল স্থানান্তর"
      ]);

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "তহবিল স্থানান্তর গুগল শিটের 'Transfers' ট্যাবে রেকর্ড হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // ঘ) নোটিশ আপডেট করা (Notice শিটে)
    if (body.action === "updateNotice") {
      var noticeSheet = ss.getSheetByName("Notice");
      if (!noticeSheet) {
        noticeSheet = ss.insertSheet("Notice");
      }
      noticeSheet.getRange(1, 1).setValue(body.text || "");
      noticeSheet.getRange(1, 2).setValue(body.visible !== false ? "true" : "false");

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        message: "নোটিশ সফলভাবে শিটে আপডেট হয়েছে!"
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

// সংখ্যা ক্লিন করার হেল্পার
function cleanNumber(val) {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return val;
  var cleaned = String(val).replace(/[^0-9.-]+/g, "");
  var num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}
