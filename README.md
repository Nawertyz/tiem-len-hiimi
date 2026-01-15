# Tiệm len Hiimi (Next.js 14 + Prisma + SQLite)

## Yêu cầu
- Node.js 18+

## Cấu hình env
Copy `.env.example` thành `.env` và điền giá trị.

## Chạy local
```bash
npm i
npx prisma migrate dev --name init
npm run seed
npm run dev
```

## Tài khoản seed
- Admin: `admin@hiimi.local` / `Admin@123`
- User:  `user@hiimi.local` / `User@123`
