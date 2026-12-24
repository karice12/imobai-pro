import Link from "next/link";

export default function NotFound() {
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
    <div className="max-w-md text-center">
      <p className="text-sm font-semibold text-amber-700">Erro 404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Página não encontrada</h1>
      <p className="mt-3 text-sm text-slate-600">O endereço pode ter mudado ou não está disponível.</p>
      <Link href="/dashboard" className="mt-6 inline-flex rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700">Voltar ao painel</Link>
    </div>
  </main>;
}
