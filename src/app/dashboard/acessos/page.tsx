"use client";

import { FormEvent, useEffect, useState } from "react";
import { Copy, ShieldCheck, UserX } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, CardHeader, Field, Input, Select, Spinner } from "@/components/ui";

type Member = { id: string; user_id: string; papel: "gestor" | "corretor"; ativo: boolean };
type Invite = { id: string; email: string; papel: string; expires_at: string; accepted_at: string | null };
type Agent = { id: string; nome: string; user_id: string | null };

export default function AcessosPage() {
  const [companyId, setCompanyId] = useState("");
  const [allowed, setAllowed] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"gestor" | "corretor">("corretor");
  const [agentId, setAgentId] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      const { data: company, error: companyError } = await sb.from("imobiliarias").select("id,owner_id,tipo_conta").maybeSingle();
      if (companyError) throw companyError;
      if (!user || !company || company.owner_id !== user.id || company.tipo_conta !== "imobiliaria") {
        setAllowed(false);
        return;
      }
      setAllowed(true);
      setCompanyId(company.id);
      const [memberResult, inviteResult, agentResult] = await Promise.all([
        sb.from("imobiliaria_membros").select("id,user_id,papel,ativo").eq("imobiliaria_id", company.id).order("created_at", { ascending: false }),
        sb.from("imobiliaria_convites").select("id,email,papel,expires_at,accepted_at").eq("imobiliaria_id", company.id).order("created_at", { ascending: false }),
        sb.from("corretores").select("id,nome,user_id").eq("imobiliaria_id", company.id).order("nome"),
      ]);
      if (memberResult.error || inviteResult.error || agentResult.error) throw memberResult.error || inviteResult.error || agentResult.error;
      setMembers((memberResult.data || []) as Member[]);
      setInvites((inviteResult.data || []) as Invite[]);
      setAgents((agentResult.data || []) as Agent[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Falha ao carregar acessos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createInvite(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice(""); setLink("");
    try {
      const { data, error: rpcError } = await createClient().rpc("issue_team_invite", {
        p_imobiliaria_id: companyId,
        p_email: email.trim().toLowerCase(),
        p_papel: role,
        p_corretor_id: role === "corretor" && agentId ? agentId : null,
      });
      if (rpcError) throw rpcError;
      setLink(`${window.location.origin}/login?convite=${encodeURIComponent(data as string)}`);
      setNotice("Convite criado. Copie o link agora e envie ao e-mail indicado. Ele expira em 48 horas.");
      setEmail("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível criar o convite.");
    } finally {
      setBusy(false);
    }
  }

  async function setActive(member: Member, active: boolean) {
    setError("");
    const { error: updateError } = await createClient().from("imobiliaria_membros").update({ ativo: active }).eq("id", member.id);
    if (updateError) setError(updateError.message);
    else setMembers(current => current.map(item => item.id === member.id ? { ...item, ativo: active } : item));
  }

  async function cancelInvite(id: string) {
    setError("");
    const { error: deleteError } = await createClient().from("imobiliaria_convites").delete().eq("id", id);
    if (deleteError) setError(deleteError.message);
    else setInvites(current => current.filter(item => item.id !== id));
  }

  if (loading) return <div className="flex justify-center p-12"><Spinner /></div>;
  if (!allowed) return <Card className="p-6"><h1 className="font-semibold text-slate-900">Acesso restrito</h1><p className="mt-2 text-sm text-slate-600">Apenas o titular de uma imobiliária pode gerenciar os acessos da equipe.</p></Card>;

  return <div className="space-y-6">
    <div><p className="text-xs text-slate-500">Workspace / Segurança</p><h1 className="mt-2 text-2xl font-semibold text-slate-900">Acessos da equipe</h1><p className="mt-1 text-sm text-slate-500">Convide funcionários e controle quem acessa os dados da imobiliária.</p></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Card><CardHeader title="Convidar funcionário" subtitle="O convite é válido por 48 horas e exige confirmação do e-mail." />
      <form onSubmit={createInvite} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <Field label="E-mail do funcionário"><Input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="corretor@imobiliaria.com.br" /></Field>
        <Field label="Permissão"><Select value={role} onChange={event => { setRole(event.target.value as "gestor" | "corretor"); setAgentId(""); }}><option value="corretor">Corretor: somente leads atribuídos</option><option value="gestor">Gestor: operação da imobiliária</option></Select></Field>
        {role === "corretor" && <Field label="Perfil do corretor" hint="Selecione o profissional cadastrado para liberar os leads atribuídos a ele."><Select required value={agentId} onChange={event => setAgentId(event.target.value)}><option value="">Selecione um corretor</option>{agents.filter(agent => !agent.user_id).map(agent => <option key={agent.id} value={agent.id}>{agent.nome}</option>)}</Select></Field>}
        <div className="flex items-end"><Button disabled={busy} type="submit">{busy ? <Spinner /> : <ShieldCheck size={16} />}Criar convite</Button></div>
      </form>
      {link && <div className="border-t border-slate-100 p-5 sm:p-6"><p className="mb-2 text-sm font-medium text-slate-800">Link do convite</p><div className="flex flex-col gap-2 sm:flex-row"><Input readOnly value={link} aria-label="Link do convite" /><Button type="button" variant="secondary" onClick={async () => { await navigator.clipboard.writeText(link); setNotice("Link copiado. Envie apenas ao funcionário convidado."); }}><Copy size={16} />Copiar</Button></div></div>}
    </Card>
    <Card><CardHeader title="Funcionários com acesso" subtitle="Desative o acesso imediatamente quando alguém sair da equipe." />
      <div className="divide-y divide-slate-100">{members.length === 0 ? <p className="p-5 text-sm text-slate-500">Nenhum funcionário convidado ainda.</p> : members.map(member => <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 p-5"><div><p className="text-sm font-medium text-slate-800">{agents.find(agent => agent.user_id === member.user_id)?.nome || member.user_id}</p><p className="text-xs text-slate-500">{member.papel === "gestor" ? "Gestor" : "Corretor"} · {member.ativo ? "Ativo" : "Acesso suspenso"}</p></div><Button type="button" variant="secondary" onClick={() => void setActive(member, !member.ativo)}><UserX size={15} />{member.ativo ? "Suspender" : "Reativar"}</Button></div>)}</div>
    </Card>
    <Card><CardHeader title="Convites" subtitle="Convites pendentes e aceitos." /><div className="divide-y divide-slate-100">{invites.length === 0 ? <p className="p-5 text-sm text-slate-500">Nenhum convite criado.</p> : invites.map(invite => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 p-5"><div><p className="text-sm font-medium text-slate-800">{invite.email}</p><p className="text-xs text-slate-500">{invite.papel} · {invite.accepted_at ? "Aceito" : new Date(invite.expires_at) < new Date() ? "Expirado" : "Pendente"}</p></div>{!invite.accepted_at && <Button type="button" variant="secondary" onClick={() => void cancelInvite(invite.id)}>Cancelar</Button>}</div>)}</div></Card>
  </div>;
}
