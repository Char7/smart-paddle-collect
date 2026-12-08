# คู่มือติดตั้ง Google Apps Script สำหรับเว็บเก็บข้อมูล (ทำด้วยตนเอง)

ขั้นตอนนี้ต้องทำผ่านบัญชี Google ของเจ้าของโครงการเท่านั้น ห้ามเปิดเผย `TOKEN` หรือ URL ของ Web App ในที่สาธารณะและห้าม commit ลง git

## 1. สร้างโฟลเดอร์เก็บไฟล์บน Google Drive
1. เปิด Google Drive ในบัญชีของคุณ และสร้างโฟลเดอร์ใหม่ เช่น `SmartPaddle_Collect`
2. เปิดเข้าไปในโฟลเดอร์นั้น แล้วดู URL บนแถบที่อยู่:
   `https://drive.google.com/drive/folders/<FOLDER_ID>`
3. คัดลอกค่า `<FOLDER_ID>` เก็บไว้ (สคริปต์จะสร้างโฟลเดอร์ย่อย `raw` และ `tests` ให้เองอัตโนมัติ)

## 2. สร้าง Google Sheet และวางโค้ด Apps Script
1. เปิด Google Sheets สร้างไฟล์ใหม่ เช่น `SmartPaddle_Collect_Log`
2. ไปที่เมนู **Extensions (ส่วนขยาย) → Apps Script**
3. ลบโค้ดเดิมใน `Code.gs` ทั้งหมด แล้วคัดลอกเนื้อหาจากไฟล์ `apps_script/Code.gs` ไปวางแทน
4. กดบันทึก (ไอคอนแผ่นดิสก์ หรือ Ctrl+S)

## 3. ตั้งค่า Script Properties
1. ในหน้า Apps Script คลิกไอคอน **Project Settings (การตั้งค่าโปรเจกต์, รูปเฟืองด้านซ้าย)**
2. เลื่อนลงไปที่ **Script Properties → Add script property** เพิ่ม 2 รายการ:
   - `TOKEN`: ตั้งรหัสลับแบบสุ่มความยาวอย่างน้อย 24 ตัวอักษร (เช่น ตัวอักษรภาษาอังกฤษปนตัวเลข)
   - `FOLDER_ID`: วาง ID โฟลเดอร์ Google Drive จากข้อ 1
3. กด **Save script properties**

## 4. Deploy เป็น Web App
1. กดปุ่ม **Deploy → New deployment**
2. คลิกไอคอนเฟืองตรง Select type แล้วเลือก **Web app**
3. ตั้งค่า:
   - **Execute as:** `Me` (ตัวฉันเอง)
   - **Who has access:** `Anyone` (ทุกคนที่มีลิงก์ — ความปลอดภัยตรวจผ่าน `TOKEN` ใน body ของคำขอ POST)
4. กด **Deploy** → **Authorize access** → อนุญาตสิทธิ์การเข้าถึง Sheet และ Drive ตามที่ระบบถาม
5. คัดลอก **Web app URL** (ลงท้ายด้วย `/exec`) เก็บไว้

## 5. ใส่ค่าในแอปบนโทรศัพท์
1. เปิดเว็บแอปเก็บข้อมูลบนโทรศัพท์ → ไปที่หน้า **ตั้งค่า**
2. วาง **Web app URL** และ **TOKEN** แล้วกด **"ทดสอบการเชื่อมต่อ"** (ต้องขึ้นสถานะเชื่อมต่อสำเร็จ)
3. ค่าทั้งสองจะถูกเก็บไว้ใน `localStorage` ของเครื่องนั้นเท่านั้น ไม่อยู่ในโค้ด

## ข้อควรรู้เมื่อแก้ไขโค้ดภายหลัง
- ทุกครั้งที่แก้ `Code.gs` ต้องไปที่ **Deploy → Manage deployments → กดรูปดินสอ → เลือก Version: New version → Deploy** มิฉะนั้น URL เดิมจะยังรันโค้ดรุ่นเก่า
- ห้ามส่งชื่อจริงนักเรียนลงในช่องรหัสผู้ตี (ใช้เฉพาะ `p1`, `p2`, `p3`, `p4` เท่านั้น)
