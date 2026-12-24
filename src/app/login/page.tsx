"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Eye, EyeOff, Headset, ListChecks, LoaderCircle, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/brand-logo";

const benefits = [
  { icon: Headset, title: "Atendimento 24/7 no WhatsApp", detail: "Responda cada novo contato, a qualquer hora." },
  { icon: ListChecks, title: "Qualificação inteligente", detail: "Entenda o que cada lead realmente procura." },
  { icon: CalendarCheck2, title: "Agendamento automático", detail: "Transforme conversas em visitas confirmadas." },
];

function friendlyAuthError(message: string) {
  if (/invalid login credentials|invalid_credentials/i.test(message)) return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  if (/email not confirmed|email_not_confirmed/i.test(message)) return "Seu e-mail ainda não foi confirmado. Abra a mensagem de confirmação enviada pelo Supabase e tente entrar novamente.";
  if (/too many requests|rate limit/i.test(message)) return "Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.";
  if (/user not found/i.test(message)) return "Não encontramos uma conta com esse e-mail. Confira o endereço ou cadastre sua imobiliária.";
  if (/fetch failed|failed to fetch|network request failed/i.test(message)) return "Não foi possível conectar ao Supabase. Confira sua internet e tente novamente.";
  return message;
}

export default function LoginPage() {
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState("");
  const [accountKind, setAccountKind] = useState<"imobiliaria" | "autonomo">("imobiliaria");
  const [inviteToken, setInviteToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("modo") !== "senha") return;
    setPasswordRecovery(true);
    try {
      void createClient().auth.getSession().then(({ data, error: sessionError }) => {
        if (sessionError || !data.session) {
          setPasswordRecovery(false);
          setError("Este link de recuperação expirou ou já foi usado. Solicite um novo link.");
        }
      });
    } catch {
      setPasswordRecovery(false);
      setError("Configure o Supabase para redefinir sua senha.");
    }
  }, []);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("convite");
    if (!token) return;
    setInviteToken(token);
    setSignup(true);
    void createClient().auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { error: inviteError } = await createClient().rpc("accept_team_invite", { p_token: token });
      if (inviteError) { setError(inviteError.message); return; }
      window.history.replaceState({}, "", "/login");
      window.location.assign("/dashboard");
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      if (passwordRecovery) {
        if (password !== confirmPassword) throw new Error("As senhas informadas não coincidem.");
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setPasswordRecovery(false);
        setPassword("");
        setConfirmPassword("");
        setSuccess("Senha alterada. Agora você já pode entrar com a nova senha.");
        window.history.replaceState({}, "", "/login");
        return;
      }

      if (recovering) {
        if (!email.trim()) throw new Error("Informe seu e-mail para receber o link de recuperação.");
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/login?modo=senha`,
        });
        if (resetError) throw resetError;
        setSuccess("Se houver uma conta para esse e-mail, enviaremos um link para redefinir sua senha.");
        return;
      }

      if (signup) {
        if (!inviteToken && !name.trim()) throw new Error("Informe o nome da operação.");
        if (password !== confirmPassword) throw new Error("As senhas informadas não coincidem.");
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { nome_imobiliaria: name, account_kind: inviteToken ? "employee" : accountKind },
            emailRedirectTo: inviteToken ? `${window.location.origin}/login?convite=${encodeURIComponent(inviteToken)}` : `${window.location.origin}/dashboard`,
          },
        });
        if (signupError) throw signupError;
        if (data.session) {
          if (inviteToken) {
            const { error: inviteError } = await supabase.rpc("accept_team_invite", { p_token: inviteToken });
            if (inviteError) throw inviteError;
          }
          window.location.assign("/dashboard");
          return;
        }
        setSuccess(inviteToken ? "Conta criada. Confirme seu e-mail e abra o link do convite novamente para entrar na equipe." : "Conta criada. Confira seu e-mail para confirmar o cadastro e entrar.");
        return;
      }

      const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
      if (loginError) throw loginError;
      if (inviteToken) {
        const { error: inviteError } = await supabase.rpc("accept_team_invite", { p_token: inviteToken });
        if (inviteError) throw inviteError;
      }
      window.location.assign("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível concluir. Confira os dados e tente novamente.";
      setError(friendlyAuthError(message));
    } finally {
      setBusy(false);
    }
  }

  function changeMode(mode: "login" | "signup" | "recover") {
    setSignup(mode === "signup");
    setRecovering(mode === "recover");
    setPasswordRecovery(false);
    setError("");
    setSuccess("");
  }

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(420px,.8fr)]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#0B132B] lg:flex lg:items-end">
        <img
          src="/login-architecture.jpg"
          alt="Casa contemporânea iluminada ao entardecer"
          className="absolute inset-0 h-full w-full object-cover object-[center_53%]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[#0B132B]/[.85]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#0B132B]/30 via-transparent to-[#0B132B]/55" />

        <div className="relative z-10 w-full px-10 py-12 xl:px-16 xl:py-16">
          <BrandLogo variant="light" />
          <div className="mt-16 max-w-[620px] xl:mt-24">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm">
              <Sparkles size={14} className="text-amber-400" />
              Atendimento imobiliário com IA
            </div>
            <h1 className="max-w-[600px] text-4xl font-semibold leading-[1.12] tracking-[-0.04em] text-white xl:text-[52px]">
              Transforme leads em visitas agendadas no piloto automático
            </h1>
            <p className="mt-5 max-w-[520px] text-base leading-7 text-slate-200/75">
              Mais agilidade para quem busca um imóvel. Mais oportunidades para a sua equipe.
            </p>
          </div>

          <ul className="mt-12 grid max-w-[760px] gap-3 xl:mt-16 xl:grid-cols-3">
            {benefits.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="rounded-xl border border-white/10 bg-[#0B132B]/35 p-4 backdrop-blur-sm">
                <Icon size={19} className="text-amber-400" aria-hidden="true" />
                <h2 className="mt-4 text-sm font-semibold text-white">{title}</h2>
                <p className="mt-1.5 text-xs leading-5 text-slate-200/65">{detail}</p>
              </li>
            ))}
          </ul>

          <p className="mt-10 text-xs text-white/45">Uma experiência mais simples para cada conversa virar uma oportunidade.</p>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-white px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[400px]">
          <Link href="/" className="mb-12 flex justify-center lg:mb-14" aria-label="ImobAi PRO — página inicial">
            <BrandLogo variant="dark" />
          </Link>

          <div>
            <p className="mb-3 text-sm font-medium text-[#B0781E]">{recovering || passwordRecovery ? "Acesso à sua conta" : signup ? "Comece por aqui" : "Sua operação imobiliária, em um só lugar"}</p>
            <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.035em] text-slate-900">
              {passwordRecovery ? "Crie uma nova senha" : recovering ? "Recupere sua senha" : signup ? inviteToken ? "Entre para a equipe" : accountKind === "autonomo" ? "Crie sua conta profissional" : "Cadastre sua imobiliária" : "Boas-vindas de volta"}
            </h2>
            <p className="mt-2.5 text-[15px] leading-6 text-slate-500">
              {passwordRecovery
                ? "Escolha uma nova senha para voltar a acessar sua conta."
                : recovering
                ? "Informe seu e-mail e enviaremos as instruções para redefinir sua senha."
                : signup
                  ? "Crie sua conta e coloque seu atendimento no piloto automático."
                  : "Entre para acompanhar leads, visitas e sua equipe."}
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {signup && !inviteToken && (
              <div>
                <fieldset className="mb-4"><legend className="mb-2 text-sm font-medium text-slate-700">Tipo de conta</legend><div className="flex gap-3"><label className="flex items-center gap-2 text-sm"><input type="radio" name="accountKind" checked={accountKind === "imobiliaria"} onChange={() => setAccountKind("imobiliaria")}/>Imobiliária</label><label className="flex items-center gap-2 text-sm"><input type="radio" name="accountKind" checked={accountKind === "autonomo"} onChange={() => setAccountKind("autonomo")}/>Corretor autônomo</label></div></fieldset>
                <label htmlFor="company" className="mb-2 block text-sm font-medium text-slate-700">{accountKind === "autonomo" ? "Nome profissional" : "Nome da imobiliária"}</label>
                <input id="company" autoComplete="organization" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Imóveis Horizonte" required className="login-input h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </div>
            )}

            {!passwordRecovery && (
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">E-mail</label>
                <input id="email" autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@imobiliaria.com.br" required className="login-input h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </div>
            )}

            {!recovering && (
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="password" className="text-sm font-medium text-slate-700">{passwordRecovery ? "Nova senha" : "Senha"}</label>
                  {!signup && !passwordRecovery && <button type="button" onClick={() => changeMode("recover")} className="text-xs font-medium text-slate-500 transition hover:text-[#9A6718]">Esqueceu a senha?</button>}
                </div>
                <div className="relative">
                  <input id="password" autoComplete={signup || passwordRecovery ? "new-password" : "current-password"} type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup || passwordRecovery ? "Crie uma senha segura" : "Digite sua senha"} minLength={8} required className="login-input h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 pr-12 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500">
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            )}

            {(signup || passwordRecovery) && (
              <div>
                <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium text-slate-700">Confirme a senha</label>
                <input id="confirm-password" autoComplete="new-password" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Digite a senha novamente" minLength={8} required className="login-input h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
              </div>
            )}

            {error && <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3.5 py-3 text-sm text-red-700">{error}</p>}
            {success && <p role="status" className="rounded-lg border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">{success}</p>}

            <button type="submit" disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C68B2C] px-4 text-sm font-semibold text-white shadow-sm transition duration-150 hover:bg-[#B0781E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/20 disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? <><LoaderCircle size={17} className="animate-spin" /> Aguarde...</> : <>{passwordRecovery ? "Salvar nova senha" : recovering ? "Enviar link de recuperação" : signup ? inviteToken ? "Criar acesso à equipe" : "Criar conta" : "Entrar na plataforma"}<ArrowRight size={17} /></>}
            </button>
          </form>

          <div className="mt-7 border-t border-slate-100 pt-6 text-center">
            {recovering || passwordRecovery ? (
              <button type="button" onClick={() => changeMode("login")} className="text-sm font-medium text-slate-600 transition hover:text-slate-900">Voltar para entrar</button>
            ) : (
              <p className="text-sm text-slate-500">
                {signup ? "Já tem uma conta? " : "Ainda não tem conta? "}
                <button type="button" onClick={() => changeMode(signup ? "login" : "signup")} className="font-semibold text-[#9A6718] transition hover:text-[#754C10]">
                  {signup ? "Entrar" : "Criar conta"}
                </button>
              </p>
            )}
          </div>
          <p className="mt-8 text-center text-xs leading-5 text-slate-400">Acesso seguro para sua equipe e seus clientes.</p>
        </div>
      </section>
    </main>
  );
}
