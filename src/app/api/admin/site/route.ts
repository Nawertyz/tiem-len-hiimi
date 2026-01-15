import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteContent, updateSiteContent, SiteContent } from "@/lib/siteContent";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me || me.role !== "ADMIN") return null;
  return me;
}

export async function GET() {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ message: "Not found" }, { status: 404 });
  const data = await getSiteContent();
  return NextResponse.json(data);
}

export async function PATCH(req: Request) {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ message: "Not found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as Partial<SiteContent> | null;
  if (!body) return NextResponse.json({ message: "Invalid payload" }, { status: 400 });

  const current = await getSiteContent();
  const next: SiteContent = { ...current, ...body } as SiteContent;
  const saved = await updateSiteContent(next);
  return NextResponse.json(saved);
}
