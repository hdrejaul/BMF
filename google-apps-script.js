/**
 * Google Apps Script for "বাঁশগাড়ি মানবতার দেওয়াল" Sheet to Web Dashboard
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
 * ৯. 'Who has access' অবশ্যই রাখুন: "Anyone" (যাতে ওয়েবসাইট থেকে ডাটা রিড করা যায়)
 * ১০. 'Deploy' বাটনে চাপ দিন এবং প্রয়োজনে অনুমতি (Authorize access) দিন।
 * ১১. যে "Web app URL" (যেমন: https://script.google.com/macros/s/.../exec) পাবেন, সেটি কপি করে ওয়েবসাইটের Settings এ বসিয়ে দিন!
 */

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheets()[0]; // প্রথম শিট বা নাম দিতে পারেন ss.getSheetByName("Sheet1")
    
    // সম্পূর্ণ শিটের ডাটা
    var data = sheet.getDataRange().getValues();
    
    // ফলাফল অবজেক্ট
    var result = {
      status: "success",
      lastUpdated: new Date().toISOString(),
      summary: {
        totalDeposit: 0,
        totalExpense: 0,
        currentBalance: 0
      },
      deposits: [],
      expenses: [],
      receivers: []
    };
    
    // ১. Deposits এক্সট্রাক্ট করা (কলাম A থেকে E)
    // শিটের হেডার রো সাধারণত রো ৩ বা ৪ এ থাকে
    for (var r = 3; r < data.length; r++) {
      var donor = data[r][1] ? String(data[r][1]).trim() : "";      // Column B: Donor Person
      var receiver = data[r][3] ? String(data[r][3]).trim() : "";   // Column D: Receiver Person
      var amount = cleanNumber(data[r][4]);                          // Column E: Amount
      
      if (donor || receiver || amount > 0) {
        result.deposits.push({
          id: result.deposits.length + 1,
          donor: donor || "অজ্ঞাত",
          receiver: receiver || "অনির্দিষ্ট",
          amount: amount
        });
      }
    }
    
    // ২. Details of total Cost / Expenses এক্সট্রাক্ট করা (কলাম G থেকে M)
    for (var r = 3; r < data.length; r++) {
      var sl = data[r][6];                                           // Column G: SL
      var dateVal = data[r][7];                                      // Column H: Date
      var spender = data[r][8] ? String(data[r][8]).trim() : "";     // Column I: Spender's Name
      var description = data[r][9] ? String(data[r][9]).trim() : ""; // Column J: Description
      var perKg = cleanNumber(data[r][10]);                          // Column K: Per kg
      var kgBox = cleanNumber(data[r][11]);                          // Column L: KG/Box
      var costAmount = cleanNumber(data[r][12]);                     // Column M: Amount
      
      // ফরম্যাটেড তারিখ
      var formattedDate = "";
      if (dateVal instanceof Date) {
        formattedDate = Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd");
      } else if (dateVal) {
        formattedDate = String(dateVal).trim();
      }
      
      if (spender || description || costAmount > 0) {
        result.expenses.push({
          id: sl || (result.expenses.length + 1),
          date: formattedDate,
          spender: spender || "অনির্দিষ্ট",
          description: description || "খরচের বিবরণ নেই",
          perKg: perKg,
          kgBox: kgBox,
          amount: costAmount
        });
      }
    }
    
    // ৩. Total Donation Receiver এক্সট্রাক্ট করা (কলাম Q থেকে U)
    for (var r = 3; r < data.length; r++) {
      var rSL = data[r][16];                                         // Column Q: SL
      var rName = data[r][17] ? String(data[r][17]).trim() : "";    // Column R: Received (Name)
      var rReceived = cleanNumber(data[r][18]);                      // Column S: Received Amount
      var rExpense = cleanNumber(data[r][19]);                       // Column T: Expense
      var rBalance = cleanNumber(data[r][20]);                       // Column U: Balance
      
      if (rName) {
        result.receivers.push({
          sl: rSL || (result.receivers.length + 1),
          name: rName,
          received: rReceived,
          expense: rExpense,
          balance: (rBalance !== 0 || (rReceived === 0 && rExpense === 0)) ? rBalance : (rReceived - rExpense)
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

// সংখ্যা বা টাকার ফরম্যাট ক্লিন করার হেল্পার
function cleanNumber(val) {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return val;
  var cleaned = String(val).replace(/[^0-9.-]+/g, "");
  var num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}
