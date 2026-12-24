import { NextResponse } from "next/server";
import { companyInstanceName, configureEvolutionWebhook, evolutionConfig, getCompanyContext } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

function extractQr(payload: any): string {
  const candidate = payload?.base64 ?? payload?.qrcode?.base64 ?? (typeof payload?.qrcode === "string" ? payload.qrcode : "");
  if (typeof candidate !== "string") return "";
  if (candidate.startsWith("data:image/")) return candidate;
  return candidate.length > 100 ? `data:image/png;base64,${candidate}` : "";
}

async function readJson(response: Response) {
  const text = await response.text();
  try { return JSON.parse(text); } catch { return { message: text }; }
}

export async function POST() {
  const ctx = await getCompanyContext();
  if (ctx.response) return ctx.response;
  if (ctx.role !== "owner") return NextResponse.json({error:"Somente o proprietário pode conectar o WhatsApp."},{status:403});

  try {
    const { base, key } = evolutionConfig();
    // O identificador é derivado da imobiliária autenticada. Um nome recebido do
    // navegador poderia vincular esta conta à instância de outra imobiliária.
    const instance = companyInstanceName(ctx.company.id);

    const existingResponse = await fetch(`${base}/instance/connectionState/${encodeURIComponent(instance)}`, {
      headers: { apikey: key }, cache: "no-store",
    });
    let createPayload: any = {};
    if (existingResponse.status === 404) {
      const createResponse = await fetch(`${base}/instance/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key },
        body: JSON.stringify({ instanceName: instance, qrcode: true, integration: "WHATSAPP-BAILEYS" }),
        cache: "no-store",
      });
      createPayload = await readJson(createResponse);
      if (!createResponse.ok) throw new Error(createPayload.message || createPayload.error || "A Evolution API não conseguiu criar a instância.");
    } else if (!existingResponse.ok) {
      throw new Error("Não foi possível verificar a instância na Evolution API.");
    }

    await configureEvolutionWebhook(base, key, instance);
    const { error: saveError } = await ctx.supabase.from("imobiliarias").update({ whatsapp_instancia: instance }).eq("id", ctx.company.id);
    if (saveError) throw new Error(`Não foi possível vincular a instância à imobiliária: ${saveError.message}`);

    let connectPayload: any = {};
    let connectResponse: Response | null = null;
    // Algumas versões da Evolution devolvem o QR no create; outras apenas no connect.
    for (let attempt = 0; attempt < 3; attempt++) {
      connectResponse = await fetch(`${base}/instance/connect/${encodeURIComponent(instance)}`, {
        headers: { apikey: key }, cache: "no-store",
      });
      connectPayload = await readJson(connectResponse);
      if (!connectResponse.ok) throw new Error(connectPayload.message || connectPayload.error || "A Evolution API não conseguiu iniciar a conexão.");
      if (extractQr(connectPayload) || connectPayload.instance?.state === "open" || connectPayload.state === "open") break;
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 900));
    }

    const qrcode = extractQr(connectPayload) || extractQr(createPayload);
    const status = connectPayload.instance?.state || connectPayload.state || createPayload.instance?.state || "connecting";
    return NextResponse.json({ qrcode, status, number: connectPayload.number || connectPayload.instance?.owner || "", instance });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao conectar com a Evolution API." }, { status: 502 });
  }
}
