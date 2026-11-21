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
    
    // ==========================================
    // ১. সম্পূর্ণ ডায়নামিক হেডার ভিত্তিক কলাম ডিটেকশন
    // ==========================================
    var isDistributionTab = (sheet.getName().indexOf("বন্টন") !== -1 || sheet.getName().indexOf("বিতরণ") !== -1);
    
    // রো ১ বা রো ২-এ যদি "মোটঃ" থাকে, তা থেকে মোট বন্টন সংখ্যা পড়া
    var totalPackageCount = 0;
    for (var r = 0; r < Math.min(3, data.length); r++) {
      for (var c = 0; c < data[r].length; c++) {
        var str = String(data[r][c] || "").trim();
        if (str.indexOf("মোট") !== -1 && data[r][c + 1]) {
          totalPackageCount = cleanNumber(data[r][c + 1]);
          break;
        }
      }
      if (totalPackageCount > 0) break;
    }

    var headerRowIndex = -1;
    for (var r = 0; r < Math.min(5, data.length); r++) {
      for (var c = 0; c < data[r].length; c++) {
        var str = String(data[r][c] || "").toLowerCase();
        if (str.indexOf("donat") !== -1 || str.indexOf("dontor") !== -1 || str.indexOf("দাতার") !== -1 || str.indexOf("ব্যক্তির নাম") !== -1 || str.indexOf("পণ্যের নাম") !== -1 || (isDistributionTab && str.indexOf("নাম") !== -1)) {
          headerRowIndex = r;
          break;
        }
      }
      if (headerRowIndex !== -1) break;
    }
    if (headerRowIndex === -1) headerRowIndex = 2; // ডিফল্ট রো ৩

    var headerRow = data[headerRowIndex] || [];
    var startRow = headerRowIndex + 1;

    // কলাম ইনডেক্স নির্ধারণ
    var colDate = -1;
    var colDonor = -1;
    var colMethod = -1;
    var colReceiver = -1;
    var colAmount = -1;

    var colExpSL = -1;
    var colExpDate = -1;
    var colSpender = -1;
    var colDesc = -1;
    var colPerKg = -1;
    var colKgBox = -1;
    var colExpAmount = -1;

    var colRecvPerson = -1;

    for (var c = 0; c < headerRow.length; c++) {
      var h = String(headerRow[c] || "").trim().toLowerCase();
      if (!h) continue;

      // জমার কলাম অথবা বন্টন তালিকায় ব্যক্তির নাম
      if (colDonor === -1 && (h.indexOf("donat") !== -1 || h.indexOf("dontor") !== -1 || h.indexOf("দাতার") !== -1 || h.indexOf("ব্যক্তির নাম") !== -1 || (isDistributionTab && h === "নাম"))) {
        colDonor = c;
      } else if (colMethod === -1 && (h.indexOf("বাড়ির নাম") !== -1 || h.indexOf("বাড়ীর নাম") !== -1)) {
        colMethod = c; // বন্টন তালিকায় এটি বাড়ি বা ঠিকানা
      } else if (colMethod === -1 && (h.indexOf("method") !== -1 || h.indexOf("payment") !== -1 || h.indexOf("মাধ্যম") !== -1)) {
        colMethod = c;
      } else if (colReceiver === -1 && (h.indexOf("receiver person") !== -1 || h.indexOf("receiver") !== -1) && c < 8) {
        colReceiver = c;
      } else if (colAmount === -1 && isDistributionTab && (h.indexOf("প্যাকেজ") !== -1 || h.indexOf("নগদ") !== -1 || h.indexOf("কম্বল") !== -1 || c === colDonor + 2)) {
        colAmount = c;
      } else if (colDate === -1 && (h.indexOf("date") !== -1 || h.indexOf("তারিখ") !== -1) && c < 5) {
        colDate = c;
      }

      // খরচের কলাম
      if (colSpender === -1 && (h.indexOf("spender") !== -1 || h.indexOf("expense person") !== -1 || h.indexOf("খরচকারী") !== -1)) {
        colSpender = c;
      } else if (colDesc === -1 && (h.indexOf("description") !== -1 || h.indexOf("item list") !== -1 || h.indexOf("উপকরণ") !== -1 || h.indexOf("পণ্যের নাম") !== -1)) {
        colDesc = c;
      } else if (colPerKg === -1 && (h.indexOf("per kg") !== -1 || h.indexOf("দর/দাম") !== -1)) {
        colPerKg = c;
      } else if (colKgBox === -1 && (h.indexOf("kg/box") !== -1 || h.indexOf("সংখ্যা") !== -1)) {
        colKgBox = c;
      }

      // দায়িত্বশীল কলাম (ডানদিকের টেবিল)
      if (colRecvPerson === -1 && (h.indexOf("received person") !== -1 || h === "person") && c >= 10) {
        colRecvPerson = c;
      }
    }

    // বন্টন তালিকার ক্ষেত্রে অটো অ্যাডাপ্টেশন
    if (isDistributionTab) {
      if (colDonor === -1) colDonor = 2;
      if (colMethod === -1) colMethod = colDonor + 1; // বাড়ির নাম
    } else {
      if (colDonor === -1) colDonor = 2;
      if (colDate === -1) colDate = 1;
      if (colReceiver === -1) colReceiver = (colMethod !== -1) ? (colMethod + 1) : 3;
      if (colAmount === -1) colAmount = (colReceiver !== -1) ? (colReceiver + 1) : 4;
    }

    if (colSpender === -1 && !isDistributionTab) colSpender = (colAmount !== -1) ? (colAmount + 3) : 8;
    if (colDesc === -1 && !isDistributionTab) colDesc = colSpender + 1;
    if (colExpAmount === -1 && !isDistributionTab) {
      colExpAmount = (colKgBox !== -1) ? (colKgBox + 1) : (colDesc + 3);
    }
    if (colRecvPerson === -1 && !isDistributionTab) {
      colRecvPerson = (colExpAmount !== -1) ? (colExpAmount + 5) : 18;
    }

    // ১. Deposits অথবা বন্টন তালিকা এক্সট্রাক্ট করা:
    for (var r = startRow; r < data.length; r++) {
      var donor = (colDonor !== -1 && data[r][colDonor]) ? String(data[r][colDonor]).trim() : "";
      var receiver = (colReceiver !== -1 && data[r][colReceiver]) ? String(data[r][colReceiver]).trim() : "";
      var method = (colMethod !== -1 && data[r][colMethod]) ? String(data[r][colMethod]).trim() : "";
      var amount = (colAmount !== -1) ? cleanNumber(data[r][colAmount]) : 0;
      var dateVal = (colDate !== -1) ? data[r][colDate] : "";
      
      var formattedDate = "";
      if (dateVal instanceof Date) {
        formattedDate = Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (dateVal) {
        formattedDate = String(dateVal).trim();
      }

      // বন্টন তালিকায় কম্বল/চাদর/টুপি/গেঞ্জি অথবা প্যাকেজ/নগদ টাকার স্বয়ংক্রিয় স্ক্যানিং
      if (isDistributionTab) {
        if (!receiver && method) receiver = method; // বাড়ির নাম
        
        var itemsSummary = [];
        for (var c = colMethod + 1; c < data[r].length; c++) {
          var colTitle = String(headerRow[c] || "").trim();
          var cellVal = data[r][c];
          
          if (!colTitle) continue;
          
          // যদি চেকবক্স (TRUE/FALSE) হয়
          if (cellVal === true || String(cellVal).toUpperCase() === "TRUE") {
            itemsSummary.push(colTitle);
          } else if (typeof cellVal === "number" && cellVal > 0) {
            if (colTitle.indexOf("টাকা") !== -1 || cellVal >= 100) {
              itemsSummary.push("৳" + cellVal);
            } else {
              itemsSummary.push(colTitle + " " + cellVal);
            }
          } else if (typeof cellVal === "string" && cellVal.trim() && cellVal.trim() !== "0" && cellVal.trim() !== "-") {
            if (colTitle.indexOf("টাকা") !== -1 || cleanNumber(cellVal) >= 100) {
              itemsSummary.push("৳" + cleanNumber(cellVal));
            } else {
              itemsSummary.push(colTitle + " " + cellVal.trim());
            }
          }
        }

        if (itemsSummary.length > 0) {
          method = itemsSummary.join(", ");
        } else {
          method = "১ টি প্যাকেজ";
        }
        amount = 1;
      }

      if (donor && donor !== "Total" && donor !== "মোট" && donor !== "মোটঃ") {
        result.deposits.push({
          id: result.deposits.length + 1,
          date: formattedDate || (isDistributionTab ? "বন্টন" : ""),
          donor: donor,
          method: method || "Bkash",
          receiver: receiver || "উপকারভোগী",
          amount: amount
        });
      }
    }
    
    // ২. Details of total Cost / Expenses এক্সট্রাক্ট করা:
    for (var r = startRow; r < data.length; r++) {
      var spender = (colSpender !== -1 && data[r][colSpender]) ? String(data[r][colSpender]).trim() : "";
      var description = (colDesc !== -1 && data[r][colDesc]) ? String(data[r][colDesc]).trim() : "";
      var perKg = (colPerKg !== -1) ? cleanNumber(data[r][colPerKg]) : 0;
      var kgBox = (colKgBox !== -1) ? cleanNumber(data[r][colKgBox]) : 0;
      var costAmount = (colExpAmount !== -1) ? cleanNumber(data[r][colExpAmount]) : 0;

      // যদি আলাদা এমাউন্ট কলামে না থাকে তবে perKg বা সরাসরি খরচ পড়া
      if (costAmount === 0 && perKg > 0) {
        costAmount = (kgBox > 0) ? (perKg * kgBox) : perKg;
      }
      
      var formattedExpDate = "";
      if (colExpDate !== -1 && data[r][colExpDate]) {
        var expDateVal = data[r][colExpDate];
        if (expDateVal instanceof Date) {
          formattedExpDate = Utilities.formatDate(expDateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
        } else {
          formattedExpDate = String(expDateVal).trim();
        }
      }
      
      if ((description || spender) && (costAmount > 0 || description.length > 1)) {
        result.expenses.push({
          id: result.expenses.length + 1,
          date: formattedExpDate,
          spender: spender || "Rejaul",
          description: description || "খরচের বিবরণ",
          perKg: perKg,
          kgBox: kgBox,
          amount: costAmount
        });
      }
    }
    
    // ৩. Total Donation Receiver এক্সট্রাক্ট করা:
    if (colRecvPerson !== -1) {
      for (var r = startRow; r < data.length; r++) {
        var rName = data[r][colRecvPerson] ? String(data[r][colRecvPerson]).trim() : "";
        var rReceived = cleanNumber(data[r][colRecvPerson + 1]);
        var rExpense = cleanNumber(data[r][colRecvPerson + 2]);
        var rBalance = cleanNumber(data[r][colRecvPerson + 3]);
        
        if (rName && rName !== "Received" && rName !== "Received Person" && rName !== "Person" && isNaN(Number(rName))) {
          result.receivers.push({
            sl: result.receivers.length + 1,
            name: rName,
            received: rReceived,
            expense: rExpense,
            balance: (rBalance !== 0 || (rReceived === 0 && rExpense === 0)) ? rBalance : (rReceived - rExpense)
          });
        }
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
    
    if (isDistributionTab) {
      result.summary.totalDeposit = totalPackageCount || result.deposits.length;
      result.summary.totalExpense = 0;
      result.summary.currentBalance = 0;
      result.isDistribution = true;
    } else {
      result.summary.totalDeposit = totalDepositCalc || sheetTotalDep;
      result.summary.totalExpense = totalExpenseCalc || sheetTotalExp;
      result.summary.currentBalance = result.summary.totalDeposit - result.summary.totalExpense;
    }
    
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
