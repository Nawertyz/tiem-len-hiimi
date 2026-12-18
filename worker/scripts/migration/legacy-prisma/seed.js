/* eslint-disable no-console */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

function slugify(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

async function main() {
  const adminPass = await bcrypt.hash("Admin@123", 10);
  const userPass = await bcrypt.hash("User@123", 10);

  // ✅ Admin đúng yêu cầu
  await prisma.user.upsert({
    where: { email: "admin@hiimi.local" },
    update: { role: "ADMIN", passwordHash: adminPass, name: "Hiimi Admin" },
    create: { email: "admin@hiimi.local", name: "Hiimi Admin", passwordHash: adminPass, role: "ADMIN" },
  });

  // ✅ User test đúng @gmail.com
  await prisma.user.upsert({
    where: { email: "user@gmail.com" },
    update: { role: "USER", passwordHash: userPass, name: "Hiimi User" },
    create: { email: "user@gmail.com", name: "Hiimi User", passwordHash: userPass, role: "USER" },
  });

  const products = [
    { name: "Gấu bông móc len Teddy", price: 189000, wholesalePrice: 179000, wholesaleQty: 30, category: "Gấu bông", description: "Gấu Teddy mềm, móc tay thủ công, phù hợp làm quà.", img: "/img1.jpg" },
    { name: "Móc khóa len hình mèo", price: 59000, category: "Móc khóa", description: "Móc khóa nhỏ xinh, bền, nhẹ.", img: "/img2.jpg" },
    { name: "Hoa tulip móc len", price: 79000, category: "Hoa len", description: "Tulip móc len dùng decor hoặc tặng bạn bè.", img: "/img3.jpg" },
    { name: "Túi xách len mini", price: 249000, category: "Túi len", description: "Túi mini đi chơi, phối đồ xinh.", img: "/img4.jpg" },
    { name: "Mũ beanie móc len", price: 159000, category: "Mũ len", description: "Mũ beanie ấm áp, form dễ đội.", img: "/img5.jpg" },
    { name: "Thỏ mini móc len", price: 129000, category: "Thú mini", description: "Thỏ mini đáng yêu, để bàn học.", img: "/img6.jpg" },
    { name: "Móc khóa trái tim", price: 49000, category: "Móc khóa", description: "Trái tim nhỏ xinh, nhiều màu.", img: "/img7.jpg" },
    { name: "Bó hoa cúc len", price: 99000, category: "Hoa len", description: "Bó hoa cúc len bền đẹp, không héo.", img: "/img1.jpg" },
    { name: "Ốp AirPods móc len", price: 89000, category: "Phụ kiện", description: "Ốp AirPods bằng len, bảo vệ và dễ thương.", img: "/img2.jpg" },
    { name: "Búp bê len mini", price: 219000, category: "Búp bê", description: "Búp bê mini handmade, có thể đặt màu theo yêu cầu.", img: "/img3.jpg" },
  ];

  for (const p of products) {
    const slug = slugify(p.name);
    await prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        name: p.name,
        slug,
        price: p.price,
        quantity: 100,
        description: p.description,
        category: p.category,
        imagesJson: JSON.stringify([p.img]),
        isActive: true,
        wholesalePrice: p.wholesalePrice ?? null,
        wholesaleQty: p.wholesaleQty ?? null,
        weightGram: 200,
      },
    });
  }

  console.log("Seed completed.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
