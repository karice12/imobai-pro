import { NextResponse } from "next/server";
import { getCompanyContext } from "@/lib/server/auth";
import { parsePropertySpreadsheet } from "@/lib/server/spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ctx = await getCompanyContext();
  if (ctx.response) return ctx.response;
  if(ctx.role!=="owner")return NextResponse.json({error:"Somente o titular pode importar o catálogo."},{status:403});

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Selecione uma planilha para enviar." }, { status: 400 });
    const extension = file.name.toLowerCase().split(".").pop();
    if (!["csv", "xlsx"].includes(extension || "")) return NextResponse.json({ error: "Envie um arquivo .xlsx ou .csv. Arquivos .xls antigos não são compatíveis." }, { status: 415 });
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "O arquivo deve ter no máximo 10 MB." }, { status: 413 });

    const properties = parsePropertySpreadsheet(Buffer.from(await file.arrayBuffer()), file.name);
    const records = properties.map(property => ({ ...property, imobiliaria_id: ctx.company.id }));
    const { error } = await ctx.supabase.from("imoveis").upsert(records, { onConflict: "imobiliaria_id,codigo" });
    if (error) throw new Error(`Falha ao gravar imóveis no Supabase: ${error.message}`);

    // Mantém os valores atuais do schema (xml/sheets) para não exigir migração adicional.
    const { error: companyError } = await ctx.supabase.from("imobiliarias")
      .update({ catalogo_url: "upload://planilha-local", tipo_catalogo: "sheets" })
      .eq("id", ctx.company.id);
    if (companyError) throw new Error(`Os imóveis foram enviados, mas não foi possível atualizar a origem: ${companyError.message}`);

    return NextResponse.json({ ok: true, imported: records.length, message: `${records.length} imóveis importados com sucesso.` });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível importar a planilha." }, { status: 400 });
  }
}
