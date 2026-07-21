"use strict";

/* =========================================================
   מנהל על הדופק — לוגיקת המערכת
   אב־טיפוס ללא שרת: כל הנתונים מקומיים (נתוני דוגמה + localStorage)
   ========================================================= */

/* ===== הגדרות מדדים ===== */
var METRICS = [
  { key: "calls",         label: "שיחות שבוצעו",  target: 60, weight: 0.20, unit: "" },
  { key: "conversion",    label: "אחוז תיאום",    target: 60, weight: 0.25, unit: "%" },
  { key: "quality",       label: "ציון איכות",    target: 85, weight: 0.25, unit: "" },
  { key: "attendance",    label: "נוכחות",        target: 90, weight: 0.15, unit: "%" },
  { key: "documentation", label: "שלמות תיעוד",   target: 90, weight: 0.15, unit: "%" }
];

var STATUS_LABELS = { green: "תקין", yellow: "תשומת לב", red: "דורש פעולה", none: "אין נתון" };
var URGENCY_LABELS = { high: "גבוהה", medium: "בינונית", positive: "חיובית" };

var STORAGE_KEYS = {
  data: "mpulse.data",
  actions: "mpulse.actions",
  coaching: "mpulse.coaching",
  skills: "mpulse.skills",
  selectedDate: "mpulse.selectedDate"
};

/* ===== נתוני דוגמה: 6 עובדים, 7 ימי עבודה =====
   הפרופילים: דניאל — מצטיין; מאיה — תפוקה גבוהה/איכות נמוכה;
   יובל — איכות גבוהה/שיחות נמוכות; נועה — ירידה מתמשכת;
   רועי — השתפר; שירה — בעיית תיעוד. */
var DEMO_DATA = (function () {
  var dates = ["2026-07-13", "2026-07-14", "2026-07-15", "2026-07-16", "2026-07-17", "2026-07-18", "2026-07-19"];
  var series = {
    "דניאל כהן": {
      calls: [60, 61, 62, 60, 63, 61, 60],
      conversion: [62, 61, 64, 63, 66, 61, 65],
      quality: [88, 87, 90, 89, 91, 88, 92],
      attendance: [100, 100, 95, 100, 100, 100, 100],
      documentation: [93, 92, 95, 94, 96, 93, 95]
    },
    "מאיה לוי": {
      calls: [61, 62, 60, 63, 61, 62, 60],
      conversion: [61, 63, 59, 62, 60, 61, 63],
      quality: [74, 72, 75, 71, 73, 70, 72],
      attendance: [95, 90, 95, 100, 90, 95, 95],
      documentation: [87, 85, 89, 86, 88, 84, 87]
    },
    "יובל מזרחי": {
      calls: [41, 43, 40, 44, 42, 41, 40],
      conversion: [63, 64, 62, 65, 63, 64, 66],
      quality: [92, 93, 91, 94, 92, 95, 93],
      attendance: [100, 95, 100, 95, 100, 100, 95],
      documentation: [91, 90, 92, 91, 93, 92, 94]
    },
    "נועה ישראלי": {
      calls: [55, 54, 52, 50, 47, 44, 41],
      conversion: [64, 63, 62, 61, 57, 53, 49],
      quality: [88, 87, 86, 85, 83, 81, 79],
      attendance: [100, 95, 95, 90, 88, 85, 83],
      documentation: [92, 91, 90, 89, 86, 84, 82]
    },
    "רועי אברהם": {
      calls: [42, 44, 46, 48, 49, 51, 50],
      conversion: [51, 54, 56, 58, 61, 63, 64],
      quality: [79, 81, 83, 85, 86, 88, 90],
      attendance: [90, 92, 95, 95, 100, 100, 100],
      documentation: [84, 86, 88, 90, 91, 93, 94]
    },
    "שירה ברק": {
      calls: [55, 56, 54, 57, 55, 56, 54],
      conversion: [61, 62, 60, 63, 61, 62, 64],
      quality: [85, 86, 84, 87, 85, 86, 88],
      attendance: [95, 100, 95, 100, 95, 100, 95],
      documentation: [71, 73, 70, 72, 74, 69, 72]
    }
  };
  var records = [];
  Object.keys(series).forEach(function (name) {
    dates.forEach(function (date, i) {
      records.push({
        date: date,
        employee: name,
        calls: series[name].calls[i],
        conversion: series[name].conversion[i],
        quality: series[name].quality[i],
        attendance: series[name].attendance[i],
        documentation: series[name].documentation[i]
      });
    });
  });
  return records;
})();

/* ===== דוח צבעים — הטמעת תסריט =====
   דירוג לפי שיטת המקור: 1 = טוב מאוד (ירוק), 2 = דורש שיפור (צהוב), 3 = טעון תרגול (אדום) */
var SKILL_RATING_LABELS = { 1: "טוב מאוד", 2: "דורש שיפור", 3: "טעון תרגול" };
var SKILL_RATING_STATUS = { 1: "green", 2: "yellow", 3: "red" };

var SCRIPT_STAGES = [
  { name: "כללי", skills: ["אנרגיה וטונציה", "יצירת מקרב", "חיזוק הרצון לחוות את הרכב", "התלהבות ותחושת חוויה"] },
  { name: "פתיחה", skills: ["פתיחה לפי תסריט", "הצגה עצמית", "שימוש בשם הלקוח", "ברכת ברוך הבא", "ציון שהשיחות מוקלטות", "משפט מעבר", "תשאול כשהלקוח לא מכיר דגמים"] },
  { name: "איתור צרכים", skills: ["בדיקת היכרות עם המותג", "תשאול על הדגם המבוקש", "מה חשוב ללקוח?", "התעניינות והקשבה"] },
  { name: "הצגת הפתרון", skills: ["התאמת התהליך ללקוח", "משפט מעבר להצגת פתרון", "הצגת יצרן ויבואן", "הצגת מבחני בטיחות", "הצגה מלהיבה של הדגמים", "הכוונה לרמת גימור", "יצירת הזדמנות (FOMO)"] },
  { name: "סגירה ותיאום", skills: ["בדיקת מקום מגורים", "סגירה בשיטת האופציות", "הכוונה למועד קרוב", "הסבר על הודעות ללקוח", "יצירת מחויבות להגעה"] },
  { name: "טיפול בהתנגדויות", skills: ["זיהוי סיבת ההתנגדות", "מאמץ לטפל בהתנגדות", "\"אני לא ליד היומן\"", "\"אגיע עצמאית\"", "\"רוצה לחשוב על זה\"", "טרייד־אין ומימון", "שאלות מלאי", "מרחק", "\"הצעה בטלפון\"", "התנגדויות מחיר", "לקוח בשלבי סקר", "חזרה לסגירה אחרי מענה"] }
];

/* כרטיסי חניכה לדוגמה — כדי שמנגנון המעקב יהיה מודגם ולא ריק בפתיחה ראשונה */
var DEMO_COACHING = {
  "מאיה לוי": {
    goal: "העלאת ציון האיכות ל־85 תוך שמירה על קצב השיחות",
    note: "הואזנו שתי שיחות. הקצב גבוה מדי על חשבון הקשבה ללקוח.",
    status: "בטיפול",
    followDate: "2026-07-16"
  },
  "שירה ברק": {
    goal: "השלמת תיעוד עד סוף כל משמרת",
    note: "סוכם על בדיקת מדגם תיעוד בסוף כל יום.",
    status: "לביצוע",
    followDate: "2026-07-19"
  },
  "יובל מזרחי": {
    goal: "העלאת כמות השיחות ל־60 ביום",
    note: "השיפור נשמר. אפשר לסגור מעקב.",
    status: "הושלם",
    followDate: "2026-07-15"
  }
};

var DEMO_SKILLS_DATE = "2026-07-17";

/* דירוגי דמו: מערך לכל שלב, לפי סדר המיומנויות ב־SCRIPT_STAGES */
var DEMO_SKILL_RATINGS = {
  "דניאל כהן": [[1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
  "מאיה לוי": [[1, 2, 2, 1], [1, 1, 1, 3, 1, 1, 2], [1, 2, 2, 2], [2, 1, 1, 1, 3, 2, 2], [1, 1, 2, 1, 2], [2, 2, 1, 1, 2, 1, 1, 1, 2, 2, 2, 1]],
  "יובל מזרחי": [[1, 2, 1, 1], [1, 1, 1, 3, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 2], [1, 2, 2, 1, 2], [1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1]],
  "נועה ישראלי": [[2, 2, 2, 2], [2, 1, 1, 3, 2, 1, 2], [1, 2, 2, 2], [2, 1, 2, 1, 2, 2, 2], [1, 2, 2, 2, 3], [3, 2, 2, 1, 2, 1, 1, 2, 2, 2, 2, 2]],
  "רועי אברהם": [[1, 2, 1, 1], [1, 1, 1, 2, 1, 1, 1], [1, 1, 2, 1], [1, 1, 1, 1, 2, 1, 2], [1, 1, 1, 1, 2], [1, 2, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1]],
  "שירה ברק": [[1, 2, 1, 1], [1, 1, 1, 3, 2, 1, 1], [1, 1, 1, 2], [1, 1, 1, 1, 1, 2, 2], [1, 1, 1, 2, 1], [2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1]]
};

function buildDemoSkillRows() {
  var rows = [];
  Object.keys(DEMO_SKILL_RATINGS).forEach(function (name) {
    SCRIPT_STAGES.forEach(function (stage, si) {
      stage.skills.forEach(function (skill, ki) {
        rows.push({ date: DEMO_SKILLS_DATE, employee: name, stage: stage.name, skill: skill, rating: DEMO_SKILL_RATINGS[name][si][ki] });
      });
    });
  });
  return rows;
}

/* ===== מצב המערכת ===== */
var state = {
  records: [],
  selectedDate: "",
  sortKey: "score",
  sortDir: "desc",
  expandedStages: {},
  skillsExpanded: false,
  storageAvailable: true,
  memoryStore: {}
};

/* ===== שכבת אחסון בטוחה (localStorage עם גיבוי בזיכרון) ===== */
function storageGet(key) {
  if (state.storageAvailable) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? null : JSON.parse(raw);
    } catch (e) {
      // מפתח פגום — ננקה אותו כדי שלא ישבור טעינות עתידיות
      try { localStorage.removeItem(key); } catch (e2) { /* אין מה לעשות */ }
      return null;
    }
  }
  return Object.prototype.hasOwnProperty.call(state.memoryStore, key) ? state.memoryStore[key] : null;
}

function storageSet(key, value) {
  if (state.storageAvailable) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return;
    } catch (e) {
      state.storageAvailable = false;
    }
  }
  state.memoryStore[key] = value;
}

function storageRemove(key) {
  if (state.storageAvailable) {
    try { localStorage.removeItem(key); } catch (e) { /* התעלמות */ }
  }
  delete state.memoryStore[key];
}

function detectStorage() {
  try {
    var testKey = "mpulse.test";
    localStorage.setItem(testKey, "1");
    localStorage.removeItem(testKey);
    state.storageAvailable = true;
  } catch (e) {
    state.storageAvailable = false;
  }
}

/* ===== טעינה ושמירה של נתוני המדדים ===== */
function isValidRecord(rec) {
  if (!rec || typeof rec !== "object") return false;
  if (typeof rec.date !== "string" || !isValidDateString(rec.date)) return false;
  if (typeof rec.employee !== "string" || rec.employee.trim() === "") return false;
  // אכיפת טווחים זהה לוולידציית ה-CSV, כדי שנתונים פגומים ב-localStorage
  // ייפסלו ותהיה נפילה לנתוני הדגמה, במקום ציונים מעוותים.
  return METRICS.every(function (m) {
    var v = rec[m.key];
    if (v === null) return true;
    if (typeof v !== "number" || !isFinite(v)) return false;
    if (m.key === "calls") return v >= 0;
    return v >= 0 && v <= 100;
  });
}

function loadData() {
  var saved = storageGet(STORAGE_KEYS.data);
  if (Array.isArray(saved) && saved.length > 0 && saved.every(isValidRecord)) {
    state.records = saved;
  } else {
    if (saved !== null) {
      // נתונים שמורים פגומים — חזרה לנתוני הדוגמה
      storageRemove(STORAGE_KEYS.data);
      showToast("הנתונים השמורים נמצאו פגומים — נטענו נתוני הדגמה", "warn");
    }
    state.records = DEMO_DATA.slice();
  }
}

function saveData() {
  storageSet(STORAGE_KEYS.data, state.records);
}

/* ===== גישה לנתונים ===== */
function getAllDates() {
  var seen = {};
  state.records.forEach(function (r) { seen[r.date] = true; });
  return Object.keys(seen).sort();
}

function getRecordsForDate(date) {
  return state.records.filter(function (r) { return r.date === date; });
}

function getEmployeeRecord(employee, date) {
  for (var i = 0; i < state.records.length; i++) {
    if (state.records[i].employee === employee && state.records[i].date === date) return state.records[i];
  }
  return null;
}

/* התאריך הקודם שיש בו נתונים (לא בהכרח אתמול קלנדרי) */
function getPreviousDataDate(date) {
  var dates = getAllDates();
  var prev = null;
  for (var i = 0; i < dates.length; i++) {
    if (dates[i] < date) prev = dates[i];
  }
  return prev;
}

/* עד 7 תאריכי נתונים אחרונים עד לתאריך הנבחר (כולל) */
function getTrendDates(date) {
  var dates = getAllDates().filter(function (d) { return d <= date; });
  return dates.slice(-7);
}

/* ===== חישובים ===== */
function calculateMetricStatus(value, target) {
  if (value === null || value === undefined || typeof value !== "number" || !isFinite(value)) return "none";
  var EPS = 1e-9;
  if (value >= target - EPS) return "green";
  if (value >= target * 0.9 - EPS) return "yellow";
  return "red";
}

/* שערי הניקוד: מדד חורג מגביל את הציון הכולל, כך שהמספר לעולם לא סותר את הצבע.
   בלי זה, עודף במדד אחד (עד תקרת 120%) "קונה בחזרה" מדד אדום — ועובד עם
   נוכחות אפסית יכול לקבל 100. השערים ממקמים כל עובד בטווח התואם למדד הגרוע שלו. */
var SCORE_GATE_RED = 75;      // מדד אדום אחד ⇒ הציון לא יעלה על גבול "דורש פעולה"
var SCORE_GATE_RED_STEP = 7;  // כל מדד אדום נוסף מוריד את התקרה — כך שריבוי חריגות מדורג נמוך יותר
var SCORE_GATE_YELLOW = 89;   // מדד צהוב (ללא אדום) ⇒ לא יעלה על גבול "תשומת לב"

/* ציון משוקלל 0–100: כל מדד מוגבל ל־120% מהיעד, מדד חסר לא נספג כ־0,
   וקיים שער תחתון שמונע ציון גבוה כשיש מדד חורג. */
function calculateEmployeeScore(record) {
  var totalWeight = 0;
  var sum = 0;
  METRICS.forEach(function (m) {
    var v = record ? record[m.key] : null;
    if (typeof v === "number" && isFinite(v)) {
      sum += Math.min(v / m.target, 1.2) * 100 * m.weight;
      totalWeight += m.weight;
    }
  });
  if (totalWeight === 0) return null;

  var score = Math.min(Math.round(sum / totalWeight), 100);

  var counts = countMetricStatuses(record);
  if (counts.red > 0) score = Math.min(score, SCORE_GATE_RED - (counts.red - 1) * SCORE_GATE_RED_STEP);
  else if (counts.yellow > 0) score = Math.min(score, SCORE_GATE_YELLOW);

  return Math.max(0, score);
}

/* ספירת מדדי הרמזור לרשומה (מדד חסר אינו נספר) */
function countMetricStatuses(record) {
  var counts = { green: 0, yellow: 0, red: 0 };
  METRICS.forEach(function (m) {
    var s = calculateMetricStatus(record[m.key], m.target);
    if (s !== "none") counts[s]++;
  });
  return counts;
}

function countRedMetrics(record) {
  return countMetricStatuses(record).red;
}

/* ממוצעי צוות לתאריך: מדד חסר אינו נספר כ־0.
   מוחזרת גם התפלגות הרמזור, שהיא הבסיס לסטטוס הכרטיס — ממוצע בלבד מסתיר עובדים חלשים. */
function calculateTeamMetrics(date) {
  var records = getRecordsForDate(date);
  var result = {};
  METRICS.forEach(function (m) {
    var values = records
      .map(function (r) { return r[m.key]; })
      .filter(function (v) { return typeof v === "number" && isFinite(v); });
    var avg = values.length ? values.reduce(function (a, b) { return a + b; }, 0) / values.length : null;
    var dist = { green: 0, yellow: 0, red: 0 };
    records.forEach(function (r) {
      var status = calculateMetricStatus(r[m.key], m.target);
      if (status !== "none") dist[status]++;
    });
    result[m.key] = {
      average: avg,
      belowTarget: dist.yellow + dist.red,
      count: values.length,
      distribution: dist
    };
  });
  return result;
}

/* סטטוס כרטיס המדד נגזר מההתפלגות ולא מהממוצע.
   סף ה־40% זהה לזה של חוק "בעיה צוותית", כדי שהצבע והתובנה ידברו באותה שפה. */
function teamMetricStatus(info) {
  if (!info || info.count === 0) return "none";
  var dist = info.distribution;
  var belowRatio = (dist.yellow + dist.red) / info.count;
  if (dist.red >= 2 || belowRatio >= 0.4) return "red";
  if (dist.yellow + dist.red > 0) return "yellow";
  return "green";
}

/* ===== מנגנון תובנות (חוקים מקומיים, ללא AI חיצוני) ===== */
function metricDataText(record, metricKeys) {
  return metricKeys.map(function (key) {
    var m = metricByKey(key);
    return m.label + ": " + formatValue(record[m.key], m) + " (יעד " + formatValue(m.target, m) + ")";
  }).join(" · ");
}

function metricByKey(key) {
  for (var i = 0; i < METRICS.length; i++) {
    if (METRICS[i].key === key) return METRICS[i];
  }
  return null;
}

/* סף הירידה המצטברת שמעליה מגמה נחשבת משמעותית (באחוזים) */
var DECLINE_MIN_DROP_PCT = 5;

/* זיהוי מגמת ירידה על פני 4 נקודות נתונים.
   דורש: אף עלייה, לפחות שתי ירידות (יום שטוח אחד מותר), וירידה מצטברת מעל הסף.
   כך מגמה אמיתית עם יום שטוח באמצע נתפסת, ורעש זעיר אינו מייצר התרעת שווא. */
function detectDecline(pts) {
  if (!pts || pts.length !== 4 || pts[0] <= 0) return null;
  var drops = 0, flats = 0;
  for (var i = 0; i < 3; i++) {
    if (pts[i] > pts[i + 1]) drops++;
    else if (pts[i] === pts[i + 1]) flats++;
    else return null; // עלייה כלשהי שוללת מגמת ירידה
  }
  if (drops < 2) return null;
  var dropPct = (pts[0] - pts[3]) / pts[0] * 100;
  if (dropPct < DECLINE_MIN_DROP_PCT) return null;
  return { dropPct: dropPct, flatDays: flats };
}

function generateInsights(date) {
  var records = getRecordsForDate(date);
  if (records.length === 0) return [];

  var insights = [];
  var trendDates = getAllDates().filter(function (d) { return d <= date; });

  records.forEach(function (rec) {
    var name = rec.employee;

    /* חוק 1: שני מדדים אדומים או יותר */
    var redKeys = METRICS.filter(function (m) {
      return calculateMetricStatus(rec[m.key], m.target) === "red";
    }).map(function (m) { return m.key; });

    if (redKeys.length >= 2) {
      insights.push({
        rule: "multiRed", priority: 1, urgency: "high", employee: name, weight: redKeys.length,
        title: "ריבוי חריגות — " + name,
        explanation: "אצל " + name + " נרשמו " + redKeys.length + " מדדים ברמת \"דורש פעולה\" במקביל. נדרשת התערבות ניהולית מיידית.",
        data: metricDataText(rec, redKeys),
        action: "בדיקה אישית עם העובד וקביעת יעד לשבוע הקרוב"
      });
    }

    /* חוק 2: מגמת ירידה על פני ארבעה ימי נתונים */
    var declines = [];
    METRICS.forEach(function (m) {
      var pts = [];
      for (var i = trendDates.length - 1; i >= 0 && pts.length < 4; i--) {
        var r = getEmployeeRecord(name, trendDates[i]);
        var v = r ? r[m.key] : null;
        if (typeof v === "number" && isFinite(v)) pts.unshift(v); else break;
      }
      var decline = detectDecline(pts);
      if (decline) declines.push({ metric: m, points: pts, dropPct: decline.dropPct, flatDays: decline.flatDays });
    });
    if (declines.length > 0) {
      declines.sort(function (a, b) { return b.dropPct - a.dropPct; });
      var d0 = declines[0];
      insights.push({
        rule: "decline", priority: 2, urgency: "high", employee: name, weight: d0.dropPct,
        title: "מגמת ירידה מתמשכת — " + name,
        explanation: "ירידה מתמשכת במדד " + d0.metric.label + " לאורך ארבעת ימי הנתונים האחרונים, ללא אף יום של עלייה (ירידה מצטברת של " + formatNumber(d0.dropPct) + "%).",
        data: d0.metric.label + " בארבעת ימי הנתונים האחרונים: " + d0.points.map(function (v) { return formatValue(v, d0.metric); }).join(", "),
        action: "בדיקה אישית עם העובד"
      });
    }

    /* חוק 4: תפוקה על חשבון איכות */
    var callsStatus = calculateMetricStatus(rec.calls, metricByKey("calls").target);
    var qualityStatus = calculateMetricStatus(rec.quality, metricByKey("quality").target);
    if (callsStatus === "green" && qualityStatus === "red") {
      insights.push({
        rule: "gap", priority: 4, urgency: "medium", employee: name, weight: rec.calls,
        title: "תפוקה על חשבון איכות — " + name,
        explanation: "כמות השיחות גבוהה ועומדת ביעד, אך ציון האיכות נמוך משמעותית. ייתכן שהקצב פוגע בשיחה עצמה.",
        data: metricDataText(rec, ["calls", "quality"]),
        action: "האזנה לשתי שיחות ושיחת חניכה"
      });
    }

    /* חוק 5: שיפור של יותר מ־10% לעומת ממוצע שלושת הימים הקודמים */
    var improvements = [];
    METRICS.forEach(function (m) {
      var v = rec[m.key];
      if (typeof v !== "number" || !isFinite(v)) return;
      var prevValues = [];
      for (var i = trendDates.length - 2; i >= 0 && prevValues.length < 3; i--) {
        var r = getEmployeeRecord(name, trendDates[i]);
        var pv = r ? r[m.key] : null;
        if (typeof pv === "number" && isFinite(pv)) prevValues.push(pv); else break;
      }
      if (prevValues.length === 3) {
        var avg = (prevValues[0] + prevValues[1] + prevValues[2]) / 3;
        if (avg > 0) {
          var pct = (v - avg) / avg * 100;
          if (pct > 10) improvements.push({ metric: m, value: v, avg: avg, pct: pct });
        }
      }
    });
    if (improvements.length > 0) {
      improvements.sort(function (a, b) { return b.pct - a.pct; });
      var imp = improvements[0];
      insights.push({
        rule: "improvement", priority: 5, urgency: "positive", employee: name, weight: imp.pct,
        title: "שיפור משמעותי — " + name,
        explanation: "עלייה של " + formatNumber(imp.pct) + "% במדד " + imp.metric.label + " לעומת ממוצע שלושת ימי הנתונים הקודמים. מומלץ לחזק את המגמה.",
        data: imp.metric.label + " היום: " + formatValue(imp.value, imp.metric) + " מול ממוצע קודם: " + formatValue(Math.round(imp.avg * 10) / 10, imp.metric),
        action: "חיזוק חיובי בתדריך הבוקר"
      });
    }

    /* חוק 6: עובד מצטיין — עומד בכל חמשת היעדים */
    var allGreen = METRICS.every(function (m) {
      return calculateMetricStatus(rec[m.key], m.target) === "green";
    });
    if (allGreen) {
      var score = calculateEmployeeScore(rec);
      insights.push({
        rule: "excellent", priority: 6, urgency: "positive", employee: name, weight: score || 0,
        title: "עובד מצטיין — " + name,
        explanation: name + " עומד היום בכל חמשת היעדים. הוקרה פומבית משמרת מצוינות ומדביקה את שאר הצוות.",
        data: "ציון ניהולי משוקלל: " + score + " · " + metricDataText(rec, ["calls", "conversion", "quality"]),
        action: "חיזוק חיובי בתדריך הבוקר"
      });
    } else if (countMetricStatuses(rec).red === 0) {
      /* חוק 7: ביצוע יציב — אף מדד ברמת "דורש פעולה". סף ההוקרה (אפס אדומים)
         סימטרי לסף הביקורת (שני אדומים), כדי שהמנוע לא יהיה קל יותר לביקורת מאשר לשבח. */
      var solidScore = calculateEmployeeScore(rec);
      insights.push({
        rule: "solid", priority: 7, urgency: "positive", employee: name, weight: solidScore || 0,
        title: "ביצוע יציב — " + name,
        explanation: name + " בלי אף מדד ברמת \"דורש פעולה\" היום. יציבות שקטה שקל לפספס — שווה מילה טובה אישית.",
        data: "ציון ניהולי משוקלל: " + solidScore,
        action: "מילה טובה אישית בשיחת מסדרון"
      });
    }
  });

  /* חוק 3: בעיה צוותית — לפחות 40% מהצוות מתחת ליעד באותו מדד */
  var team = calculateTeamMetrics(date);
  METRICS.forEach(function (m) {
    var info = team[m.key];
    if (info.count > 0 && info.belowTarget / info.count >= 0.4) {
      var pctBelow = Math.round(info.belowTarget / info.count * 100);
      insights.push({
        rule: "teamIssue", priority: 3, urgency: "medium", employee: null, metric: m.key, weight: pctBelow,
        title: "פער צוותי במדד " + m.label,
        explanation: info.belowTarget + " מתוך " + info.count + " עובדים (" + pctBelow + "%) מתחת ליעד. מדובר בפער צוותי שדורש טיפול רוחבי, לא רק אישי.",
        data: "ממוצע צוות: " + formatValue(Math.round(info.average * 10) / 10, m) + " מול יעד: " + formatValue(m.target, m),
        action: m.key === "documentation" ? "מעבר על תיעוד שיחות ורענון צוותי של עשר דקות" : "רענון צוותי של עשר דקות בתדריך"
      });
    }
  });

  /* תיעדוף: תובנה אחת לכל עובד (החזקה ביותר), ואז מיון לפי סדר העדיפויות */
  var byEmployee = {};
  var finalInsights = [];
  insights.sort(function (a, b) {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.weight - a.weight;
  });
  insights.forEach(function (ins) {
    if (ins.employee) {
      if (byEmployee[ins.employee]) return;
      byEmployee[ins.employee] = true;
    }
    finalInsights.push(ins);
  });

  return composeInsights(finalInsights, MAX_INSIGHTS);
}

var MAX_INSIGHTS = 3;

/* הרכבת שלוש התובנות המוצגות, עם שריון מקום לשלושה סוגים שאחרת נדחקים:
   (1) העובד החורג ביותר — תובנה אישית, שלא תיקבר תחת בעיות צוותיות;
   (2) בעיה צוותית מובילה — שלא תיקבר תחת חריגות אישיות;
   (3) הוקרה — כדי שדווקא ביום עמוס יישאר משהו חיובי לתדריך.
   שאר המקומות מתמלאים לפי סדר העדיפות, וההצגה חוזרת לסדר ההיררכי. */
function composeInsights(sorted, limit) {
  var chosen = [];
  var add = function (ins) {
    if (ins && chosen.indexOf(ins) < 0 && chosen.length < limit) chosen.push(ins);
  };
  var firstBy = function (pred) {
    for (var i = 0; i < sorted.length; i++) if (pred(sorted[i])) return sorted[i];
    return null;
  };

  add(firstBy(function (i) { return i.employee && i.urgency !== "positive"; })); // עובד חורג
  add(firstBy(function (i) { return i.rule === "teamIssue"; }));                  // בעיה צוותית
  add(firstBy(function (i) { return i.urgency === "positive"; }));                // הוקרה
  for (var i = 0; i < sorted.length; i++) add(sorted[i]);                         // מילוי שאר

  return chosen.sort(function (a, b) { return sorted.indexOf(a) - sorted.indexOf(b); });
}

/* ===== פעולות המנהל — נגזרות מהתובנות ===== */
function actionIdFor(date, insight) {
  return date + "|" + insight.rule + "|" + (insight.employee || insight.metric || "team");
}

/* הסרת שם העובד מכותרת התובנה — הוא כבר מופיע בעמודת "עובד/נושא" */
function reasonWithoutName(title, employee) {
  if (!employee) return title;
  var idx = title.lastIndexOf(employee);
  if (idx <= 0) return title;
  return title.slice(0, idx).replace(/\s*—\s*$/, "").trim();
}

function generateManagerActions(date, insights) {
  return insights.map(function (ins, idx) {
    return {
      id: actionIdFor(date, ins),
      priority: idx + 1,
      urgency: ins.urgency,
      subject: ins.employee || ("כלל הצוות — " + metricByKey(ins.metric).label),
      reason: reasonWithoutName(ins.title, ins.employee),
      action: ins.action,
      owner: "מנהל המוקד",
      date: date
    };
  });
}

function getActionStatuses() {
  var saved = storageGet(STORAGE_KEYS.actions);
  return (saved && typeof saved === "object" && !Array.isArray(saved)) ? saved : {};
}

function setActionStatus(actionId, status) {
  var statuses = getActionStatuses();
  statuses[actionId] = status;
  storageSet(STORAGE_KEYS.actions, statuses);
}

/* ===== עזרי תצוגה ===== */
function formatNumber(n) {
  var rounded = Math.round(n * 10) / 10;
  return (rounded % 1 === 0) ? String(Math.round(rounded)) : rounded.toFixed(1);
}

function formatValue(value, metric) {
  if (value === null || value === undefined || typeof value !== "number" || !isFinite(value)) return "אין נתון";
  return formatNumber(value) + (metric && metric.unit ? metric.unit : "");
}

function formatDateHe(isoDate) {
  var parts = isoDate.split("-");
  return parts[2] + "." + parts[1] + "." + parts[0];
}

function isValidDateString(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  var y = parseInt(str.slice(0, 4), 10);
  var m = parseInt(str.slice(5, 7), 10);
  var d = parseInt(str.slice(8, 10), 10);
  var dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function el(id) { return document.getElementById(id); }

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function statusChip(status) {
  return '<span class="status-chip chip-' + status + '"><span class="dot dot-' + status + '" aria-hidden="true"></span>' + STATUS_LABELS[status] + "</span>";
}

/* ===== רינדור ראשי ===== */
function renderDashboard() {
  renderPrintDate();
  renderFocusLine();
  renderAttentionList();
  renderMetricCards();
  renderFollowUps();
  renderInsightsAndActions();
  renderEmployeeTable();
}

/* שורת המוקד — המסקנה מנוסחת במילים לפני שהעין מתפזרת על המספרים */
function renderFocusLine() {
  var line = el("focusLine");
  var bar = line.parentNode;
  var records = getRecordsForDate(state.selectedDate);

  var setTone = function (tone) {
    bar.className = "focus-bar" + (tone ? " fb-" + tone : "");
  };

  if (records.length === 0) {
    line.textContent = "אין נתונים לתאריך שנבחר.";
    line.className = "focus-line";
    setTone("");
    return;
  }

  var team = calculateTeamMetrics(state.selectedDate);
  var red = [], yellow = [];
  METRICS.forEach(function (m) {
    var status = teamMetricStatus(team[m.key]);
    if (status === "red") red.push(m.label);
    else if (status === "yellow") yellow.push(m.label);
  });

  // העובדים שנמצאים באדום ביותר ממדד אחד — הם שם הבעיה, לא רק מספרה
  var critical = records.filter(function (r) { return countRedMetrics(r) >= 2; })
    .map(function (r) { return r.employee; });

  var dueCount = getDueFollowUps(state.selectedDate).length;

  var parts = [];
  if (red.length > 0) {
    parts.push('<strong class="fl-red">' + red.length + " " + (red.length === 1 ? "מדד דורש" : "מדדים דורשים") + " פעולה</strong> (" + red.join(", ") + ")");
  }
  if (critical.length > 0) {
    parts.push('<strong class="fl-red">' + critical.length + " " + (critical.length === 1 ? "עובד" : "עובדים") + " בריבוי חריגות</strong>: " + critical.map(escapeHtml).join(", "));
  }
  if (yellow.length > 0) parts.push(yellow.length + " טעונים תשומת לב");
  if (dueCount > 0) parts.push(dueCount + " " + (dueCount === 1 ? "מעקב חניכה ממתין" : "מעקבי חניכה ממתינים"));

  if (parts.length === 0) {
    line.innerHTML = '<strong class="fl-ok">כל המדדים ביעד.</strong> יום טוב לחיזוק חיובי בתדריך.';
    line.className = "focus-line";
    setTone("ok");
    return;
  }

  line.innerHTML = '<span class="fl-label">היום:</span> ' + parts.join(' <span class="fl-sep">·</span> ');
  line.className = "focus-line";
  setTone(red.length > 0 || critical.length > 0 ? "alert" : "");
}

/* רשימת "דורשים תשומת לב היום" — מבוססת פרט, לא ממוצע צוות.
   כל עובד עם ולו מדד חורג אחד מופיע בשם, כך שאף אחד לא נעלם מתחת לקיפול. */
function renderAttentionList() {
  var strip = el("attentionStrip");
  var box = el("attentionChips");
  var records = getRecordsForDate(state.selectedDate);

  var items = records.map(function (r) {
    var counts = countMetricStatuses(r);
    if (counts.red === 0 && counts.yellow === 0) return null;
    // המדד החורג החמור ביותר, לתיוג הצ'יפ
    var worst = null;
    METRICS.forEach(function (m) {
      var s = calculateMetricStatus(r[m.key], m.target);
      if (s === "red" && (!worst || worst.status !== "red")) worst = { label: m.label, status: "red" };
      else if (s === "yellow" && !worst) worst = { label: m.label, status: "yellow" };
    });
    var tag;
    if (counts.red >= 2) tag = counts.red + " חריגות";
    else if (counts.red === 1) tag = worst.label;
    else tag = "תשומת לב · " + worst.label;
    return { name: r.employee, red: counts.red, yellow: counts.yellow, status: counts.red > 0 ? "red" : "yellow", tag: tag };
  }).filter(Boolean);

  if (items.length === 0) {
    strip.hidden = true;
    box.innerHTML = "";
    return;
  }
  strip.hidden = false;

  items.sort(function (a, b) {
    if (b.red !== a.red) return b.red - a.red;
    return b.yellow - a.yellow;
  });

  box.innerHTML = items.map(function (it) {
    return '<button type="button" class="att-chip att-' + it.status + '" data-employee="' + escapeHtml(it.name) + '" ' +
      'aria-label="פתיחת כרטיס חניכה של ' + escapeHtml(it.name) + ' — ' + escapeHtml(it.tag) + '">' +
      '<span class="att-dot dot-' + it.status + '" aria-hidden="true"></span>' +
      '<span class="att-name">' + escapeHtml(it.name) + "</span>" +
      '<span class="att-tag">' + escapeHtml(it.tag) + "</span></button>";
  }).join("");

  Array.prototype.forEach.call(box.querySelectorAll(".att-chip"), function (btn) {
    btn.addEventListener("click", function () { openCoachingModal(btn.getAttribute("data-employee")); });
  });
}

/* רצועת מעקבי חניכה שהגיע מועדם */
function renderFollowUps() {
  var section = el("followUpSection");
  var list = el("followUpList");
  var due = getDueFollowUps(state.selectedDate);

  if (due.length === 0) {
    section.hidden = true;
    list.innerHTML = "";
    return;
  }
  section.hidden = false;

  el("followUpCount").textContent = due.length === 1
    ? "מעקב אחד ממתין"
    : due.length + " מעקבים ממתינים";

  list.innerHTML = due.map(function (item) {
    var lateText = item.daysLate === 0
      ? "מועד הבדיקה היום"
      : "באיחור של " + item.daysLate + (item.daysLate === 1 ? " יום" : " ימים");
    var isLate = item.daysLate > 0;
    return '<button type="button" class="followup-chip' + (isLate ? " fu-late" : "") + '" ' +
      'data-employee="' + escapeHtml(item.employee) + '" ' +
      'aria-label="פתיחת כרטיס חניכה של ' + escapeHtml(item.employee) + ' — ' + lateText + '">' +
      '<span class="fu-head">' +
      '<span class="fu-name">' + escapeHtml(item.employee) + "</span>" +
      '<span class="status-chip ' + (isLate ? "chip-red" : "chip-yellow") + '">' + lateText + "</span>" +
      "</span>" +
      '<span class="fu-goal">' + escapeHtml(item.goal || "ללא יעד מוגדר") + "</span>" +
      '<span class="fu-status">סטטוס: ' + escapeHtml(item.status) + "</span>" +
      "</button>";
  }).join("");

  Array.prototype.forEach.call(list.querySelectorAll(".followup-chip"), function (btn) {
    btn.addEventListener("click", function () {
      openCoachingModal(btn.getAttribute("data-employee"));
    });
  });
}

function renderPrintDate() {
  var line = el("printDateLine");
  var records = getRecordsForDate(state.selectedDate);
  line.textContent = "דוח יומי לתאריך " + formatDateHe(state.selectedDate) +
    (records.length === 0 ? " (אין נתונים לתאריך זה)" : "") +
    " · הופק: " + formatDateHe(new Date().toISOString().slice(0, 10));
}

/* פס התפלגות: החלק שעומד ביעד ירוק, והחורגים בצהוב/אדום.
   כך הצוות הבריא מקבל חיזוק חיובי גלוי לצד סימון החריגה. */
function buildDistributionBar(info) {
  if (!info || info.count === 0) return "";
  var dist = info.distribution;
  var label = "התפלגות: תקין " + dist.green + ", תשומת לב " + dist.yellow + ", דורש פעולה " + dist.red;

  var seg = function (key, count) {
    if (count <= 0) return "";
    return '<span class="dist-seg dist-' + key + '" style="width:' + ((count / info.count) * 100).toFixed(2) + '%"></span>';
  };
  // סדר: ירוק (העומדים ביעד) מימין, ואז צהוב ואדום
  var segs = seg("green", dist.green) + seg("yellow", dist.yellow) + seg("red", dist.red);

  return '<div class="dist-bar" role="img" aria-label="' + label + '">' + segs + "</div>";
}

/* שמות העובדים שאינם ביעד במדד, לפי חומרה */
function employeesBelowTarget(metric, date) {
  var out = [];
  getRecordsForDate(date).forEach(function (r) {
    var status = calculateMetricStatus(r[metric.key], metric.target);
    if (status === "red" || status === "yellow") {
      out.push({ name: r.employee, status: status, value: r[metric.key] });
    }
  });
  out.sort(function (a, b) {
    if (a.status !== b.status) return a.status === "red" ? -1 : 1;
    return a.value - b.value;
  });
  return out;
}

/* ספארקליין "דופק" — מגמת ממוצע הצוות בימי הנתונים האחרונים */
function buildTeamSparkline(metric, trendDates, teamByDate) {
  var pts = [];
  trendDates.forEach(function (d) {
    var avg = teamByDate[d][metric.key].average;
    if (avg !== null) pts.push(avg);
  });
  if (pts.length < 2) return "";

  // הטווח כולל את היעד, כך שקו היעד ממוקם ביחס אמיתי לעקומה
  var target = metric.target;
  var lo = Math.min(Math.min.apply(null, pts), target);
  var hi = Math.max(Math.max.apply(null, pts), target);
  var span = (hi - lo) || 1;
  var W = 240, H = 30, pad = 4;
  var yOf = function (v) { return H - pad - ((v - lo) / span) * (H - 2 * pad); };

  var coords = pts.map(function (v, i) {
    var x = (i * (W - 2 * pad) / (pts.length - 1)) + pad;
    return (Math.round(x * 10) / 10) + "," + (Math.round(yOf(v) * 10) / 10);
  });
  var last = coords[coords.length - 1].split(",");
  var ty = Math.round(yOf(target) * 10) / 10;
  var lastAvg = pts[pts.length - 1];
  var rel = lastAvg >= target ? "מעל היעד" : "מתחת ליעד";

  return '<div class="spark-wrap">' +
    '<div class="spark-caption">מגמת ' + pts.length + ' ימים <span class="spark-dash" aria-hidden="true">– –</span> יעד ' + formatValue(target, metric) + "</div>" +
    '<svg class="spark-svg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="מגמת ממוצע הצוות, כרגע ' + rel + '">' +
    '<line class="spark-target" x1="0" y1="' + ty + '" x2="' + W + '" y2="' + ty + '" stroke-dasharray="4 3"></line>' +
    '<polyline class="spark-line" points="' + coords.join(" ") + '"></polyline>' +
    '<circle class="spark-dot" cx="' + last[0] + '" cy="' + last[1] + '" r="2.6"></circle>' +
    "</svg></div>";
}

function renderMetricCards() {
  var container = el("metricCards");
  var records = getRecordsForDate(state.selectedDate);

  if (records.length === 0) {
    var dates = getAllDates();
    var range = dates.length
      ? "טווח הנתונים הקיים: " + formatDateHe(dates[0]) + " – " + formatDateHe(dates[dates.length - 1])
      : "אין נתונים במערכת";
    container.innerHTML = '<div class="empty-note" style="grid-column:1/-1">לא נמצאו נתונים לתאריך שנבחר.<br>' + range + "<br>ניתן לבחור תאריך אחר או לייבא קובץ נתונים.</div>";
    return;
  }

  var team = calculateTeamMetrics(state.selectedDate);
  var prevDate = getPreviousDataDate(state.selectedDate);
  var prevTeam = prevDate ? calculateTeamMetrics(prevDate) : null;

  var trendDates = getTrendDates(state.selectedDate);
  var teamByDate = {};
  trendDates.forEach(function (d) { teamByDate[d] = calculateTeamMetrics(d); });

  // כל מדד מסווג פעם אחת, וההיררכיה נגזרת מהסיווג ולא מהעיצוב
  var cards = METRICS.map(function (m) {
    var info = team[m.key];
    return { metric: m, info: info, status: teamMetricStatus(info) };
  });

  /* מדד מוביל = מדד שדורש פעולה. אם אין כזה, החמור מבין הטעונים תשומת לב.
     מוגבל לשניים כדי שהמסך לא יחזור להיות שורה של כרטיסים שווי משקל. */
  var leads = cards.filter(function (c) { return c.status === "red"; });
  if (leads.length === 0) {
    var worst = cards.filter(function (c) { return c.status === "yellow"; })
      .sort(function (a, b) { return b.info.belowTarget - a.info.belowTarget; })[0];
    if (worst) leads = [worst];
  }
  leads = leads.slice(0, 2);
  var rest = cards.filter(function (c) { return leads.indexOf(c) < 0; });

  var changeTextFor = function (m) {
    var info = team[m.key];
    if (!prevTeam || prevTeam[m.key].average === null || info.average === null || prevTeam[m.key].average === 0) {
      return "אין נתוני השוואה";
    }
    var pct = (info.average - prevTeam[m.key].average) / prevTeam[m.key].average * 100;
    if (Math.abs(pct) < 0.05) return "ללא שינוי מיום העבודה הקודם";
    return (pct > 0 ? "עלייה" : "ירידה") + " של " + formatNumber(Math.abs(pct)) + "% מיום העבודה הקודם";
  };

  var html = "";

  if (leads.length > 0) {
    html += '<div class="lead-cards">' + leads.map(function (c) {
      var m = c.metric, info = c.info;
      var below = employeesBelowTarget(m, state.selectedDate);
      var namesText = below.length === 0 ? "" :
        below.slice(0, 3).map(function (e) { return escapeHtml(e.name); }).join(" · ") +
        (below.length > 3 ? " ועוד " + (below.length - 3) : "");

      return '<article class="metric-card lead-card st-' + c.status + '">' +
        '<div class="metric-card-head">' +
        '<h3 class="metric-name">' + m.label + "</h3>" +
        '<span class="status-chip chip-' + c.status + '"><span class="dot dot-' + c.status + '" aria-hidden="true"></span>' +
        (c.status === "red" ? "דורש פעולה" : "תשומת לב") + "</span></div>" +
        '<div class="lead-body">' +
        '<div class="lead-figure">' +
        '<span class="metric-value">' + formatValue(info.average === null ? null : Math.round(info.average * 10) / 10, m) + "</span>" +
        '<span class="metric-unit-note">ממוצע צוות · יעד ' + formatValue(m.target, m) + "</span>" +
        "</div>" +
        '<div class="lead-detail">' +
        buildDistributionBar(info) +
        '<p class="lead-who"><strong>' + info.belowTarget + " מתוך " + info.count + " מתחת ליעד:</strong> " + namesText + "</p>" +
        buildTeamSparkline(m, trendDates, teamByDate) +
        "</div></div>" +
        '<p class="metric-meta">' + changeTextFor(m) + "</p>" +
        "</article>";
    }).join("") + "</div>";
  }

  if (rest.length > 0) {
    html += '<div class="metric-strip">' + rest.map(function (c) {
      var m = c.metric, info = c.info;
      // שמות החורגים, כדי שגם מדד "צהוב" ברמת צוות יחשוף מי מאחוריו
      var below = employeesBelowTarget(m, state.selectedDate);
      var note;
      if (info.count === 0) note = "אין נתון";
      else if (below.length === 0) note = "כל הצוות ביעד";
      else {
        var names = below.slice(0, 2).map(function (e) { return escapeHtml(e.name); }).join(", ");
        if (below.length > 2) names += " +" + (below.length - 2);
        note = below.length + " מתחת ליעד: " + names;
      }

      return '<article class="strip-card st-' + c.status + '">' +
        '<h3 class="strip-name">' + m.label + "</h3>" +
        '<p class="strip-value">' + formatValue(info.average === null ? null : Math.round(info.average * 10) / 10, m) + "</p>" +
        '<p class="strip-target">יעד ' + formatValue(m.target, m) + "</p>" +
        buildDistributionBar(info) +
        '<p class="strip-note">' + note + "</p>" +
        "</article>";
    }).join("") + "</div>";
  }

  container.innerHTML = html;
}

function renderInsightsAndActions() {
  var records = getRecordsForDate(state.selectedDate);
  var insights = records.length ? generateInsights(state.selectedDate) : [];
  var skillsModel = buildSkillsModel();
  var scriptInsights = generateScriptInsights(skillsModel);

  renderInsights(insights, records.length > 0);

  var metricActions = generateManagerActions(state.selectedDate, insights);
  var scriptActions = generateScriptActions(skillsModel, scriptInsights, metricActions.length + 1);
  renderActions(metricActions.concat(scriptActions), records.length > 0);

  renderSkillsSection(skillsModel, scriptInsights);
}

function renderInsights(insights, hasData) {
  var container = el("insightsList");
  if (!hasData) {
    container.innerHTML = '<div class="empty-note">אין נתונים לתאריך שנבחר, ולכן לא ניתן להפיק תובנות.</div>';
    return;
  }
  if (insights.length === 0) {
    container.innerHTML = '<div class="empty-note">לא זוהו חריגות מהותיות היום — הצוות מתפקד בטווח היעדים. זה זמן טוב לחיזוק חיובי בתדריך.</div>';
    return;
  }
  container.innerHTML = insights.map(function (ins) {
    var urgencyClass = ins.urgency === "high" ? "urgency-high" : (ins.urgency === "medium" ? "urgency-medium" : "urgency-positive");
    var chipClass = ins.urgency === "high" ? "chip-red" : (ins.urgency === "medium" ? "chip-yellow" : "chip-green");
    return '<article class="insight-card ' + urgencyClass + '">' +
      '<div class="insight-head"><h3 class="insight-title">' + escapeHtml(ins.title) + "</h3>" +
      '<span class="status-chip ' + chipClass + '">דחיפות: ' + URGENCY_LABELS[ins.urgency] + "</span></div>" +
      '<p class="insight-text">' + escapeHtml(ins.explanation) + "</p>" +
      '<p class="insight-data">' + escapeHtml(ins.data) + "</p>" +
      '<p class="insight-action"><strong>פעולה מומלצת:</strong> ' + escapeHtml(ins.action) + "</p>" +
      "</article>";
  }).join("");
}

function renderActions(actions, hasData) {
  var tbody = el("actionsBody");
  if (actions.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">' +
      (hasData ? "אין פעולות מומלצות להיום — כל המדדים בטווח היעדים." : "אין נתונים לתאריך שנבחר.") +
      "</td></tr>";
    return;
  }
  var statuses = getActionStatuses();
  tbody.innerHTML = actions.map(function (a) {
    var current = statuses[a.id] || "לביצוע";
    return "<tr>" +
      '<td><span class="priority-badge">' + a.priority + "</span></td>" +
      "<td>" + escapeHtml(a.subject) + "</td>" +
      "<td>" + escapeHtml(a.reason) + "</td>" +
      "<td>" + escapeHtml(a.action) + "</td>" +
      "<td>" + escapeHtml(a.owner) + "</td>" +
      '<td><select class="status-select" data-action-id="' + escapeHtml(a.id) + '" aria-label="סטטוס הפעולה: ' + escapeHtml(a.subject) + '">' +
      ["לביצוע", "בטיפול", "הושלם"].map(function (s) {
        return '<option value="' + s + '"' + (s === current ? " selected" : "") + ">" + s + "</option>";
      }).join("") +
      "</select></td>" +
      "<td>" + formatDateHe(a.date) + "</td>" +
      "</tr>";
  }).join("");

  Array.prototype.forEach.call(tbody.querySelectorAll(".status-select"), function (sel) {
    applyStatusSelectClass(sel);
    sel.addEventListener("change", function () {
      setActionStatus(sel.getAttribute("data-action-id"), sel.value);
      applyStatusSelectClass(sel);
      showToast("סטטוס הפעולה עודכן", "success");
    });
    // מניעת פתיחת כרטיס חניכה בעת לחיצה על הרשימה
    sel.addEventListener("click", function (e) { e.stopPropagation(); });
  });
}

function applyStatusSelectClass(sel) {
  sel.classList.remove("sel-done", "sel-active");
  if (sel.value === "הושלם") sel.classList.add("sel-done");
  else if (sel.value === "בטיפול") sel.classList.add("sel-active");
}

/* ===== טבלת עובדים ===== */
var TABLE_COLUMNS = [
  { key: "name", label: "שם העובד" },
  { key: "score", label: "ציון ניהולי" },
  { key: "calls", label: "שיחות" },
  { key: "conversion", label: "אחוז תיאום" },
  { key: "quality", label: "איכות" },
  { key: "attendance", label: "נוכחות" },
  { key: "documentation", label: "שלמות תיעוד" },
  { key: "reds", label: "מדדים אדומים" },
  { key: "open", label: "פעולה" }
];

function buildEmployeeRows(date) {
  return getRecordsForDate(date).map(function (rec) {
    return {
      name: rec.employee,
      record: rec,
      score: calculateEmployeeScore(rec),
      reds: countRedMetrics(rec)
    };
  });
}

function sortEmployeeRows(rows) {
  var key = state.sortKey;
  var dir = state.sortDir === "asc" ? 1 : -1;
  rows.sort(function (a, b) {
    if (key === "name") return a.name.localeCompare(b.name, "he") * dir;
    var av, bv;
    if (key === "score") { av = a.score; bv = b.score; }
    else if (key === "reds") { av = a.reds; bv = b.reds; }
    else { av = a.record[key]; bv = b.record[key]; }
    // ערכים חסרים תמיד בסוף
    var aMissing = (av === null || av === undefined);
    var bMissing = (bv === null || bv === undefined);
    if (aMissing && bMissing) return 0;
    if (aMissing) return 1;
    if (bMissing) return -1;
    if (av === bv) return a.name.localeCompare(b.name, "he");
    return (av - bv) * dir;
  });
  return rows;
}

function renderEmployeeTableHead() {
  var head = el("employeeTableHead");
  head.innerHTML = TABLE_COLUMNS.map(function (col) {
    if (col.key === "open") return '<th scope="col">' + col.label + "</th>";
    var arrow = "";
    var ariaSort = "none";
    if (state.sortKey === col.key) {
      arrow = ' <span class="sort-arrow" aria-hidden="true">' + (state.sortDir === "asc" ? "▲" : "▼") + "</span>";
      ariaSort = state.sortDir === "asc" ? "ascending" : "descending";
    }
    return '<th scope="col" aria-sort="' + ariaSort + '"><button type="button" data-sort="' + col.key + '" aria-label="מיון לפי ' + col.label + '">' + col.label + arrow + "</button></th>";
  }).join("");

  Array.prototype.forEach.call(head.querySelectorAll("button[data-sort]"), function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-sort");
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortKey = key;
        state.sortDir = (key === "name") ? "asc" : "desc";
      }
      renderEmployeeTable();
    });
  });
}

function renderEmployeeTable() {
  renderEmployeeTableHead();
  var tbody = el("employeeTableBody");
  var rows = buildEmployeeRows(state.selectedDate);

  if (rows.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="9">אין נתונים לתאריך שנבחר.</td></tr>';
    return;
  }

  sortEmployeeRows(rows);

  tbody.innerHTML = rows.map(function (row) {
    var metricCells = METRICS.map(function (m) {
      var v = row.record[m.key];
      var status = calculateMetricStatus(v, m.target);
      return '<td><span class="cell-metric cell-' + status + '">' +
        '<span class="cell-value">' + formatValue(v, m) + "</span>" +
        '<span class="cell-status">' + STATUS_LABELS[status] + "</span></span></td>";
    }).join("");
    return '<tr tabindex="0" data-employee="' + escapeHtml(row.name) + '" aria-label="פתיחת כרטיס חניכה עבור ' + escapeHtml(row.name) + '">' +
      "<td><strong>" + escapeHtml(row.name) + "</strong></td>" +
      '<td class="score-cell">' + (row.score === null ? "אין נתון" : row.score) + "</td>" +
      metricCells +
      '<td><span class="reds-count' + (row.reds > 0 ? " has-reds" : "") + '">' + row.reds + "</span></td>" +
      '<td><button type="button" class="btn btn-secondary btn-open-card" data-employee="' + escapeHtml(row.name) + '">כרטיס חניכה</button></td>' +
      "</tr>";
  }).join("");

  Array.prototype.forEach.call(tbody.querySelectorAll("tr[data-employee]"), function (tr) {
    var name = tr.getAttribute("data-employee");
    tr.addEventListener("click", function () { openCoachingModal(name); });
    tr.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCoachingModal(name);
      }
    });
  });
  Array.prototype.forEach.call(tbody.querySelectorAll(".btn-open-card"), function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      openCoachingModal(btn.getAttribute("data-employee"));
    });
  });
}

/* ===== רינדור דוח הצבעים ===== */
function skillCountsText(c) {
  return '<span class="skill-counts" title="טוב מאוד: ' + c[1] + ', דורש שיפור: ' + c[2] + ', טעון תרגול: ' + c[3] + '">' +
    '<span class="sc-green">' + c[1] + "</span>·" +
    '<span class="sc-yellow">' + c[2] + "</span>·" +
    '<span class="sc-red">' + c[3] + "</span></span>";
}

function skillCellHtml(rating) {
  if (rating === null) {
    return '<span class="cell-metric cell-gray"><span class="cell-value">אין נתון</span></span>';
  }
  var status = SKILL_RATING_STATUS[rating];
  return '<span class="cell-metric cell-' + status + '"><span class="cell-value">' + SKILL_RATING_LABELS[rating] + "</span></span>";
}

function renderSkillsSection(model, scriptInsights) {
  var meta = el("skillsMeta");
  var totalSkills = model.stages.reduce(function (acc, s) { return acc + s.skills.length; }, 0);
  meta.textContent = model.assessDate
    ? "משוב אחרון: " + formatDateHe(model.assessDate) + " · " + model.employees.length + " נציגים · " + totalSkills + " מיומנויות ב־" + model.stages.length + " שלבי שיחה"
    : "אין נתוני משוב";

  // תובנות תסריט
  var strip = el("skillsInsights");
  if (scriptInsights.length === 0) {
    strip.innerHTML = '<div class="empty-note">אין תובנות תסריט — לא נמצאו נתוני משוב.</div>';
  } else {
    strip.innerHTML = scriptInsights.map(function (ins) {
      var urgencyClass = ins.urgency === "high" ? "urgency-high" : (ins.urgency === "medium" ? "urgency-medium" : "urgency-positive");
      var chipClass = ins.urgency === "high" ? "chip-red" : (ins.urgency === "medium" ? "chip-yellow" : "chip-green");
      return '<article class="insight-card script-insight ' + urgencyClass + '">' +
        '<div class="insight-head"><h3 class="insight-title">' + escapeHtml(ins.title) + "</h3>" +
        '<span class="status-chip ' + chipClass + '">דחיפות: ' + URGENCY_LABELS[ins.urgency] + "</span></div>" +
        '<p class="insight-text">' + escapeHtml(ins.explanation) + "</p>" +
        '<p class="insight-data">' + escapeHtml(ins.data) + "</p>" +
        '<p class="insight-action"><strong>פעולה מומלצת:</strong> ' + escapeHtml(ins.action) + "</p>" +
        "</article>";
    }).join("");
  }

  renderSkillsGaps(model);
  renderSkillsMatrix(model);
  applySkillsView();
}

/* תצוגת ברירת המחדל: רק החריגות. המטריצה המלאה נשארת זמינה בלחיצה,
   כי היא הדרך היחידה להשוות מיומנות אחת על פני כל הצוות. */
function renderSkillsGaps(model) {
  var box = el("skillsGaps");
  if (model.employees.length === 0) {
    box.innerHTML = '<div class="empty-note">אין נתוני משוב להצגה.</div>';
    return;
  }

  var totalRed = 0, totalYellow = 0, totalRated = 0;
  var rows = model.employees.map(function (emp) {
    var counts = employeeSkillCounts(model, emp);
    totalRed += counts[3];
    totalYellow += counts[2];
    totalRated += counts[1] + counts[2] + counts[3];
    return { employee: emp, counts: counts, reds: employeeRedSkills(model, emp) };
  }).filter(function (r) { return r.counts[3] > 0 || r.counts[2] > 0; });

  rows.sort(function (a, b) {
    if (b.counts[3] !== a.counts[3]) return b.counts[3] - a.counts[3];
    return b.counts[2] - a.counts[2];
  });

  var summary = '<p class="gaps-summary">' +
    (totalRed > 0
      ? '<strong class="gaps-red">' + totalRed + ' ברמת "טעון תרגול"</strong>'
      : '<strong class="gaps-ok">אין מיומנויות ברמת "טעון תרגול"</strong>') +
    ' <span class="fl-sep">·</span> ' + totalYellow + " דורשות שיפור" +
    ' <span class="fl-sep">·</span> ' + (totalRated - totalRed - totalYellow) + " תקינות" +
    " (מתוך " + totalRated + " דירוגים)</p>";

  if (rows.length === 0) {
    box.innerHTML = summary + '<div class="empty-note">כל המיומנויות מוטמעות במלואן.</div>';
    return;
  }

  box.innerHTML = summary + '<ul class="gaps-list">' + rows.map(function (r) {
    var chips = "";
    if (r.counts[3] > 0) chips += '<span class="status-chip chip-red">' + r.counts[3] + " טעון תרגול</span>";
    if (r.counts[2] > 0) chips += '<span class="status-chip chip-yellow">' + r.counts[2] + " דורש שיפור</span>";

    var skillsText = r.reds.length > 0
      ? r.reds.map(function (s) { return escapeHtml(s.skill); }).join(" · ")
      : "אין מיומנויות קריטיות — הפערים ברמת שיפור בלבד";

    return '<li class="gap-row"><button type="button" class="gap-btn" data-employee="' + escapeHtml(r.employee) + '" ' +
      'aria-label="פתיחת כרטיס חניכה של ' + escapeHtml(r.employee) + '">' +
      '<span class="gap-head"><span class="gap-name">' + escapeHtml(r.employee) + "</span>" + chips + "</span>" +
      '<span class="gap-skills">' + skillsText + "</span></button></li>";
  }).join("") + "</ul>";

  Array.prototype.forEach.call(box.querySelectorAll(".gap-btn"), function (btn) {
    btn.addEventListener("click", function () {
      openCoachingModal(btn.getAttribute("data-employee"));
    });
  });
}

function applySkillsView() {
  var expanded = !!state.skillsExpanded;
  el("skillsMatrixWrap").hidden = !expanded;
  el("skillsGaps").hidden = expanded;
  var btn = el("btnSkillsView");
  btn.textContent = expanded ? "הצג חריגות בלבד" : "הצג מטריצה מלאה";
  btn.setAttribute("aria-expanded", String(expanded));
}

function renderSkillsMatrix(model) {
  var thead = el("skillsTableHead");
  var tbody = el("skillsTableBody");

  if (model.employees.length === 0) {
    thead.innerHTML = "";
    tbody.innerHTML = '<tr class="empty-row"><td>אין נתוני משוב להצגה.</td></tr>';
    return;
  }

  // שורת כותרות ראשונה: שלבים; שנייה: מיומנויות או סיכום
  var row1 = '<th rowspan="2" scope="col" class="skills-name-col">נציג/ה</th>';
  var row2 = "";
  model.stages.forEach(function (stage, si) {
    var expanded = !!state.expandedStages[stage.name];
    var span = expanded ? stage.skills.length : 1;
    row1 += '<th colspan="' + span + '" class="stage-th ' + (expanded ? "stage-open" : "") + '">' +
      '<button type="button" data-stage="' + si + '" aria-expanded="' + expanded + '" aria-label="' + (expanded ? "כיווץ" : "הרחבת") + " שלב " + escapeHtml(stage.name) + '">' +
      escapeHtml(stage.name) + ' <span aria-hidden="true">' + (expanded ? "▾" : "◂") + "</span></button></th>";
    if (expanded) {
      stage.skills.forEach(function (skill) {
        row2 += '<th class="skill-th" scope="col">' + escapeHtml(skill) + "</th>";
      });
    } else {
      row2 += '<th class="skill-th skill-th-summary" scope="col">סיכום</th>';
    }
  });
  row1 += '<th rowspan="2" scope="col">טעון תרגול</th>';
  thead.innerHTML = "<tr>" + row1 + "</tr><tr>" + row2 + "</tr>";

  // שורות נציגים
  var bodyHtml = model.employees.map(function (emp) {
    var cells = "";
    model.stages.forEach(function (stage) {
      if (state.expandedStages[stage.name]) {
        stage.skills.forEach(function (skill) {
          cells += "<td>" + skillCellHtml(model.rating(emp, stage.name, skill)) + "</td>";
        });
      } else {
        var sum = stageSummaryFor(model, emp, stage);
        cells += '<td><span class="cell-metric cell-' + sum.status + '">' +
          '<span class="cell-value">' + STATUS_LABELS[sum.status] + "</span>" +
          '<span class="cell-status">' + skillCountsText(sum.counts) + "</span></span></td>";
      }
    });
    var redCount = employeeSkillCounts(model, emp)[3];
    return '<tr><td class="skills-name-col"><strong>' + escapeHtml(emp) + "</strong></td>" + cells +
      '<td><span class="reds-count' + (redCount > 0 ? " has-reds" : "") + '">' + redCount + "</span></td></tr>";
  }).join("");

  // שורת סיכום צוותית
  var footCells = "";
  model.stages.forEach(function (stage) {
    if (state.expandedStages[stage.name]) {
      stage.skills.forEach(function (skill) {
        footCells += "<td>" + skillCountsText(skillTeamCounts(model, stage.name, skill)) + "</td>";
      });
    } else {
      var stageCounts = { 1: 0, 2: 0, 3: 0 };
      stage.skills.forEach(function (skill) {
        var c = skillTeamCounts(model, stage.name, skill);
        stageCounts[1] += c[1]; stageCounts[2] += c[2]; stageCounts[3] += c[3];
      });
      footCells += "<td>" + skillCountsText(stageCounts) + "</td>";
    }
  });
  var totalReds = model.employees.reduce(function (acc, emp) { return acc + employeeSkillCounts(model, emp)[3]; }, 0);
  bodyHtml += '<tr class="skills-summary-row"><td class="skills-name-col"><strong>סיכום צוותי</strong></td>' + footCells +
    '<td><span class="reds-count' + (totalReds > 0 ? " has-reds" : "") + '">' + totalReds + "</span></td></tr>";

  tbody.innerHTML = bodyHtml;

  Array.prototype.forEach.call(thead.querySelectorAll("button[data-stage]"), function (btn) {
    btn.addEventListener("click", function () {
      var stage = model.stages[parseInt(btn.getAttribute("data-stage"), 10)];
      state.expandedStages[stage.name] = !state.expandedStages[stage.name];
      renderSkillsMatrix(model);
    });
  });
}

/* שלב המיקוד האישי נגזר מהנתונים: השלב שבו הפערים של העובד מרוכזים.
   דירוג 3 שוקל כפול מדירוג 2, כך ש"טעון תרגול" גובר על "דורש שיפור". */
function deriveSkillFocus(model, employee) {
  var worst = null;
  model.stages.forEach(function (stage) {
    var sum = stageSummaryFor(model, employee, stage);
    if (sum.rated === 0) return;
    var gapScore = (sum.counts[3] * 2 + sum.counts[2]) / sum.rated;
    if (gapScore > 0 && (!worst || gapScore > worst.gapScore)) {
      worst = { stage: stage.name, gapScore: gapScore, counts: sum.counts };
    }
  });
  if (!worst) return null;

  var parts = [];
  if (worst.counts[3] > 0) parts.push(worst.counts[3] + " טעון תרגול");
  if (worst.counts[2] > 0) parts.push(worst.counts[2] + " דורש שיפור");
  return { stage: worst.stage, reason: parts.join(", ") };
}

/* פאנל מיומנויות תסריט בכרטיס החניכה */
function renderCoachingSkills(model, employee) {
  var box = el("coachingSkills");
  if (model.employees.indexOf(employee) < 0) {
    box.innerHTML = '<span class="coaching-label">מיומנויות תסריט</span><p>אין נתוני משוב תסריט לעובד זה.</p>';
    return;
  }
  var counts = employeeSkillCounts(model, employee);
  var reds = employeeRedSkills(model, employee);
  var focus = deriveSkillFocus(model, employee);

  var html = '<span class="coaching-label">מיומנויות תסריט · משוב אחרון: ' + formatDateHe(model.assessDate) + "</span>" +
    '<p class="skills-balance">' +
    '<span class="status-chip chip-green">טוב מאוד: ' + counts[1] + "</span>" +
    '<span class="status-chip chip-yellow">דורש שיפור: ' + counts[2] + "</span>" +
    '<span class="status-chip chip-red">טעון תרגול: ' + counts[3] + "</span></p>";
  if (focus) {
    html += "<p><strong>שלב מיקוד אישי:</strong> " + escapeHtml(focus.stage) +
      " <span class=\"focus-why\">(" + escapeHtml(focus.reason) + ")</span></p>";
  }
  if (reds.length > 0) {
    html += "<p><strong>לתרגול מיידי:</strong> " + reds.map(function (r) { return escapeHtml(r.skill); }).join(" · ") + "</p>";
  } else {
    html += "<p>אין מיומנויות ברמת \"טעון תרגול\" — כל הכבוד.</p>";
  }
  box.innerHTML = html;
}

/* ===== כרטיס חניכה ===== */
var coachingState = { employee: null, dirty: false };

function getCoachingStore() {
  var saved = storageGet(STORAGE_KEYS.coaching);
  if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
  // בפתיחה ראשונה מוצגים כרטיסי הדגמה, כדי שמנגנון המעקב לא ייראה ריק
  return JSON.parse(JSON.stringify(DEMO_COACHING));
}

/* מעקבי חניכה שהגיע מועדם ולא נסגרו — ההבטחה שהמנהל נתן לעצמו ולא קיים */
function getDueFollowUps(referenceDate) {
  var store = getCoachingStore();
  var due = [];
  Object.keys(store).forEach(function (employee) {
    var card = store[employee];
    if (!card || card.status === "הושלם") return;
    if (typeof card.followDate !== "string" || !isValidDateString(card.followDate)) return;
    if (card.followDate > referenceDate) return;
    due.push({
      employee: employee,
      followDate: card.followDate,
      status: card.status || "לביצוע",
      goal: card.goal || "",
      daysLate: daysBetween(card.followDate, referenceDate)
    });
  });
  due.sort(function (a, b) { return b.daysLate - a.daysLate; });
  return due;
}

function daysBetween(fromIso, toIso) {
  var a = new Date(fromIso + "T00:00:00");
  var b = new Date(toIso + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

/* המלצת פעולה לפי המדד החלש */
var WEAK_METRIC_ACTIONS = {
  calls: "קביעת יעד שיחות יומי מדורג ומעקב בתדריך הבוקר",
  conversion: "האזנה לשתי שיחות ושיחת חניכה על סגירת תיאום",
  quality: "האזנה לשתי שיחות ושיחת חניכה",
  attendance: "בדיקה אישית עם העובד לגבי נוכחות",
  documentation: "מעבר על תיעוד שיחות יחד עם העובד"
};

function analyzeEmployee(record) {
  var best = null, worst = null;
  METRICS.forEach(function (m) {
    var v = record[m.key];
    if (typeof v !== "number" || !isFinite(v)) return;
    var ratio = v / m.target;
    if (!best || ratio > best.ratio) best = { metric: m, value: v, ratio: ratio };
    if (!worst || ratio < worst.ratio) worst = { metric: m, value: v, ratio: ratio };
  });
  return { best: best, worst: worst };
}

function openCoachingModal(employee) {
  var record = getEmployeeRecord(employee, state.selectedDate);
  if (!record) {
    showToast("לא נמצאו נתונים לעובד בתאריך שנבחר", "error");
    return;
  }

  coachingState.employee = employee;
  coachingState.dirty = false;

  el("coachingName").textContent = employee;
  el("coachingDateLabel").textContent = formatDateHe(state.selectedDate);

  var score = calculateEmployeeScore(record);
  el("coachingScore").innerHTML = (score === null ? "אין נתון" : score) + "<small>ציון ניהולי</small>";

  var analysis = analyzeEmployee(record);
  if (analysis.best) {
    el("coachingBestMetric").textContent = analysis.best.metric.label + " — " + formatValue(analysis.best.value, analysis.best.metric) + " (יעד " + formatValue(analysis.best.metric.target, analysis.best.metric) + ")";
    el("coachingStrength").textContent = analysis.best.ratio >= 1
      ? "ביצועים חזקים במדד " + analysis.best.metric.label + ", מעל היעד. אפשר למנף לחניכת עמיתים."
      : "המדד הקרוב ביותר ליעד הוא " + analysis.best.metric.label + " — בסיס טוב לבניית הצלחה.";
  } else {
    el("coachingBestMetric").textContent = "אין נתון";
    el("coachingStrength").textContent = "אין נתון";
  }
  if (analysis.worst) {
    el("coachingWorstMetric").textContent = analysis.worst.metric.label + " — " + formatValue(analysis.worst.value, analysis.worst.metric) + " (יעד " + formatValue(analysis.worst.metric.target, analysis.worst.metric) + ")";
    el("coachingWeakness").textContent = analysis.worst.ratio >= 1
      ? "כל המדדים בטווח היעד — מיקוד בשימור והתמקצעות."
      : "הפער המרכזי הוא במדד " + analysis.worst.metric.label + " (" + formatNumber((1 - analysis.worst.ratio) * 100) + "% מתחת ליעד).";
    el("coachingAction").textContent = analysis.worst.ratio >= 1
      ? "חיזוק חיובי בתדריך הבוקר ושיחת שימור קצרה"
      : WEAK_METRIC_ACTIONS[analysis.worst.metric.key];
  } else {
    el("coachingWorstMetric").textContent = "אין נתון";
    el("coachingWeakness").textContent = "אין נתון";
    el("coachingAction").textContent = "השלמת נתונים לעובד";
  }

  // מיומנויות תסריט מתוך דוח הצבעים
  var skillsModel = buildSkillsModel();
  renderCoachingSkills(skillsModel, employee);
  var redSkills = employeeRedSkills(skillsModel, employee);

  // טעינת נתונים שמורים של הכרטיס
  var stored = getCoachingStore()[employee] || {};
  var defaultGoal;
  if (redSkills.length > 0) {
    defaultGoal = "תרגול \"" + redSkills[0].skill + "\" עד המשוב הבא";
  } else if (analysis.worst && analysis.worst.ratio < 1) {
    defaultGoal = "העלאת " + analysis.worst.metric.label + " ל־" + formatValue(analysis.worst.metric.target, analysis.worst.metric) + " עד סוף השבוע";
  } else {
    defaultGoal = "שימור עמידה בכל היעדים גם בשבוע הקרוב";
  }
  el("coachingGoal").value = typeof stored.goal === "string" ? stored.goal : defaultGoal;
  el("coachingNote").value = typeof stored.note === "string" ? stored.note : "";
  el("coachingStatus").value = ["לביצוע", "בטיפול", "הושלם"].indexOf(stored.status) >= 0 ? stored.status : "לביצוע";
  el("coachingFollowDate").value = (typeof stored.followDate === "string" && isValidDateString(stored.followDate)) ? stored.followDate : "";
  el("coachingFollowDate").classList.remove("field-error");

  renderTrendCharts(employee);

  el("coachingBackdrop").hidden = false;
  document.body.style.overflow = "hidden";
  el("coachingBackdrop").scrollTop = 0;
  // פוקוס על החלון עצמו כדי שהכרטיס ייפתח מראשו ולא יגלול לכפתורים
  try {
    el("coachingModal").focus({ preventScroll: true });
  } catch (e) {
    el("coachingModal").focus();
  }
}

function closeCoachingModal(force) {
  if (!force && coachingState.dirty) {
    showConfirm("סגירה ללא שמירה", "בוצעו שינויים בכרטיס שלא נשמרו. לסגור בכל זאת?", "סגירה ללא שמירה").then(function (ok) {
      if (ok) closeCoachingModal(true);
    });
    return;
  }
  el("coachingBackdrop").hidden = true;
  document.body.style.overflow = "";
  coachingState.employee = null;
  coachingState.dirty = false;
}

function saveCoachingCard() {
  var followDate = el("coachingFollowDate").value.trim();
  if (followDate !== "" && !isValidDateString(followDate)) {
    el("coachingFollowDate").classList.add("field-error");
    showToast("תאריך המעקב אינו תקין — יש לבחור תאריך בפורמט תקין", "error");
    return;
  }
  el("coachingFollowDate").classList.remove("field-error");

  var store = getCoachingStore();
  store[coachingState.employee] = {
    goal: el("coachingGoal").value.trim(),
    note: el("coachingNote").value.trim(),
    status: el("coachingStatus").value,
    followDate: followDate
  };
  storageSet(STORAGE_KEYS.coaching, store);
  coachingState.dirty = false;
  showToast("כרטיס החניכה נשמר", "success");
}

/* הדפסה: דוח מלא או תדריך בוקר מקוצר */
function printReport(mode) {
  var anon = mode === "briefing" && el("anonBriefing") && el("anonBriefing").checked;
  if (mode === "briefing") document.body.classList.add("printing-briefing");
  if (anon) maskEmployeeNames();

  var cleanup = function () {
    document.body.classList.remove("printing-briefing");
    if (anon) restoreEmployeeNames();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  setTimeout(cleanup, 2000);
}

/* אנונימיזציה לתדריך צוותי: החלפת שמות מלאים בראשי תיבות, כדי שכשל אישי
   לא ייחשף בשמו מול הצוות. המנהל עדיין מפענח; ההצגה הקבוצתית לא ממפה-ומביישת. */
var _nameRestore = [];
function maskName(fullName) {
  var parts = fullName.trim().split(/\s+/);
  return parts.map(function (p) { return p.charAt(0) + "׳"; }).join(" ");
}
function maskEmployeeNames() {
  var names = {};
  state.records.forEach(function (r) { names[r.employee] = maskName(r.employee); });
  var list = Object.keys(names).sort(function (a, b) { return b.length - a.length; }); // ארוך קודם, למניעת חפיפות
  if (list.length === 0) return;

  var walker = document.createTreeWalker(el("appMain"), NodeFilter.SHOW_TEXT, null);
  var nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  nodes.forEach(function (node) {
    var text = node.nodeValue, out = text;
    list.forEach(function (n) { if (out.indexOf(n) >= 0) out = out.split(n).join(names[n]); });
    if (out !== text) { _nameRestore.push([node, text]); node.nodeValue = out; }
  });
}
function restoreEmployeeNames() {
  _nameRestore.forEach(function (pair) { pair[0].nodeValue = pair[1]; });
  _nameRestore = [];
}

/* מטריצת המיומנויות מודפסת תמיד מכווצת לרמת שלב — דוח ההדפסה הוא תמצית,
   לא כלי ביקורת מיומנויות. פועל גם בהדפסה דרך Ctrl+P ולא רק מהכפתור. */
function bindPrintCollapse() {
  var savedStages = null;

  window.addEventListener("beforeprint", function () {
    if (savedStages !== null) return;
    var hasExpanded = Object.keys(state.expandedStages).some(function (k) { return state.expandedStages[k]; });
    if (!hasExpanded) return;
    savedStages = state.expandedStages;
    state.expandedStages = {};
    renderSkillsMatrix(buildSkillsModel());
  });

  window.addEventListener("afterprint", function () {
    if (savedStages === null) return;
    state.expandedStages = savedStages;
    savedStages = null;
    renderSkillsMatrix(buildSkillsModel());
  });
}

function printCoachingCard() {
  document.body.classList.add("printing-coaching");
  var cleanup = function () {
    document.body.classList.remove("printing-coaching");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  // גיבוי למקרה ש־afterprint לא נורה
  setTimeout(cleanup, 2000);
}

/* ===== תרשימי מגמה (SVG פנימי, ללא ספריות) ===== */
function renderTrendCharts(employee) {
  var container = el("trendCharts");
  var dates = getTrendDates(state.selectedDate);

  container.innerHTML = METRICS.map(function (m) {
    var points = dates.map(function (d) {
      var r = getEmployeeRecord(employee, d);
      var v = r ? r[m.key] : null;
      return { date: d, value: (typeof v === "number" && isFinite(v)) ? v : null };
    });

    var values = points.filter(function (p) { return p.value !== null; }).map(function (p) { return p.value; });
    var maxVal = Math.max(m.target, values.length ? Math.max.apply(null, values) : m.target) * 1.12;

    var W = 340, H = 92, chartTop = 14, chartBottom = 74, labelY = 88;
    var chartHeight = chartBottom - chartTop;
    var n = points.length;
    var slot = W / n;
    var barWidth = Math.min(30, slot * 0.55);

    var targetY = chartBottom - (m.target / maxVal) * chartHeight;

    var bars = points.map(function (p, i) {
      var cx = slot * i + slot / 2;
      var dateLabel = p.date.slice(8, 10) + "/" + p.date.slice(5, 7);
      if (p.value === null) {
        return '<text class="t-missing" x="' + cx + '" y="' + (chartBottom - 4) + '" text-anchor="middle" font-size="9">אין נתון</text>' +
          '<text class="t-day" x="' + cx + '" y="' + labelY + '" text-anchor="middle" font-size="8.5">' + dateLabel + "</text>";
      }
      var status = calculateMetricStatus(p.value, m.target);
      var h = Math.max((p.value / maxVal) * chartHeight, 2);
      var y = chartBottom - h;
      return '<rect class="t-bar bar-' + status + '" x="' + (cx - barWidth / 2) + '" y="' + y + '" width="' + barWidth + '" height="' + h + '" rx="2.5">' +
        "<title>" + dateLabel + ": " + formatValue(p.value, m) + " (" + STATUS_LABELS[status] + ")</title></rect>" +
        '<text class="t-val" x="' + cx + '" y="' + (y - 3) + '" text-anchor="middle" font-size="9">' + formatNumber(p.value) + "</text>" +
        '<text class="t-day" x="' + cx + '" y="' + labelY + '" text-anchor="middle" font-size="8.5">' + dateLabel + "</text>";
    }).join("");

    var svg = '<svg class="trend-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="מגמת ' + m.label + ' בשבעת ימי הנתונים האחרונים">' +
      '<line class="t-axis" x1="0" y1="' + chartBottom + '" x2="' + W + '" y2="' + chartBottom + '" stroke-width="1"></line>' +
      '<line class="t-target" x1="0" y1="' + targetY + '" x2="' + W + '" y2="' + targetY + '" stroke-width="1" stroke-dasharray="5 4"></line>' +
      bars +
      "</svg>";

    return '<div class="trend-chart">' +
      '<p class="trend-chart-title"><span>' + m.label + "</span><small>יעד: " + formatValue(m.target, m) + "</small></p>" +
      '<div class="trend-svg-wrap">' + svg + "</div></div>";
  }).join("");
}

/* ===== דוח צבעים: מודל, אגרגציות ותובנות ===== */
function isValidSkillRow(row) {
  return row && typeof row === "object" &&
    typeof row.date === "string" && isValidDateString(row.date) &&
    typeof row.employee === "string" && row.employee.trim() !== "" &&
    typeof row.stage === "string" && row.stage.trim() !== "" &&
    typeof row.skill === "string" && row.skill.trim() !== "" &&
    (row.rating === 1 || row.rating === 2 || row.rating === 3);
}

/* בניית מודל המשובים מהאחסון או מנתוני הדמו:
   שלבים ומיומנויות לפי סדר הופעה, מיפוי עובד+מיומנות -> דירוג */
function buildSkillsModel() {
  var saved = storageGet(STORAGE_KEYS.skills);
  var rows;
  if (saved && Array.isArray(saved.rows) && saved.rows.length > 0 && saved.rows.every(isValidSkillRow)) {
    rows = saved.rows;
  } else {
    if (saved !== null && saved !== undefined) storageRemove(STORAGE_KEYS.skills);
    rows = buildDemoSkillRows();
  }

  var stages = [];
  var stageIndex = {};
  var employees = [];
  var seenEmp = {};
  var ratings = {};
  var maxDate = null;

  rows.forEach(function (row) {
    if (!stageIndex.hasOwnProperty(row.stage)) {
      stageIndex[row.stage] = stages.length;
      stages.push({ name: row.stage, skills: [] });
    }
    var stage = stages[stageIndex[row.stage]];
    if (stage.skills.indexOf(row.skill) < 0) stage.skills.push(row.skill);
    if (!seenEmp[row.employee]) {
      seenEmp[row.employee] = true;
      employees.push(row.employee);
    }
    // המפתח כולל את השלב — מיומנות באותו שם בשני שלבים שונים לא תתמזג/תידרס
    ratings[row.employee + "|" + row.stage + "|" + row.skill] = row.rating;
    if (maxDate === null || row.date > maxDate) maxDate = row.date;
  });

  return {
    assessDate: maxDate,
    stages: stages,
    employees: employees,
    rating: function (emp, stage, skill) {
      var key = emp + "|" + stage + "|" + skill;
      return ratings.hasOwnProperty(key) ? ratings[key] : null;
    }
  };
}

/* סטטוס שלב לעובד: הגרוע מבין המיומנויות + ספירות */
function stageSummaryFor(model, employee, stage) {
  var counts = { 1: 0, 2: 0, 3: 0, missing: 0 };
  stage.skills.forEach(function (skill) {
    var r = model.rating(employee, stage.name, skill);
    if (r === null) counts.missing++;
    else counts[r]++;
  });
  var rated = counts[1] + counts[2] + counts[3];
  var status = "none";
  if (rated > 0) status = counts[3] > 0 ? "red" : (counts[2] > 0 ? "yellow" : "green");
  return { counts: counts, rated: rated, status: status };
}

/* ספירות צוותיות למיומנות אחת (בתוך שלב מסוים) */
function skillTeamCounts(model, stageName, skill) {
  var counts = { 1: 0, 2: 0, 3: 0 };
  model.employees.forEach(function (emp) {
    var r = model.rating(emp, stageName, skill);
    if (r !== null) counts[r]++;
  });
  counts.rated = counts[1] + counts[2] + counts[3];
  return counts;
}

function employeeRedSkills(model, employee) {
  var reds = [];
  model.stages.forEach(function (stage) {
    stage.skills.forEach(function (skill) {
      if (model.rating(employee, stage.name, skill) === 3) reds.push({ stage: stage.name, skill: skill });
    });
  });
  return reds;
}

function employeeSkillCounts(model, employee) {
  var counts = { 1: 0, 2: 0, 3: 0 };
  model.stages.forEach(function (stage) {
    stage.skills.forEach(function (skill) {
      var r = model.rating(employee, stage.name, skill);
      if (r !== null) counts[r]++;
    });
  });
  return counts;
}

/* חוקי תובנות התסריט (מנגנון חוקים מקומי, ללא AI חיצוני) */
function generateScriptInsights(model) {
  if (!model || model.employees.length === 0) return [];
  var insights = [];

  /* חוק 1: מיומנות שרוב הצוות אינו מבצע (אדום אצל 40% ומעלה) */
  var worstRed = null;
  /* חוק 3: מיומנות בהטמעה חלקית (צהוב אצל 60% ומעלה, ללא אדומים) */
  var worstYellow = null;
  var fullyGreen = [];

  model.stages.forEach(function (stage) {
    stage.skills.forEach(function (skill) {
      var c = skillTeamCounts(model, stage.name, skill);
      if (c.rated === 0) return;
      var redPct = c[3] / c.rated;
      var yellowPct = c[2] / c.rated;
      if (redPct >= 0.4 && (!worstRed || redPct > worstRed.pct)) {
        worstRed = { skill: skill, stage: stage.name, counts: c, pct: redPct };
      }
      if (c[3] === 0 && yellowPct >= 0.6 && (!worstYellow || yellowPct > worstYellow.pct)) {
        worstYellow = { skill: skill, stage: stage.name, counts: c, pct: yellowPct };
      }
      if (c.rated >= 2 && c[1] === c.rated) fullyGreen.push(skill);
    });
  });

  if (worstRed) {
    insights.push({
      rule: "teamSkillRed", priority: 1, urgency: "high", employee: null,
      title: "פער צוותי בתסריט — " + worstRed.skill,
      explanation: worstRed.counts[3] + " מתוך " + worstRed.counts.rated + " נציגים אינם מבצעים את המיומנות \"" + worstRed.skill + "\" (שלב: " + worstRed.stage + "). נדרש טיפול צוותי.",
      data: "טוב מאוד: " + worstRed.counts[1] + " · דורש שיפור: " + worstRed.counts[2] + " · טעון תרגול: " + worstRed.counts[3],
      action: "רענון תסריט ממוקד של עשר דקות בתדריך הבוקר"
    });
  }

  /* חוק 2: עובד עם שלוש מיומנויות אדומות או יותר */
  var repCandidates = [];
  model.employees.forEach(function (emp) {
    var reds = employeeRedSkills(model, emp);
    if (reds.length >= 3) repCandidates.push({ employee: emp, reds: reds });
  });
  repCandidates.sort(function (a, b) { return b.reds.length - a.reds.length; });
  if (repCandidates.length > 0) {
    var rc = repCandidates[0];
    insights.push({
      rule: "repSkillReds", priority: 2, urgency: "high", employee: rc.employee,
      title: "ריבוי פערי תסריט — " + rc.employee,
      explanation: "במשוב האחרון נמצאו " + rc.reds.length + " מיומנויות ברמת \"טעון תרגול\". מומלצת חניכה ממוקדת תסריט.",
      data: rc.reds.slice(0, 3).map(function (r) { return r.skill + " (" + r.stage + ")"; }).join(" · ") + (rc.reds.length > 3 ? " ועוד" : ""),
      action: "שיחת חניכה ממוקדת תסריט עם האזנה לשיחה"
    });
  }

  if (worstYellow) {
    insights.push({
      rule: "teamSkillYellow", priority: 3, urgency: "medium", employee: null,
      title: "הטמעה חלקית — " + worstYellow.skill,
      explanation: worstYellow.counts[2] + " מתוך " + worstYellow.counts.rated + " נציגים מבצעים את \"" + worstYellow.skill + "\" באופן חלקי (שלב: " + worstYellow.stage + ").",
      data: "טוב מאוד: " + worstYellow.counts[1] + " · דורש שיפור: " + worstYellow.counts[2] + " · טעון תרגול: 0",
      action: "תרגול קצר של המיומנות בתדריך הבוקר"
    });
  }

  /* חוק 4: מיומנויות שמוטמעות במלואן — חיזוק חיובי */
  if (fullyGreen.length > 0) {
    insights.push({
      rule: "skillsAllGreen", priority: 4, urgency: "positive", employee: null,
      title: fullyGreen.length === 1 ? "מיומנות שמוטמעת במלואה" : fullyGreen.length + " מיומנויות מוטמעות במלואן",
      explanation: "כל הנציגים ברמת \"טוב מאוד\" — שווה לציין זאת לצוות ולשמר.",
      data: fullyGreen.slice(0, 3).join(" · ") + (fullyGreen.length > 3 ? " ועוד" : ""),
      action: "חיזוק חיובי בתדריך הבוקר"
    });
  }

  return insights.slice(0, 3);
}

/* פעולות מנהל הנגזרות מתובנות התסריט (עד שתיים, ללא חיוביות) */
function generateScriptActions(model, scriptInsights, startPriority) {
  return scriptInsights
    .filter(function (ins) { return ins.urgency !== "positive"; })
    .slice(0, 2)
    .map(function (ins, idx) {
      return {
        id: "skills|" + (model.assessDate || "none") + "|" + ins.rule + "|" + (ins.employee || "team"),
        priority: startPriority + idx,
        urgency: ins.urgency,
        subject: ins.employee || "כלל הצוות — תסריט",
        reason: reasonWithoutName(ins.title, ins.employee),
        action: ins.action,
        owner: "מנהל המוקד",
        date: model.assessDate || state.selectedDate
      };
    });
}

/* ===== ייבוא CSV ===== */
var CSV_COLUMNS = ["date", "employee", "calls", "conversion", "quality", "attendance", "documentation"];
var PERCENT_COLUMNS = ["conversion", "quality", "attendance", "documentation"];

function parseCsvLine(line) {
  var fields = [];
  var current = "";
  var inQuotes = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { current += '"'; i++; }
        else inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields.map(function (f) { return f.trim(); });
}

/* בדיקת שורה אחת; מחזיר {record} או {error} */
function validateCsvRow(fields, header, lineNumber) {
  if (fields.length !== header.length) {
    return { error: "שורה " + lineNumber + ": מספר העמודות (" + fields.length + ") אינו תואם לכותרת (" + header.length + ")" };
  }
  var row = {};
  header.forEach(function (col, i) { row[col] = fields[i]; });

  if (!isValidDateString(row.date)) {
    return { error: "שורה " + lineNumber + ": תאריך לא תקין \"" + row.date + "\" (נדרש YYYY-MM-DD)" };
  }
  if (!row.employee || row.employee.trim() === "") {
    return { error: "שורה " + lineNumber + ": שם עובד חסר" };
  }

  var record = { date: row.date, employee: row.employee.trim() };
  var numberPattern = /^-?\d+(\.\d+)?$/;

  for (var i = 0; i < CSV_COLUMNS.length; i++) {
    var col = CSV_COLUMNS[i];
    if (col === "date" || col === "employee") continue;
    var raw = row[col];
    if (raw === "" || raw === undefined) {
      record[col] = null; // ערך חסר — לא ייחשב כ־0
      continue;
    }
    if (!numberPattern.test(raw)) {
      return { error: "שורה " + lineNumber + ": ערך לא מספרי בעמודה " + col + " (\"" + raw + "\")" };
    }
    var num = parseFloat(raw);
    if (col === "calls" && num < 0) {
      return { error: "שורה " + lineNumber + ": מספר שיחות שלילי אינו תקין" };
    }
    if (PERCENT_COLUMNS.indexOf(col) >= 0 && (num < 0 || num > 100)) {
      return { error: "שורה " + lineNumber + ": הערך בעמודה " + col + " חייב להיות בין 0 ל־100" };
    }
    record[col] = num;
  }
  return { record: record };
}

function parseCsvText(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // הסרת BOM
  var lines = text.split(/\r\n|\r|\n/);

  var nonEmpty = lines.map(function (line, idx) { return { line: line, num: idx + 1 }; })
    .filter(function (item) { return item.line.trim() !== ""; });

  if (nonEmpty.length === 0) {
    return { errors: ["הקובץ ריק — לא נמצאו נתונים"] };
  }

  var header = parseCsvLine(nonEmpty[0].line).map(function (h) { return h.toLowerCase(); });
  var missing = CSV_COLUMNS.filter(function (col) { return header.indexOf(col) < 0; });
  if (missing.length > 0) {
    return { errors: ["חסרות עמודות חובה בקובץ: " + missing.join(", ")] };
  }

  if (nonEmpty.length === 1) {
    return { errors: ["הקובץ מכיל כותרת בלבד ללא שורות נתונים"] };
  }

  var errors = [];
  var byKey = {};
  var duplicates = 0;
  var order = [];

  for (var i = 1; i < nonEmpty.length; i++) {
    var item = nonEmpty[i];
    var result = validateCsvRow(parseCsvLine(item.line), header, item.num);
    if (result.error) {
      errors.push(result.error);
      continue;
    }
    var key = result.record.date + "|" + result.record.employee;
    if (byKey[key]) {
      duplicates++; // שורה כפולה — השורה האחרונה גוברת
    } else {
      order.push(key);
    }
    byKey[key] = result.record;
  }

  if (errors.length > 0) return { errors: errors };

  var records = order.map(function (key) { return byKey[key]; });
  if (records.length === 0) return { errors: ["לא נמצאו שורות נתונים תקינות בקובץ"] };

  return { records: records, duplicates: duplicates };
}

/* ===== ייבוא CSV של משובי תסריט ===== */
var SKILLS_CSV_COLUMNS = ["date", "employee", "stage", "skill", "rating"];

/* זיהוי סוג הקובץ לפי הכותרת: משובים או מדדים */
function detectCsvKind(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  var lines = text.split(/\r\n|\r|\n/);
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== "") {
      var header = parseCsvLine(lines[i]).map(function (h) { return h.toLowerCase(); });
      return (header.indexOf("rating") >= 0 && header.indexOf("skill") >= 0) ? "skills" : "metrics";
    }
  }
  return "metrics";
}

function validateSkillsCsvRow(fields, header, lineNumber) {
  if (fields.length !== header.length) {
    return { error: "שורה " + lineNumber + ": מספר העמודות (" + fields.length + ") אינו תואם לכותרת (" + header.length + ")" };
  }
  var row = {};
  header.forEach(function (col, i) { row[col] = fields[i]; });

  if (!isValidDateString(row.date)) {
    return { error: "שורה " + lineNumber + ": תאריך לא תקין \"" + row.date + "\" (נדרש YYYY-MM-DD)" };
  }
  if (!row.employee || row.employee.trim() === "") return { error: "שורה " + lineNumber + ": שם עובד חסר" };
  if (!row.stage || row.stage.trim() === "") return { error: "שורה " + lineNumber + ": שם שלב חסר" };
  if (!row.skill || row.skill.trim() === "") return { error: "שורה " + lineNumber + ": שם מיומנות חסר" };

  var rating = parseFloat(row.rating);
  if (!/^\d+(\.0+)?$/.test(String(row.rating).trim()) || [1, 2, 3].indexOf(rating) < 0) {
    return { error: "שורה " + lineNumber + ": דירוג חייב להיות 1, 2 או 3 (התקבל \"" + row.rating + "\")" };
  }

  return { record: { date: row.date, employee: row.employee.trim(), stage: row.stage.trim(), skill: row.skill.trim(), rating: rating } };
}

function parseSkillsCsvText(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  var lines = text.split(/\r\n|\r|\n/);
  var nonEmpty = lines.map(function (line, idx) { return { line: line, num: idx + 1 }; })
    .filter(function (item) { return item.line.trim() !== ""; });

  if (nonEmpty.length === 0) return { errors: ["הקובץ ריק — לא נמצאו נתונים"] };

  var header = parseCsvLine(nonEmpty[0].line).map(function (h) { return h.toLowerCase(); });
  var missing = SKILLS_CSV_COLUMNS.filter(function (col) { return header.indexOf(col) < 0; });
  if (missing.length > 0) return { errors: ["חסרות עמודות חובה בקובץ המשובים: " + missing.join(", ")] };
  if (nonEmpty.length === 1) return { errors: ["הקובץ מכיל כותרת בלבד ללא שורות נתונים"] };

  var errors = [];
  var byKey = {};
  var order = [];
  var duplicates = 0;

  for (var i = 1; i < nonEmpty.length; i++) {
    var result = validateSkillsCsvRow(parseCsvLine(nonEmpty[i].line), header, nonEmpty[i].num);
    if (result.error) { errors.push(result.error); continue; }
    // כפילות נחשבת רק כשעובד+שלב+מיומנות זהים — לא כשאותה מיומנות מופיעה בשני שלבים
    var key = result.record.employee + "|" + result.record.stage + "|" + result.record.skill;
    if (byKey[key]) duplicates++;
    else order.push(key);
    byKey[key] = result.record;
  }

  if (errors.length > 0) return { errors: errors };
  var rows = order.map(function (key) { return byKey[key]; });
  if (rows.length === 0) return { errors: ["לא נמצאו שורות משוב תקינות בקובץ"] };
  return { rows: rows, duplicates: duplicates };
}

function handleSkillsImport(text) {
  var result;
  try {
    result = parseSkillsCsvText(text);
  } catch (e) {
    showToast("הקובץ אינו בפורמט תקין", "error");
    return;
  }
  if (result.errors) {
    var shown = result.errors.slice(0, 3).join("\n");
    if (result.errors.length > 3) shown += "\n(ועוד " + (result.errors.length - 3) + " שגיאות)";
    showToast("קובץ המשובים אינו תקין:\n" + shown, "error");
    return;
  }
  showConfirm(
    "ייבוא דוח צבעים",
    "נמצאו " + result.rows.length + " שורות משוב תקינות. הייבוא יחליף את נתוני דוח הצבעים הקיימים. להמשיך?",
    "ייבוא והחלפה"
  ).then(function (ok) {
    if (!ok) return;
    storageSet(STORAGE_KEYS.skills, { rows: result.rows });
    state.expandedStages = {};
    renderDashboard();
    showToast("דוח הצבעים עודכן בהצלחה", "success");
    if (result.duplicates > 0) {
      showToast("אזהרה: אותרו " + result.duplicates + " שורות כפולות (אותו עובד ומיומנות) — נשמרה השורה האחרונה", "warn");
    }
  });
}

function importCsv(file) {
  var reader = new FileReader();
  reader.onerror = function () {
    showToast("שגיאה בקריאת הקובץ מהמחשב", "error");
  };
  reader.onload = function () {
    var text = String(reader.result);
    if (detectCsvKind(text) === "skills") {
      handleSkillsImport(text);
      return;
    }
    var result;
    try {
      result = parseCsvText(text);
    } catch (e) {
      showToast("הקובץ אינו בפורמט תקין", "error");
      return;
    }

    if (result.errors) {
      var shown = result.errors.slice(0, 3).join("\n");
      if (result.errors.length > 3) shown += "\n(ועוד " + (result.errors.length - 3) + " שגיאות)";
      showToast("הקובץ אינו בפורמט תקין:\n" + shown, "error");
      return;
    }

    showConfirm(
      "ייבוא נתונים",
      "נמצאו " + result.records.length + " שורות נתונים תקינות. הייבוא יחליף את הנתונים הקיימים במערכת. להמשיך?",
      "ייבוא והחלפה"
    ).then(function (ok) {
      if (!ok) return;
      state.records = result.records;
      saveData();
      var dates = getAllDates();
      state.selectedDate = dates[dates.length - 1];
      storageSet(STORAGE_KEYS.selectedDate, state.selectedDate);
      el("dateInput").value = state.selectedDate;
      renderDashboard();
      showToast("הנתונים נטענו בהצלחה", "success");
      if (result.duplicates > 0) {
        showToast("אזהרה: אותרו " + result.duplicates + " שורות כפולות (אותו עובד ותאריך) — נשמרה השורה האחרונה עבור כל כפילות", "warn");
      }
    });
  };
  reader.readAsText(file, "utf-8");
}

function downloadCsvFile(content, filename) {
  // תו BOM בתחילת הקובץ כדי ש־Excel יזהה עברית ב־UTF-8
  var blob = new Blob([String.fromCharCode(0xFEFF) + content], { type: "text/csv;charset=utf-8" });
  var url = URL.createObjectURL(blob);
  var link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  showToast("תבנית ה־CSV הורדה למחשב", "success");
}

function downloadCsvTemplate() {
  downloadCsvFile(
    "date,employee,calls,conversion,quality,attendance,documentation\r\n" +
    "2026-07-20,דניאל כהן,63,68,91,100,95\r\n" +
    "2026-07-20,מאיה לוי,71,56,78,95,88\r\n",
    "tavnit-netunim.csv"
  );
}

function downloadSkillsCsvTemplate() {
  downloadCsvFile(
    "date,employee,stage,skill,rating\r\n" +
    "2026-07-20,דניאל כהן,פתיחה,הצגה עצמית,1\r\n" +
    "2026-07-20,דניאל כהן,פתיחה,ברכת ברוך הבא,2\r\n" +
    "2026-07-20,מאיה לוי,סגירה ותיאום,יצירת מחויבות להגעה,3\r\n",
    "tavnit-mishovim.csv"
  );
}

/* ===== איפוס ===== */
function resetDemoData() {
  showConfirm(
    "איפוס נתוני הדגמה",
    "האיפוס ימחק נתונים שיובאו, סטטוסים של פעולות והערות מנהל, ויחזיר את המערכת לנתוני הדוגמה המקוריים. להמשיך?",
    "איפוס"
  ).then(function (ok) {
    if (!ok) return;
    storageRemove(STORAGE_KEYS.data);
    storageRemove(STORAGE_KEYS.actions);
    storageRemove(STORAGE_KEYS.coaching);
    storageRemove(STORAGE_KEYS.skills);
    storageRemove(STORAGE_KEYS.selectedDate);
    state.records = DEMO_DATA.slice();
    state.sortKey = "score";
    state.sortDir = "desc";
    state.expandedStages = {};
    var dates = getAllDates();
    state.selectedDate = dates[dates.length - 1];
    el("dateInput").value = state.selectedDate;
    renderDashboard();
    showToast("נתוני ההדגמה שוחזרו", "success");
  });
}

/* ===== חלון אישור (Promise) ===== */
var confirmResolve = null;

function showConfirm(title, message, okLabel) {
  return new Promise(function (resolve) {
    confirmResolve = resolve;
    el("confirmTitle").textContent = title;
    el("confirmText").textContent = message;
    el("confirmOk").textContent = okLabel || "אישור";
    el("confirmBackdrop").hidden = false;
    el("confirmOk").focus();
  });
}

function closeConfirm(result) {
  el("confirmBackdrop").hidden = true;
  if (confirmResolve) {
    var resolve = confirmResolve;
    confirmResolve = null;
    resolve(result);
  }
}

/* ===== הודעות Toast ===== */
function showToast(message, type) {
  var container = el("toastContainer");
  var toast = document.createElement("div");
  toast.className = "toast toast-" + (type || "success");
  toast.setAttribute("role", type === "error" ? "alert" : "status");

  var text = document.createElement("span");
  text.style.whiteSpace = "pre-line";
  text.textContent = message;
  toast.appendChild(text);

  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "סגירת ההודעה");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", function () { remove(); });
  toast.appendChild(closeBtn);

  container.appendChild(toast);

  var removed = false;
  function remove() {
    if (removed) return;
    removed = true;
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }

  // הודעות שגיאה נשארות זמן רב יותר כדי שניתן יהיה לקרוא אותן
  var duration = type === "error" ? 12000 : (type === "warn" ? 8000 : 3500);
  setTimeout(remove, duration);
}

/* ===== לכידת מקלדת בתוך חלון פתוח ===== */
function trapFocus(e, modalRoot) {
  if (e.key !== "Tab") return;
  var focusables = modalRoot.querySelectorAll("button, input, select, textarea, [tabindex]:not([tabindex='-1'])");
  if (focusables.length === 0) return;
  var first = focusables[0];
  var last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/* ===== אתחול ===== */
function bindEvents() {
  el("dateInput").addEventListener("change", function () {
    var value = el("dateInput").value;
    if (!value || !isValidDateString(value)) {
      showToast("התאריך שנבחר אינו תקין", "error");
      el("dateInput").value = state.selectedDate;
      return;
    }
    state.selectedDate = value;
    storageSet(STORAGE_KEYS.selectedDate, value);
    renderDashboard();
    if (getRecordsForDate(value).length === 0) {
      showToast("לא נמצאו נתונים בתאריך שנבחר", "warn");
    }
  });

  el("btnPrint").addEventListener("click", function () { printReport("full"); });
  el("btnBriefing").addEventListener("click", function () { printReport("briefing"); });
  el("btnReset").addEventListener("click", resetDemoData);
  el("btnTemplate").addEventListener("click", downloadCsvTemplate);
  el("btnSkillsTemplate").addEventListener("click", downloadSkillsCsvTemplate);

  el("btnSkillsView").addEventListener("click", function () {
    state.skillsExpanded = !state.skillsExpanded;
    applySkillsView();
  });

  el("btnLegend").addEventListener("click", function () {
    var box = el("legendBox");
    var open = box.hidden;
    box.hidden = !open;
    el("btnLegend").setAttribute("aria-expanded", String(open));
  });
  el("btnSkillsImport").addEventListener("click", function () { el("fileInput").click(); });

  el("btnImport").addEventListener("click", function () { el("fileInput").click(); });
  el("fileInput").addEventListener("change", function () {
    var file = el("fileInput").files[0];
    el("fileInput").value = ""; // מאפשר לייבא את אותו קובץ שוב
    if (file) importCsv(file);
  });

  // כרטיס חניכה
  el("btnSaveCoaching").addEventListener("click", saveCoachingCard);
  el("btnCloseCoaching").addEventListener("click", function () { closeCoachingModal(false); });
  el("btnPrintCoaching").addEventListener("click", printCoachingCard);
  el("coachingBackdrop").addEventListener("mousedown", function (e) {
    if (e.target === el("coachingBackdrop")) closeCoachingModal(false);
  });
  ["coachingGoal", "coachingNote", "coachingStatus", "coachingFollowDate"].forEach(function (id) {
    el(id).addEventListener("input", function () { coachingState.dirty = true; });
    el(id).addEventListener("change", function () { coachingState.dirty = true; });
  });

  // חלון אישור
  el("confirmOk").addEventListener("click", function () { closeConfirm(true); });
  el("confirmCancel").addEventListener("click", function () { closeConfirm(false); });
  el("confirmBackdrop").addEventListener("mousedown", function (e) {
    if (e.target === el("confirmBackdrop")) closeConfirm(false);
  });

  document.addEventListener("keydown", function (e) {
    if (!el("confirmBackdrop").hidden) {
      if (e.key === "Escape") closeConfirm(false);
      else trapFocus(e, el("confirmBackdrop"));
      return;
    }
    if (!el("coachingBackdrop").hidden) {
      if (e.key === "Escape") closeCoachingModal(false);
      else trapFocus(e, el("coachingBackdrop"));
    }
  });
}

function initializeApp() {
  detectStorage();
  loadData();

  if (!state.storageAvailable) {
    showToast("שים לב: שמירה מקומית אינה זמינה בדפדפן — שינויים לא יישמרו לאחר סגירת החלון", "warn");
  }

  var dates = getAllDates();
  var savedDate = storageGet(STORAGE_KEYS.selectedDate);
  if (typeof savedDate === "string" && isValidDateString(savedDate) && dates.indexOf(savedDate) >= 0) {
    state.selectedDate = savedDate;
  } else {
    state.selectedDate = dates[dates.length - 1];
  }

  el("dateInput").value = state.selectedDate;
  bindEvents();
  bindPrintCollapse();
  renderDashboard();
  showToast("הנתונים נטענו בהצלחה", "success");
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", initializeApp);
}

/* חשיפה לבדיקות אוטומטיות בלבד (לא פעיל בדפדפן) */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    METRICS: METRICS,
    DEMO_DATA: DEMO_DATA,
    state: state,
    calculateMetricStatus: calculateMetricStatus,
    calculateEmployeeScore: calculateEmployeeScore,
    calculateTeamMetrics: calculateTeamMetrics,
    teamMetricStatus: teamMetricStatus,
    detectDecline: detectDecline,
    composeInsights: composeInsights,
    countMetricStatuses: countMetricStatuses,
    employeesBelowTarget: employeesBelowTarget,
    countRedMetrics: countRedMetrics,
    generateInsights: generateInsights,
    generateManagerActions: generateManagerActions,
    parseCsvText: parseCsvText,
    validateCsvRow: validateCsvRow,
    isValidDateString: isValidDateString,
    getPreviousDataDate: getPreviousDataDate,
    formatValue: formatValue,
    SCRIPT_STAGES: SCRIPT_STAGES,
    buildDemoSkillRows: buildDemoSkillRows,
    buildSkillsModel: buildSkillsModel,
    stageSummaryFor: stageSummaryFor,
    skillTeamCounts: skillTeamCounts,
    employeeRedSkills: employeeRedSkills,
    employeeSkillCounts: employeeSkillCounts,
    generateScriptInsights: generateScriptInsights,
    generateScriptActions: generateScriptActions,
    parseSkillsCsvText: parseSkillsCsvText,
    detectCsvKind: detectCsvKind,
    DEMO_COACHING: DEMO_COACHING,
    getDueFollowUps: getDueFollowUps,
    deriveSkillFocus: deriveSkillFocus
  };
}
