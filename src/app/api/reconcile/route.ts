import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reconcileOneOrderByCode, reconcileBatchTimo } from "@/lib/reconcile";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").trim().toUpperCase();
  if (!code) return NextResponse.json({ message: "Missing code" }, { status: 400 });

  // NOTE:
  // Trang QR có thể được mở khi người dùng chưa đăng nhập (mở lại bằng link /deposit/... ).
  // Vì vậy GET reconcile cho phép gọi công khai theo mã đơn, nhưng chỉ thực hiện "AUTO APPROVE" nếu
  // tìm thấy email đúng nội dung + đúng số tiền. Nếu không khớp thì trả về matched:false.
  // POST batch vẫn chỉ admin được gọi.
  const result = await reconcileOneOrderByCode(code);
  return NextResponse.json(result);
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me || me.role !== "ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const result = await reconcileBatchTimo(50);
  return NextResponse.json(result);
}
