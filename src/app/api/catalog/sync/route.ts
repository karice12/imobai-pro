import { NextResponse } from "next/server";
import { getCompanyContext } from "@/lib/server/auth";

export async function POST(request: Request) {
  const ctx = await getCompanyContext();
  if (ctx.response) return ctx.response;
  if(ctx.role!=="owner")return NextResponse.json({error:"Somente o titular pode configurar a origem do catálogo."},{status:403});
  try {
    const body = await request.json();
    const url = typeof body.url === "string" ? body.url.trim() : "";
    const tipo = body.tipo === "sheets" ? "sheets" : "xml";
    let parsed: URL;
    try { parsed = new URL(url); } catch { return NextResponse.json({ error: "Informe uma URL válida para o catálogo." }, { status: 400 }); }
    if (!["http:", "https:"].includes(parsed.protocol)) return NextResponse.json({ error: "Use uma URL iniciada por http ou https." }, { status: 400 });

    const { error } = await ctx.supabase.from("imobiliarias").update({ catalogo_url: url, tipo_catalogo: tipo }).eq("id", ctx.company.id);
    if (error) throw error;

    // Não reutiliza o webhook de mensagens do WhatsApp para catálogo.
    const hook = process.env.N8N_CATALOG_WEBHOOK_URL;
    if (!hook) return NextResponse.json({ ok: true, synced: false, message: "Link salvo. Para sincronização automática por link, configure um webhook próprio de catálogo no n8n. O envio de CSV/XLSX já importa os imóveis diretamente." });
    const response = await fetch(hook, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imobiliaria_id: ctx.company.id, tipo, url }), cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ error: "O link foi salvo, mas o webhook de catálogo do n8n não aceitou a solicitação." }, { status: 502 });
    return NextResponse.json({ ok: true, synced: true, message: "Link salvo e sincronização solicitada ao n8n." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível sincronizar o catálogo." }, { status: 500 });
  }
}
