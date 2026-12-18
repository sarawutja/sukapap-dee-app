/**
 * ระบบบันทึกและติดตามสุขภาพ "สุขภาพดีไปด้วยกัน"
 * Backend: Google Apps Script + Google Sheets
 *
 * วิธีติดตั้ง:
 * 1. สร้าง Google Sheet ใหม่ -> ไปที่ ส่วนขยาย (Extensions) > Apps Script
 * 2. วางโค้ดนี้ทั้งหมดลงในไฟล์ Code.gs แล้วกดบันทึก (Ctrl+S)
 * 3. เลือกฟังก์ชัน setupSystem ด้านบน แล้วกด เรียกใช้ (Run) เพื่อสร้างตารางอัตโนมัติ
 * 4. กด ทำให้ใช้งานได้ (Deploy) > การทำให้ใช้งานได้รายการใหม่ (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในชื่อ (Execute as): ฉัน (Me)
 *    - ผู้มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก Web app URL ไปวางในไฟล์ index.html ที่ตัวแปร API_URL
 */

const SHEET_USERS = 'Users';
const SHEET_RECORDS = 'HealthRecords';

/**
 * ฟังก์ชันติดตั้งระบบครั้งแรก (กดรัน 1 ครั้ง)
 */
function setupSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. สร้างชีต Users
  let userSheet = ss.getSheetByName(SHEET_USERS);
  if (!userSheet) {
    userSheet = ss.insertSheet(SHEET_USERS);
  }
  if (userSheet.getLastRow() === 0) {
    const headers = ['user_id', 'full_name', 'username', 'password', 'role', 'created_at'];
    userSheet.appendRow(headers);
    userSheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0284c7')
      .setFontColor('#ffffff');
    userSheet.setFrozenRows(1);

    // ตั้งค่าคอลัมน์เป็น Plain Text เพื่อป้องกันเลข 0 นำหน้าหาย หรือวันที่เพี้ยน
    userSheet.getRange('A:F').setNumberFormat('@');

    const nowStr = formatDateTime_(new Date());
    userSheet.appendRow(['USR-001', 'ผู้ดูแลระบบ (คุณสมชาย)', 'admin', '1234', 'admin', nowStr]);
    userSheet.appendRow(['USR-002', 'คุณสมหญิง', 'somying', '1234', 'member', nowStr]);
    userSheet.autoResizeColumns(1, headers.length);
  }

  // 2. สร้างชีต HealthRecords
  let recSheet = ss.getSheetByName(SHEET_RECORDS);
  if (!recSheet) {
    recSheet = ss.insertSheet(SHEET_RECORDS);
  }
  if (recSheet.getLastRow() === 0) {
    const headers = [
      'record_id', 'user_id', 'recorded_at',
      'systolic', 'diastolic', 'heart_rate',
      'blood_sugar', 'weight', 'note', 'updated_at'
    ];
    recSheet.appendRow(headers);
    recSheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0284c7')
      .setFontColor('#ffffff');
    recSheet.setFrozenRows(1);

    // บังคับคอลัมน์ ID และเวลาเป็น Plain Text
    recSheet.getRange('A:C').setNumberFormat('@');
    recSheet.getRange('I:J').setNumberFormat('@');
    recSheet.autoResizeColumns(1, headers.length);
  }

  Logger.log('ติดตั้งระบบ "สุขภาพดีไปด้วยกัน" เรียบร้อยแล้ว!');
}

/**
 * ทดสอบเปิดลิงก์ Web App ผ่านเบราว์เซอร์
 */
function doGet(e) {
  return jsonResponse_({
    ok: true,
    service: 'สุขภาพดีไปด้วยกัน API',
    status: 'ready'
  });
}

/**
 * จุดรับคำสั่ง API ทั้งหมดจากหน้าเว็บ (ใช้ text/plain เพื่อเลี่ยง CORS Preflight)
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'ไม่พบข้อมูลที่ส่งมา' });
    }

    const req = JSON.parse(e.postData.contents);
    const action = req.action;

    if (action === 'login') {
      return handleLogin_(req);
    }

    // คำสั่งอื่นทั้งหมดต้องตรวจสอบสิทธิ์ก่อน
    const authUser = verifyAuth_(req.auth);
    if (!authUser) {
      return jsonResponse_({ ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
    }

    switch (action) {
      case 'getUsers':
        return handleGetUsers_(authUser);
      case 'addUser':
        return handleAddUser_(authUser, req);
      case 'deleteUser':
        return handleDeleteUser_(authUser, req);
      case 'changePassword':
        return handleChangePassword_(authUser, req);
      case 'getRecords':
        return handleGetRecords_(authUser, req);
      case 'addRecord':
        return handleAddRecord_(authUser, req);
      case 'updateRecord':
        return handleUpdateRecord_(authUser, req);
      case 'deleteRecord':
        return handleDeleteRecord_(authUser, req);
      default:
        return jsonResponse_({ ok: false, error: 'ไม่รู้จักคำสั่ง: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'เกิดข้อผิดพลาดฝั่งเซิร์ฟเวอร์: ' + err.message });
  }
}

/* ==================== Handlers ==================== */

function handleLogin_(req) {
  const username = String(req.username || '').trim();
  const password = String(req.password || '').trim();
  if (!username || !password) {
    return jsonResponse_({ ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
  }

  const users = readUsers_();
  const found = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);
  if (!found) {
    return jsonResponse_({ ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
  }

  const safeUser = stripPassword_(found);
  const visibleUsers = found.role === 'admin'
    ? users.map(stripPassword_)
    : [safeUser];

  return jsonResponse_({
    ok: true,
    user: safeUser,
    users: visibleUsers
  });
}

function handleGetUsers_(authUser) {
  const users = readUsers_();
  const visibleUsers = authUser.role === 'admin'
    ? users.map(stripPassword_)
    : [stripPassword_(authUser)];
  return jsonResponse_({ ok: true, users: visibleUsers });
}

function handleAddUser_(authUser, req) {
  if (authUser.role !== 'admin') {
    return jsonResponse_({ ok: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มสมาชิกได้' });
  }

  const fullName = String(req.full_name || '').trim();
  const username = String(req.username || '').trim();
  const password = String(req.password || '').trim();
  const role = req.role === 'admin' ? 'admin' : 'member';

  if (!fullName || !username || !password) {
    return jsonResponse_({ ok: false, error: 'กรุณากรอกชื่อ-นามสกุล ชื่อผู้ใช้ และรหัสผ่านให้ครบถ้วน' });
  }

  const users = readUsers_();
  const dup = users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (dup) {
    return jsonResponse_({ ok: false, error: 'ชื่อผู้ใช้ "' + username + '" มีอยู่ในระบบแล้ว' });
  }

  const userId = 'USR-' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss') + '-' + Math.floor(10 + Math.random() * 89);
  const nowStr = formatDateTime_(new Date());

  const sheet = getSheet_(SHEET_USERS);
  const nextRow = sheet.getLastRow() + 1;
  const range = sheet.getRange(nextRow, 1, 1, 6);
  range.setNumberFormat('@');
  range.setValues([[userId, fullName, username, password, role, nowStr]]);

  const updatedUsers = readUsers_().map(stripPassword_);
  return jsonResponse_({ ok: true, users: updatedUsers, message: 'เพิ่มสมาชิกเรียบร้อยแล้ว' });
}

function handleDeleteUser_(authUser, req) {
  if (authUser.role !== 'admin') {
    return jsonResponse_({ ok: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถลบสมาชิกได้' });
  }

  const targetId = String(req.target_user_id || '').trim();
  if (!targetId) {
    return jsonResponse_({ ok: false, error: 'ไม่พบรหัสสมาชิกที่ต้องการลบ' });
  }
  if (targetId === authUser.user_id) {
    return jsonResponse_({ ok: false, error: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' });
  }

  const sheet = getSheet_(SHEET_USERS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === targetId) {
      sheet.deleteRow(i + 1);
      const updatedUsers = readUsers_().map(stripPassword_);
      return jsonResponse_({ ok: true, users: updatedUsers, message: 'ลบสมาชิกเรียบร้อยแล้ว' });
    }
  }
  return jsonResponse_({ ok: false, error: 'ไม่พบสมาชิกที่ต้องการลบ' });
}

function handleChangePassword_(authUser, req) {
  const newPassword = String(req.new_password || '').trim();
  if (newPassword.length < 4) {
    return jsonResponse_({ ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร' });
  }

  const sheet = getSheet_(SHEET_USERS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === authUser.user_id) {
      const cell = sheet.getRange(i + 1, 4);
      cell.setNumberFormat('@');
      cell.setValue(newPassword);
      return jsonResponse_({ ok: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
    }
  }
  return jsonResponse_({ ok: false, error: 'ไม่พบบัญชีผู้ใช้' });
}

function handleGetRecords_(authUser, req) {
  const targetUserId = (authUser.role === 'admin' && req.target_user_id)
    ? String(req.target_user_id).trim()
    : authUser.user_id;

  const sheet = getSheet_(SHEET_RECORDS);
  const values = sheet.getDataRange().getValues();
  const records = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[1]).trim() === targetUserId) {
      records.push({
        record_id: String(row[0]).trim(),
        user_id: String(row[1]).trim(),
        recorded_at: normalizeDateTimeValue_(row[2]),
        systolic: parseOptionalNumber_(row[3]),
        diastolic: parseOptionalNumber_(row[4]),
        heart_rate: parseOptionalNumber_(row[5]),
        blood_sugar: parseOptionalNumber_(row[6]),
        weight: parseOptionalNumber_(row[7]),
        note: String(row[8] || ''),
        updated_at: normalizeDateTimeValue_(row[9])
      });
    }
  }

  // เรียงจากใหม่ไปเก่า
  records.sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  return jsonResponse_({ ok: true, records: records });
}

function handleAddRecord_(authUser, req) {
  const targetUserId = (authUser.role === 'admin' && req.target_user_id)
    ? String(req.target_user_id).trim()
    : authUser.user_id;

  const rec = req.record || {};
  const recordedAt = String(rec.recorded_at || '').trim() || formatDateTime_(new Date());
  const systolic = parseOptionalNumber_(rec.systolic);
  const diastolic = parseOptionalNumber_(rec.diastolic);
  const heartRate = parseOptionalNumber_(rec.heart_rate);
  const bloodSugar = parseOptionalNumber_(rec.blood_sugar);
  const weight = parseOptionalNumber_(rec.weight);
  const note = String(rec.note || '').trim();

  if (systolic === null && diastolic === null && heartRate === null && bloodSugar === null && weight === null && !note) {
    return jsonResponse_({ ok: false, error: 'กรุณากรอกข้อมูลอย่างน้อย 1 ช่อง' });
  }

  const recordId = 'REC-' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss') + '-' + Math.floor(100 + Math.random() * 899);
  const updatedAt = formatDateTime_(new Date());

  const sheet = getSheet_(SHEET_RECORDS);
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
  sheet.getRange(nextRow, 9, 1, 2).setNumberFormat('@');
  sheet.getRange(nextRow, 1, 1, 10).setValues([[
    recordId,
    targetUserId,
    recordedAt,
    systolic === null ? '' : systolic,
    diastolic === null ? '' : diastolic,
    heartRate === null ? '' : heartRate,
    bloodSugar === null ? '' : bloodSugar,
    weight === null ? '' : weight,
    note,
    updatedAt
  ]]);

  return jsonResponse_({
    ok: true,
    record: {
      record_id: recordId,
      user_id: targetUserId,
      recorded_at: recordedAt,
      systolic: systolic,
      diastolic: diastolic,
      heart_rate: heartRate,
      blood_sugar: bloodSugar,
      weight: weight,
      note: note,
      updated_at: updatedAt
    }
  });
}

function handleUpdateRecord_(authUser, req) {
  const recordId = String(req.record_id || '').trim();
  const rec = req.record || {};
  if (!recordId) {
    return jsonResponse_({ ok: false, error: 'ไม่พบรหัสรายการที่ต้องการแก้ไข' });
  }

  const sheet = getSheet_(SHEET_RECORDS);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === recordId) {
      const ownerId = String(values[i][1]).trim();
      if (authUser.role !== 'admin' && ownerId !== authUser.user_id) {
        return jsonResponse_({ ok: false, error: 'ไม่มีสิทธิ์แก้ไขรายการนี้' });
      }

      const recordedAt = String(rec.recorded_at || '').trim() || normalizeDateTimeValue_(values[i][2]);
      const systolic = parseOptionalNumber_(rec.systolic);
      const diastolic = parseOptionalNumber_(rec.diastolic);
      const heartRate = parseOptionalNumber_(rec.heart_rate);
      const bloodSugar = parseOptionalNumber_(rec.blood_sugar);
      const weight = parseOptionalNumber_(rec.weight);
      const note = String(rec.note || '').trim();
      const updatedAt = formatDateTime_(new Date());

      sheet.getRange(i + 1, 3).setNumberFormat('@');
      sheet.getRange(i + 1, 9, 1, 2).setNumberFormat('@');
      sheet.getRange(i + 1, 3, 1, 8).setValues([[
        recordedAt,
        systolic === null ? '' : systolic,
        diastolic === null ? '' : diastolic,
        heartRate === null ? '' : heartRate,
        bloodSugar === null ? '' : bloodSugar,
        weight === null ? '' : weight,
        note,
        updatedAt
      ]]);

      return jsonResponse_({ ok: true, message: 'อัปเดตข้อมูลเรียบร้อยแล้ว' });
    }
  }
  return jsonResponse_({ ok: false, error: 'ไม่พบรายการที่ต้องการแก้ไข' });
}

function handleDeleteRecord_(authUser, req) {
  const recordId = String(req.record_id || '').trim();
  if (!recordId) {
    return jsonResponse_({ ok: false, error: 'ไม่พบรหัสรายการที่ต้องการลบ' });
  }

  const sheet = getSheet_(SHEET_RECORDS);
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === recordId) {
      const ownerId = String(values[i][1]).trim();
      if (authUser.role !== 'admin' && ownerId !== authUser.user_id) {
        return jsonResponse_({ ok: false, error: 'ไม่มีสิทธิ์ลบรายการนี้' });
      }
      sheet.deleteRow(i + 1);
      return jsonResponse_({ ok: true, message: 'ลบรายการเรียบร้อยแล้ว' });
    }
  }
  return jsonResponse_({ ok: false, error: 'ไม่พบรายการที่ต้องการลบ' });
}

/* ==================== Helpers ==================== */

function getSheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    setupSystem();
    sheet = ss.getSheetByName(name);
  }
  return sheet;
}

function readUsers_() {
  const sheet = getSheet_(SHEET_USERS);
  const values = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[2]) continue; // ข้ามแถวที่ไม่มี username
    users.push({
      user_id: String(row[0] || ('USR-' + i)).trim(),
      full_name: String(row[1] || row[2]).trim(),
      username: String(row[2]).trim(),
      password: String(row[3] || '').trim(),
      role: String(row[4] || 'member').trim().toLowerCase() === 'admin' ? 'admin' : 'member',
      created_at: normalizeDateTimeValue_(row[5])
    });
  }
  return users;
}

function verifyAuth_(auth) {
  if (!auth || !auth.username || !auth.password) return null;
  const users = readUsers_();
  return users.find(
    u => u.username.toLowerCase() === String(auth.username).trim().toLowerCase()
      && u.password === String(auth.password).trim()
  ) || null;
}

function stripPassword_(u) {
  return {
    user_id: u.user_id,
    full_name: u.full_name,
    username: u.username,
    role: u.role,
    created_at: u.created_at
  };
}

function parseOptionalNumber_(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function formatDateTime_(dateObj) {
  return Utilities.formatDate(dateObj, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
}

function normalizeDateTimeValue_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return formatDateTime_(val);
  }
  return String(val).trim().replace('T', ' ').slice(0, 16);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
