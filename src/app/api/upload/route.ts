import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import path from "path";
import { promises as fs } from "fs";

// Upload ảnh (lưu vào public/uploads).
// LƯU Ý: Nếu deploy Vercel/serverless thì filesystem không bền vững.
// Với VPS/hosting node thì ok.

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const folder = (searchParams.get("folder") || "misc").replace(/[^a-z0-9_-]/gi, "").toLowerCase();
  // Nếu upload ảnh sản phẩm -> chỉ admin
  // @ts-expect-error role
  if (folder === "products" && session.user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ message: "Invalid form" }, { status: 400 });

  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "Missing file" }, { status: 400 });
  }

  const contentType = file.type || "";
  if (!contentType.startsWith("image/")) {
    return NextResponse.json({ message: "Chỉ hỗ trợ file ảnh" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  // Giới hạn 5MB
  if (buf.length > 5 * 1024 * 1024) {
    return NextResponse.json({ message: "Ảnh quá lớn (tối đa 5MB)" }, { status: 400 });
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads", folder);
  await fs.mkdir(uploadsDir, { recursive: true });

  const ext = (contentType.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
  const prefix = folder === "products" ? "product" : "upload";
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}.${ext}`;
  const filepath = path.join(uploadsDir, filename);

  await fs.writeFile(filepath, buf);

  return NextResponse.json({ url: `/uploads/${folder}/${filename}` });
}
