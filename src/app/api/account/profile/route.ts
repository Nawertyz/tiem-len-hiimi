import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().max(80).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),

  // ✅ địa chỉ theo cấp ViettelPost (string ở FE, server convert)
  provinceId: z.union([z.string(), z.number()]).optional().nullable(),
  districtId: z.union([z.string(), z.number()]).optional().nullable(),
  wardId: z.union([z.string(), z.number()]).optional().nullable(),
  street: z.string().max(200).optional().nullable(),      // số nhà + tên đường
  addressNote: z.string().max(300).optional().nullable(), // địa chỉ thêm (tuỳ chọn)
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      createdAt: true,

      provinceId: true,
      districtId: true,
      wardId: true,
      street: true,
      addressNote: true,
    },
  });

  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 });
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  const { name, phone, provinceId, districtId, wardId, street, addressNote } = parsed.data;

  // ✅ nếu user đã nhập bất kỳ phần nào của địa chỉ => bắt buộc đủ 4 phần
  const anyAddress =
    provinceId != null || districtId != null || wardId != null || (street != null && street.trim() !== "");

  if (anyAddress) {
    if (!provinceId || !districtId || !wardId || !street?.trim()) {
      return NextResponse.json(
        { message: "Vui lòng chọn Tỉnh/TP → Quận/Huyện → Phường/Xã và nhập Số nhà + Tên đường." },
        { status: 400 }
      );
    }
  }

  const user = await prisma.user.update({
    where: { email: session.user.email },
    data: {
      name: name ?? undefined,
      phone: phone ?? undefined,

      provinceId: provinceId == null ? undefined : Number(provinceId),
      districtId: districtId == null ? undefined : Number(districtId),
      wardId: wardId == null ? undefined : Number(wardId),
      street: street ?? undefined,
      addressNote: addressNote ?? undefined,
    },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      createdAt: true,

      provinceId: true,
      districtId: true,
      wardId: true,
      street: true,
      addressNote: true,
    },
  });

  return NextResponse.json({ user });
}
