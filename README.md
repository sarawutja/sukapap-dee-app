# ระบบบันทึกและติดตามสุขภาพ "สุขภาพดีไปด้วยกัน"

ชุดไฟล์พร้อมใช้งานสำหรับติดตั้งฐานข้อมูลบน **Google Sheets (Apps Script)** และหน้าเว็บแอปบน **GitHub Pages** พร้อมไอคอนสำหรับ **Add to Home Screen** บน iOS และ Android

## รายการไฟล์ในชุดนี้
1. `Code.gs` — โค้ด Backend สำหรับวางใน Google Apps Script
2. `index.html` — หน้าเว็บแอปพลิเคชันหลักสำหรับวางบน GitHub Pages
3. `manifest.json` — ไฟล์ตั้งค่า PWA สำหรับ Add to Home Screen
4. `apple-touch-icon.png` (180x180), `icon-192.png` (192x192), `icon-512.png` (512x512) — ไอคอนแอป

---

## ขั้นตอนที่ 1: ติดตั้งฐานข้อมูล Google Sheet และ Apps Script
1. สร้าง **Google Sheet ใหม่** ใน Google Drive (ตั้งชื่อเช่น `สุขภาพดีไปด้วยกัน`)
2. ไปที่เมนู **ส่วนขยาย (Extensions) > Apps Script**
3. ลบโค้ดเดิมในไฟล์ `Code.gs` ออกทั้งหมด แล้วคัดลอกโค้ดจากไฟล์ `Code.gs` ในชุดนี้ไปวาง จากนั้นกด **บันทึก (Ctrl+S)**
4. ด้านบนเลือกฟังก์ชัน `setupSystem` แล้วกดปุ่ม **เรียกใช้ (Run)** และกดอนุญาตสิทธิ์ (Authorize)
   - ระบบจะสร้างชีต `Users` และ `HealthRecords` พร้อมบัญชีเริ่มต้นให้อัตโนมัติ:
     - ผู้ดูแลระบบ: `admin` / `1234`
     - สมาชิกตัวอย่าง: `somying` / `1234`
5. กดปุ่ม **ทำให้ใช้งานได้ (Deploy) > การทำให้ใช้งานได้รายการใหม่ (New deployment)**
   - ประเภท: **เว็บแอป (Web app)**
   - ดำเนินการในชื่อ (Execute as): **ฉัน (Me)**
   - ผู้มีสิทธิ์เข้าถึง (Who has access): **ทุกคน (Anyone)**
6. กด **Deploy** แล้วคัดลอก **Web app URL** เก็บไว้

---

## ขั้นตอนที่ 2: นำขึ้น GitHub Pages
1. เปิดไฟล์ `index.html` แล้วค้นหาบรรทัด:
   ```js
   const API_URL = "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL";
   ```
   นำ **Web app URL** จากขั้นตอนที่ 1 มาวางแทนที่ `YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL` แล้วบันทึกไฟล์
2. สร้าง Repository บน GitHub และอัปโหลดไฟล์ต่อไปนี้ไว้ที่หน้าแรก (Root) ของ Repository:
   - `index.html`
   - `manifest.json`
   - `apple-touch-icon.png`
   - `icon-192.png`
   - `icon-512.png`
3. ไปที่ **Settings > Pages** เลือก Source เป็น **Deploy from a branch** (`main` / `/root`) แล้วกด Save

---

## ขั้นตอนที่ 3: เพิ่มไอคอนลงหน้าจอมือถือ (Add to Home Screen)
- **iPhone (Safari):** เปิดลิงก์ GitHub Pages > กดปุ่ม **แชร์ (Share)** > เลือก **เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)**
- **Android (Chrome):** เปิดลิงก์ GitHub Pages > กดปุ่ม **จุด 3 จุดมุมขวาบน** > เลือก **เพิ่มลงในหน้าจอหลัก (Add to Home screen)** หรือ **ติดตั้งแอป**

---

## การเพิ่มสมาชิกในครอบครัว
- **ผ่านหน้าเว็บ:** เข้าสู่ระบบด้วยบัญชี `admin` > ไปที่แท็บ **บัญชี** > กรอกฟอร์ม **เพิ่มสมาชิกใหม่**
- **ผ่าน Google Sheet โดยตรง:** เปิดแท็บ `Users` แล้วเพิ่มแถวใหม่ได้เลย (`user_id`, `full_name`, `username`, `password`, `role` ใส่ `member` หรือ `admin`)
