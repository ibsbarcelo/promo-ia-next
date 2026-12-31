import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const connection = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: {
        status: true,
        phoneNumber: true,
        displayName: true,
        lastConnectedAt: true,
        lastError: true,
        updatedAt: true,
      },
    });

    const status = connection?.status ?? "DISCONNECTED";
    const connected = status === "CONNECTED";

    return NextResponse.json(
      {
        available: true,
        connected,
        status,
        connection: connection
          ? {
              phoneNumber: connection.phoneNumber,
              displayName: connection.displayName,
              lastConnectedAt: connection.lastConnectedAt,
            }
          : null,
        message: connected
          ? "WhatsApp conectado."
          : connection?.lastError ?? "O serviço ainda não estabeleceu uma conexão.",
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível consultar a conexão do WhatsApp." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
