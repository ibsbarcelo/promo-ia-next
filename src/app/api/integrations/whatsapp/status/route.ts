import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  try {
    const connection = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: {
        status: true,
        phoneNumber: true,
        displayName: true,
        lastConnectedAt: true,
        updatedAt: true
      }
    });

    return NextResponse.json({
      available: false,
      connected: connection?.status === "CONNECTED",
      status: connection?.status ?? "DISCONNECTED",
      connection: connection ? {
        phoneNumber: connection.phoneNumber,
        displayName: connection.displayName,
        lastConnectedAt: connection.lastConnectedAt
      } : null,
      message: "A estrutura de conexão está sendo preparada. O serviço de WhatsApp ainda não foi iniciado."
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar a conexão do WhatsApp." }, { status: 503 });
  }
}
