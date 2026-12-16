'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Corretor, EspecialidadeType } from '@/types/database';
import {
  UserPlus,
  Users,
  Trash2,
  Loader2,
  Phone,
  Calendar,
  BadgeCheck,
} from 'lucide-react';

export default function EquipeRodizioPage() {
  const supabase = createClient();

  const [imobiliariaId, setImobiliariaId] = useState<string | null>(null);
  const [corretores, setCorretores] = useState<Corretor[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Campos do formulário
  const [nome, setNome] = useState('');
  const [creci, setCreci] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [googleAgendaEmail, setGoogleAgendaEmail] = useState('');
  const [especialidade, setEspecialidade] = useState<EspecialidadeType>('Todas');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCorretores = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: imob } = await supabase
      .from('imobiliarias')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (imob) {
      setImobiliariaId(imob.id);
      const { data: lista } = await supabase
        .from('corretores')
        .select('*')
        .eq('imobiliaria_id', imob.id)
        .order('created_at', { ascending: true });

      setCorretores((lista as Corretor[]) || []);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadCorretores();
  }, [loadCorretores]);

  async function handleAddCorretor(e: React.FormEvent) {
    e.preventDefault();
    if (!imobiliariaId) return;

    setSubmitting(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from('corretores')
      .insert({
        imobiliaria_id: imobiliariaId,
        nome: nome.trim(),
        creci: creci.trim(),
        whatsapp: whatsapp.trim(),
        google_agenda_email: googleAgendaEmail.trim(),
        especialidade,
        ativo_rodizio: true,
      })
      .select()
      .single();

    if (error) {
      setErrorMsg('Erro ao cadastrar corretor. Verifique os dados e tente novamente.');
    } else if (data) {
      setCorretores((prev) => [...prev, data as Corretor]);
      setNome('');
      setCreci('');
      setWhatsapp('');
      setGoogleAgendaEmail('');
      setEspecialidade('Todas');
    }

    setSubmitting(false);
  }

  async function handleToggleRodizio(corretor: Corretor) {
    const novoStatus = !corretor.ativo_rodizio;

    setCorretores((prev) =>
      prev.map((c) => (c.id === corretor.id ? { ...c, ativo_rodizio: novoStatus } : c))
    );

    const { error } = await supabase
      .from('corretores')
      .update({ ativo_rodizio: novoStatus })
      .eq('id', corretor.id);

    if (error) {
      setCorretores((prev) =>
        prev.map((c) =>
          c.id === corretor.id ? { ...c, ativo_rodizio: !novoStatus } : c
        )
      );
    }
  }

  async function handleDeleteCorretor(id: string) {
    const backup = corretores;
    setCorretores((prev) => prev.filter((c) => c.id !== id));

    const { error } = await supabase.from('corretores').delete().eq('id', id);

    if (error) {
      setCorretores(backup);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Equipe & Rodízio</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Cadastre seus corretores e controle quem está ativo na fila automática de
          visitas agendadas pela IA.
        </p>
      </div>

      {/* Formulário de Cadastro */}
      <form
        onSubmit={handleAddCorretor}
        className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Cadastrar Novo Corretor
          </h3>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Nome Completo
            </label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Carlos Eduardo Mendes"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              CRECI
            </label>
            <input
              type="text"
              required
              value={creci}
              onChange={(e) => setCreci(e.target.value)}
              placeholder="Ex: 123456-F"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              WhatsApp do Corretor
            </label>
            <input
              type="tel"
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Ex: 5511999998888"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              E-mail da Google Agenda (ou Link do Calendário)
            </label>
            <input
              type="text"
              required
              value={googleAgendaEmail}
              onChange={(e) => setGoogleAgendaEmail(e.target.value)}
              placeholder="corretor@gmail.com ou link da agenda"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Especialidade
            </label>
            <select
              value={especialidade}
              onChange={(e) => setEspecialidade(e.target.value as EspecialidadeType)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="Todas">Todas as Modalidades</option>
              <option value="Venda">Venda</option>
              <option value="Temporada">Temporada</option>
              <option value="Mensal">Mensal</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs disabled:opacity-60 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                Adicionar ao Rodízio
              </>
            )}
          </button>
        </div>
      </form>

      {/* Lista de Corretores */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Corretores Cadastrados ({corretores.length})
            </h3>
          </div>
          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            {corretores.filter((c) => c.ativo_rodizio).length} ativos na fila
          </span>
        </div>

        {loading ? (
          <div className="p-10 flex justify-center">
            <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Corretor / CRECI
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Contato & Agenda
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Especialidade
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Na Fila do Rodízio
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {corretores.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-500"
                    >
                      Nenhum corretor cadastrado ainda. Adicione sua equipe acima para
                      ativar a distribuição automática de visitas.
                    </td>
                  </tr>
                ) : (
                  corretores.map((corretor) => (
                    <tr key={corretor.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="text-sm font-semibold text-slate-900">
                          {corretor.nome}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                          <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span>CRECI: {corretor.creci}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{corretor.whatsapp}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate max-w-xs">
                            {corretor.google_agenda_email}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                          {corretor.especialidade}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={corretor.ativo_rodizio}
                            onClick={() => handleToggleRodizio(corretor)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
                              corretor.ativo_rodizio ? 'bg-emerald-600' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                corretor.ativo_rodizio ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-medium ${
                              corretor.ativo_rodizio
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {corretor.ativo_rodizio ? 'Ativo' : 'Pausado'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteCorretor(corretor.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Excluir corretor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}