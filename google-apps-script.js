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

var DEFAULT_ADMIN_PIN = "1234";

// সেন্ট্রাল কনফিগারেশন বা সেটিংস শিট থেকে পিন পড়া
function getStoredPin(ss) {
  try {
    var configSheet = ss.getSheetByName("Config");
    if (!configSheet) {
      configSheet = ss.insertSheet("Config");
      configSheet.appendRow(["Key", "Value"]);
      configSheet.appendRow(["ADMIN_PIN", DEFAULT_ADMIN_PIN]);
      configSheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#e0f2fe");
      return DEFAULT_ADMIN_PIN;
    }
    var data = configSheet.getDataRange().getValues();
    for (var i = 0; i < data.length; i++) {
      if (String(data[i][0]).trim() === "ADMIN_PIN" && data[i][1]) {
        return String(data[i][1]).trim();
      }
    }
    // যদি কী না পাওয়া যায় তবে যোগ করে দেওয়া
    configSheet.appendRow(["ADMIN_PIN", DEFAULT_ADMIN_PIN]);
    return DEFAULT_ADMIN_PIN;
  } catch (e) {
    return DEFAULT_ADMIN_PIN;
  }
}

// সেন্ট্রাল কনফিগারেশন শিটে নতুন পিন সংরক্ষণ
function setStoredPin(ss, newPin) {
  var configSheet = ss.getSheetByName("Config");
  if (!configSheet) {
    configSheet = ss.insertSheet("Config");
    configSheet.appendRow(["Key", "Value"]);
    configSheet.appendRow(["ADMIN_PIN", String(newPin).trim()]);
    configSheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#e0f2fe");
    return true;
  }
  var data = configSheet.getDataRange().getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim() === "ADMIN_PIN") {
      configSheet.getRange(i + 1, 2).setValue(String(newPin).trim());
      return true;
    }
  }
  configSheet.appendRow(["ADMIN_PIN", String(newPin).trim()]);
  return true;
}

// ১. ডাটা পড়ার ফাংশন (Read-Only API)
function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // উদ্যোগ / শিট ট্যাব নির্বাচন:
    // প্যারামিটারে tab=শিট_নাম দিলে সেই শিট পড়বে, না দিলে বর্তমান অ্যাক্টিভ অথবা প্রথম শিট পড়বে
    var targetTabName = (e && e.parameter && e.parameter.tab) ? e.parameter.tab.trim() : "";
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
      adminPin: getStoredPin(ss),
      lastUpdated: new Date().toISOString(),
      summary: {
        totalDeposit: 0,
        totalExpense: 0,
        currentBalance: 0
      },
      notice: {
        text: "📢 স্বাগতম! বাঁশগাড়ি মানবতার ফেরিওয়ালা সংগঠনের আয় ও ব্যয়ের স্বচ্ছ হিসাব বিবরণী।",
        visible: true
      },
      deposits: [],
      expenses: [],
      receivers: [],
      transfers: []
    };

    // Notice শিট থেকে নোটিশ পড়া (যদি থাকে)
    var noticeSheet = ss.getSheetByName("Notice");
    if (noticeSheet && noticeSheet.getLastRow() >= 1) {
      var nText = noticeSheet.getRange(1, 1).getValue();
      var nVis = noticeSheet.getRange(1, 2).getValue();
      if (nText) result.notice.text = String(nText);
      if (nVis !== "") result.notice.visible = (String(nVis).toLowerCase() !== "false");
    }
    
    // Deposits এক্সট্রাক্ট করা:
    // আপনার গুগল শিটের আসল লেআউট:
    // কলাম A (0): SL
    // কলাম B (1): Date
    // কলাম C (2): Donator Person (দাতার নাম)
    // কলাম D (3): Payment Method (পেমেন্ট মাধ্যম - Bkash/Nagad/Cash)
    // কলাম E (4): Receiver Person (সংগ্রহক)
    // কলাম F (5): Amount ৳ (টাকা)
    for (var r = 3; r < data.length; r++) {
      var sl = data[r][0];
      var dateVal = data[r][1];                                      // Column B: Date
      var donor = data[r][2] ? String(data[r][2]).trim() : "";      // Column C: Donator Person
      var method = data[r][3] ? String(data[r][3]).trim() : "Bkash"; // Column D: Payment Method
      var receiver = data[r][4] ? String(data[r][4]).trim() : "";   // Column E: Receiver Person
      var amount = cleanNumber(data[r][5]);                          // Column F: Amount ৳
      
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
    
    // Details of total Cost / Expenses এক্সট্রাক্ট করা:
    // কলাম H (7): SL
    // কলাম I (8): Date
    // কলাম J (9): Spender's Name (খরচকারী)
    // কলাম K (10): Description (বিবরণ)
    // কলাম L (11): Per kg
    // কলাম M (12): KG/Box
    // কলাম N (13): Amount ৳
    for (var r = 3; r < data.length; r++) {
      var expSL = data[r][7];                                         // Column H: SL
      var expDateVal = data[r][8];                                   // Column I: Date
      var spender = data[r][9] ? String(data[r][9]).trim() : "";     // Column J: Spender's Name
      var description = data[r][10] ? String(data[r][10]).trim() : ""; // Column K: Description
      var perKg = cleanNumber(data[r][11]);                          // Column L: Per kg
      var kgBox = cleanNumber(data[r][12]);                          // Column M: KG/Box
      var costAmount = cleanNumber(data[r][13]);                     // Column N: Amount
      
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
    
    // Total Donation Receiver এক্সট্রাক্ট করা:
    // স্ক্রিনশট অনুযায়ী Q কলাম থেকে শুরু:
    // কলাম R (17): SL (1, 2, 3, 4)
    // কলাম S (18): Received (Name: Rejaul, Arman, Fayez, Faruk)
    // কলাম T (19): Received Amount (11250, 2700, 0, 0)
    // কলাম U (20): Expense (0, 0, 0, 0)
    // কলাম V (21): Balance (11250, 2700, 0, 0)
    for (var r = 3; r < data.length; r++) {
      var rSL = data[r][17];                                         // Column R: SL
      var rName = data[r][18] ? String(data[r][18]).trim() : "";    // Column S: Received (Name)
      var rReceived = cleanNumber(data[r][19]);                      // Column T: Received Amount
      var rExpense = cleanNumber(data[r][20]);                       // Column U: Expense
      var rBalance = cleanNumber(data[r][21]);                       // Column V: Balance
      
      if (rName && rName !== "Received") {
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
    
    // সামারি ক্যালকুলেশন
    var totalDepositCalc = result.deposits.reduce(function(acc, item) { return acc + item.amount; }, 0);
    var totalExpenseCalc = result.expenses.reduce(function(acc, item) { return acc + item.amount; }, 0);
    
    result.summary.totalDeposit = totalDepositCalc;
    result.summary.totalExpense = totalExpenseCalc;
    result.summary.currentBalance = totalDepositCalc - totalExpenseCalc;
    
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
    var currentPin = getStoredPin(ss);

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
      setStoredPin(ss, newPin);
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        newPin: newPin,
        message: "সেন্ট্রাল এডমিন পিন সফলভাবে গুগল শিটে আপডেট হয়েছে!"
      })).setMimeType(ContentService.MimeType.JSON);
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
