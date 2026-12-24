"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Check, FileSpreadsheet, Home, Link2, RefreshCw, Rss, UploadCloud } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Spinner } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import type { Imovel } from "@/lib/types";

type CatalogType = "xml" | "sheets" | "upload";
type Notice = { kind: "ok" | "error" | "info"; text: string } | null;

const sourceOptions: { type: CatalogType; title: string; description: string; icon: typeof Rss; color: string }[] = [
  { type: "xml", title: "Integração automática via XML", description: "Conecte um feed de CRM imobiliário, como ZAP, VivaReal, Kenlo ou Jetimob.", icon: Rss, color: "text-blue-600" },
  { type: "sheets", title: "Google Sheets", description: "Sincronize uma planilha online compartilhada com acesso de leitura.", icon: FileSpreadsheet, color: "text-emerald-600" },
  { type: "upload", title: "Enviar planilha do computador", description: "Importe arquivos Excel (.xlsx) ou CSV sem usar o Google Sheets.", icon: UploadCloud, color: "text-amber-600" },
];

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export default function CatalogoPage() {
  const [type, setType] = useState<CatalogType>("xml");
  const [url, setUrl] = useState("");
  const [items, setItems] = useState<Imovel[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refreshCatalog() {
    const sb = createClient();
    const [{ data: company }, { data: homes }] = await Promise.all([
      sb.from("imobiliarias").select("catalogo_url,tipo_catalogo").maybeSingle(),
      sb.from("imoveis").select("id,codigo,titulo,modalidade,valor,fotos").order("created_at", { ascending: false }),
    ]);
    if (company?.catalogo_url === "upload://planilha-local") {
      setType("upload"); setUrl("");
    } else if (company?.catalogo_url) {
      setUrl(company.catalogo_url);
      setType(company.tipo_catalogo === "sheets" ? "sheets" : "xml");
    }
    setItems((homes || []) as Imovel[]);
  }

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const sb = createClient();
        const [{ data: { user } }, { data: company }, { data: homes }] = await Promise.all([
          sb.auth.getUser(),
          sb.from("imobiliarias").select("catalogo_url,tipo_catalogo,owner_id").maybeSingle(),
          sb.from("imoveis").select("id,codigo,titulo,modalidade,valor,fotos").order("created_at", { ascending: false }),
        ]);
        if (!mounted) return;
        setCanManage(Boolean(user && company?.owner_id === user.id));
        if (company?.catalogo_url === "upload://planilha-local") setType("upload");
        else if (company?.catalogo_url) { setUrl(company.catalogo_url); setType(company.tipo_catalogo === "sheets" ? "sheets" : "xml"); }
        setItems((homes || []) as Imovel[]);
      } catch { if (mounted) setNotice({ kind: "error", text: "Não foi possível carregar o catálogo. Confira sua conexão e tente novamente." }); }
      finally { if (mounted) setLoading(false); }
    }
    void load();
    return () => { mounted = false; };
  }, []);

  async function saveLink() {
    setBusy(true); setNotice(null);
    try {
      if (!url.trim()) throw new Error("Informe o link do catálogo.");
      const response = await fetch("/api/catalog/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim(), tipo: type }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível sincronizar o catálogo.");
      setNotice({ kind: data.synced ? "ok" : "info", text: data.message || "Link do catálogo salvo." });
    } catch (error) { setNotice({ kind: "error", text: error instanceof Error ? error.message : "Não foi possível salvar o catálogo." }); }
    finally { setBusy(false); }
  }

  async function uploadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setNotice(null);
    try {
      const form = new FormData(); form.set("file", file);
      const response = await fetch("/api/catalog/upload", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao importar a planilha.");
      await refreshCatalog();
      setNotice({ kind: "ok", text: `${data.imported} imóveis importados. O catálogo já está disponível para o agente.` });
    } catch (error) { setNotice({ kind: "error", text: error instanceof Error ? error.message : "Não foi possível importar a planilha." }); }
    finally { setBusy(false); event.target.value = ""; }
  }

  return <div className="space-y-7">
    <div><p className="mb-2 text-xs text-slate-500">Workspace / Dados</p><h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">Catálogo de imóveis</h1><p className="mt-1 text-sm text-slate-500">Importe e mantenha atualizados os imóveis que seu agente pode recomendar.</p></div>
    {canManage && <Card>
      <CardHeader title="Fonte dos seus imóveis" subtitle="Escolha como deseja adicionar imóveis ao catálogo." />
      <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3 sm:p-6">
        {sourceOptions.map(option => { const Icon = option.icon; const selected = type === option.type; return <button key={option.type} type="button" onClick={() => { setType(option.type); setNotice(null); }} aria-pressed={selected} className={`rounded-xl border p-4 text-left transition ${selected ? "border-blue-300 bg-blue-50/70 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}>
          <div className="flex items-start justify-between"><div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm ${option.color}`}><Icon size={20} /></div><span className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${selected ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"}`}>{selected && <Check size={12} />}</span></div>
          <p className="mt-3 text-sm font-semibold text-slate-900">{option.title}</p><p className="mt-1 text-xs leading-relaxed text-slate-500">{option.description}</p>
        </button>; })}
      </div>
      <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
        {type === "upload" ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-5 sm:p-7">
          <div className="mx-auto flex max-w-lg flex-col items-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><UploadCloud size={24} /></div><h3 className="mt-3 text-sm font-semibold text-slate-900">Importar arquivo de imóveis</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">Aceita Excel .xlsx e CSV, até 10 MB e 500 imóveis por arquivo. Os imóveis com o mesmo código serão atualizados.</p>
            <input ref={fileRef} className="sr-only" type="file" accept=".xlsx,.csv" onChange={uploadFile} />
            <Button className="mt-4" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Spinner /> : <UploadCloud size={16} />}Selecionar planilha</Button>
            <a href="/modelo-imoveis.csv" download className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"><ArrowDownToLine size={14} />Baixar modelo CSV</a>
          </div>
        </div> : <>
          <Field label={type === "xml" ? "URL do feed XML" : "Link compartilhável do Google Sheets"} hint={type === "xml" ? "Cole o endereço do feed fornecido pelo seu CRM imobiliário." : "Verifique se a planilha está compartilhada com acesso de leitura."}>
            <div className="relative mt-1.5"><Link2 size={16} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" type="url" placeholder={type === "xml" ? "https://seu-crm.com.br/feed/imoveis.xml" : "https://docs.google.com/spreadsheets/d/..."} value={url} onChange={event => setUrl(event.target.value)} /></div>
          </Field>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">{type === "sheets" ? <a href="/modelo-imoveis.csv" download className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"><ArrowDownToLine size={15} />Baixar modelo de planilha</a> : <span />}
            <Button onClick={saveLink} disabled={busy}>{busy ? <Spinner /> : <RefreshCw size={16} />}Salvar e sincronizar agora</Button>
          </div>
        </>}
        {notice && <div role="status" className={`mt-4 rounded-lg px-3.5 py-3 text-sm ${notice.kind === "ok" ? "bg-emerald-50 text-emerald-800" : notice.kind === "info" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`}>{notice.text}</div>}
      </div>
    </Card>}

    <Card><CardHeader title="Imóveis no catálogo" subtitle={`${items.length} ${items.length === 1 ? "imóvel disponível" : "imóveis disponíveis"}`} action={<span className={`rounded-full px-2.5 py-1 text-xs font-medium ${items.length ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{items.length ? "Pronto para o agente" : "Aguardando dados"}</span>} />
      {loading ? <div className="flex justify-center p-10"><Spinner /></div> : !items.length ? <div className="flex flex-col items-center px-6 py-12 text-center"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400"><Home size={22} /></div><p className="mt-3 text-sm font-medium text-slate-800">Seu catálogo aparecerá aqui</p><p className="mt-1 max-w-sm text-xs text-slate-500">Envie uma planilha ou conecte uma fonte online para importar seus imóveis.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left"><thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-3">Código</th><th className="px-5 py-3">Imóvel</th><th className="px-5 py-3">Modalidade</th><th className="px-5 py-3">Valor</th><th className="px-5 py-3">Fotos</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map(item => <tr key={item.id} className="hover:bg-slate-50/70"><td className="whitespace-nowrap px-6 py-4 text-xs font-semibold text-slate-700">{item.codigo}</td><td className="px-5 py-4 text-sm font-medium text-slate-800">{item.titulo}</td><td className="px-5 py-4"><span className="rounded-full bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700">{item.modalidade}</span></td><td className="whitespace-nowrap px-5 py-4 text-sm text-slate-700">{currency.format(Number(item.valor) || 0)}</td><td className="px-5 py-4 text-sm text-slate-600">{item.fotos?.length || 0}</td></tr>)}</tbody></table></div>}
      <div className="border-t border-slate-100 px-6 py-3"><p className="flex items-center gap-1.5 text-xs text-slate-400"><UploadCloud size={13} />Os imóveis importados ficam disponíveis para recomendações do agente.</p></div>
    </Card>
  </div>;
}
