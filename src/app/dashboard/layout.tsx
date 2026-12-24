import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";

function SupabaseUnavailable() {
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
    <section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Conexão necessária</p>
      <h1 className="mt-2 text-xl font-semibold text-slate-900">Não foi possível validar sua sessão</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">O servidor local não conseguiu confirmar seu acesso no Supabase. Confira a conexão e as variáveis de ambiente e tente entrar novamente.</p>
      <Link href="/login" className="mt-5 inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Voltar ao login</Link>
    </section>
  </main>;
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6"><section className="max-w-lg rounded-xl border border-slate-200 bg-white p-8"><h1 className="text-xl font-semibold">Configure o Supabase</h1><p className="mt-2 text-sm text-slate-600">Copie <code>.env.example</code> para <code>.env.local</code> e informe a URL e a chave pública do seu projeto Supabase.</p></section></main>;
    }
    return <SupabaseUnavailable />;
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (user) {
      const { data: company } = await supabase.from("imobiliarias").select("id,owner_id,tipo_conta").maybeSingle();
      const { data: member } = company && company.owner_id !== user.id
        ? await supabase.from("imobiliaria_membros").select("papel").eq("imobiliaria_id", company.id).eq("user_id", user.id).eq("ativo", true).maybeSingle()
        : { data: null };
      const role = company?.owner_id === user.id ? "owner" : member?.papel === "gestor" ? "gestor" : "corretor";
      return <DashboardShell role={role} accountKind={company?.tipo_conta === "autonomo" ? "autonomo" : "imobiliaria"}>{children}</DashboardShell>;
    }
    if (error && /fetch failed|network|timeout/i.test(error.message)) return <SupabaseUnavailable />;
  } catch {
    return <SupabaseUnavailable />;
  }
  redirect("/login");
}
