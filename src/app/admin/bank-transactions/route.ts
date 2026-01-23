import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  bank: z.string().default("TIMO"),
  amount: z.number().int().positive(),
  content: z.string().min(1),
  occurredAt: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  // @ts-expect-error role
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ" }, { status: 400 });

  const occurredAt = parsed.data.occurredAt ? new Date(parsed.data.occurredAt) : undefined;

  const tx = await prisma.bankTransaction.create({
    data: {
      bank: parsed.data.bank,
      amount: parsed.data.amount,
      content: parsed.data.content,
      occurredAt,
    },
  });

  return NextResponse.json({ id: tx.id });
}
