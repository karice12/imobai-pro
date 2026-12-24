import { NextResponse } from "next/server";
import { companyInstanceName, evolutionConfig, getCompanyContext } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getCompanyContext();
  if (ctx.response) return ctx.response;
  const instance = ctx.company.whatsapp_instancia;
  if (!instance) return NextResponse.json({ status: "close", configured: false, instance: "" });
  if (instance !== companyInstanceName(ctx.company.id)) {
    return NextResponse.json({ status: "close", configured: false, instance: "", reconnectRequired: true });
  }

  try {
    const { base, key } = evolutionConfig();
    const response = await fetch(`${base}/instance/connectionState/${encodeURIComponent(instance)}`, {
      headers: { apikey: key }, cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json({ error: data.message || "Falha ao consultar a conexão.", status: "close", configured: true, instance }, { status: 502 });
    }
    const status = data.instance?.state || data.state || "close";
    let qrcode = "";
    if (ctx.role === "owner" && status !== "open" && status !== "close") {
      const qrResponse = await fetch(`${base}/instance/connect/${encodeURIComponent(instance)}`, { headers: { apikey: key }, cache: "no-store" });
      const qrData = await qrResponse.json().catch(() => ({}));
      const rawQr = qrData.base64 || qrData.qrcode?.base64 || (typeof qrData.qrcode === "string" ? qrData.qrcode : "");
      if (typeof rawQr === "string" && rawQr.length > 100) qrcode = rawQr.startsWith("data:image/") ? rawQr : `data:image/png;base64,${rawQr}`;
    }
    return NextResponse.json({
      status,
      configured: true,
      instance,
      number: data.instance?.owner || data.number || "",
      qrcode,
    });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.startsWith("Configure EVOLUTION_API_URL");
    return NextResponse.json({
      error: missingConfig ? "A Evolution não está configurada neste servidor. Configure uma URL HTTPS acessível pela plataforma." : "A Evolution não respondeu neste servidor. Verifique a conexão da integração.",
      code: missingConfig ? "evolution_not_configured" : "evolution_unavailable",
    }, { status: 502 });
  }
}
