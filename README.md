# Plan Lens 3D on Cloudflare

โฟลเดอร์นี้เตรียมไว้สำหรับอัปขึ้น GitHub แล้ว deploy ไป Cloudflare Workers + Static Assets

## โครงสร้าง

- `public/` ไฟล์เว็บ static ทั้งหมด
- `src/worker.js` backend route `/api/ai-command` สำหรับเรียก Gemini API
- `wrangler.toml` config สำหรับ Cloudflare

## ตั้งค่า Gemini API key

1. สร้าง key ที่ https://aistudio.google.com/app/apikey
2. ติดตั้ง dependency

```bash
npm install
```

3. login Cloudflare

```bash
npx wrangler login
```

4. ใส่ Gemini key เป็น secret

```bash
npx wrangler secret put GEMINI_API_KEY
```

ถ้าต้องการเปลี่ยนโมเดล ให้ตั้ง secret/variable ชื่อ `GEMINI_MODEL` หรือแก้ default ใน `src/worker.js`

## ทดสอบ local

```bash
npm run dev
```

เปิด URL ที่ Wrangler แสดง เช่น `http://127.0.0.1:8787`

## Deploy

```bash
npm run deploy
```

## อัปขึ้น GitHub

```bash
git init
git add .
git commit -m "Prepare Cloudflare deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

อย่า commit API key ลง GitHub ให้ใช้ Cloudflare secret เท่านั้น
