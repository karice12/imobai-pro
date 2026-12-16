'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Imobiliaria, Lead } from '@/types/database';
import {
  MessageSquare,
  CalendarCheck2,
  Building2,
  Users,
  Bot,
  Loader2,
  Calendar,
} from 'lucide-react';

export default function DashboardOverviewPage() {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [imobiliaria, setImobiliaria] = useState<Imobiliaria | null>(null);
  const [metrics, setMetrics] = useState({
    leadsMes: 0,
    visitasFechadas: 0,
    totalImoveis: 0,
    corretoresAtivos: 0,
  });
  const [visitasRecentes, setVisitasRecentes] = useState<Lead[]>([]);
  const [savingToggle, setSavingToggle] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: imob } = await supabase
      .from('imobiliarias')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (!imob) return;
    setImobiliaria(imob as Imobiliaria);

    const inicioMes = new Date();
    inicioMes.setDate(1);
    inicioMes.setHours(0, 0, 0, 0);

    const [leadsRes, visitasCountRes, imoveisRes, corretoresRes, visitasListRes] =
      await Promise.all([
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('imobiliaria_id', imob.id)
          .gte('created_at', inicioMes.toISOString()),
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('imobiliaria_id', imob.id)
          .eq('status', 'visita_agendada'),
        supabase
          .from('imoveis')
          .select('*', { count: 'exact', head: true })
          .eq('imobiliaria_id', imob.id)
          .eq('ativo', true),
        supabase
          .from('corretores')
          .select('*', { count: 'exact', head: true })
          .eq('imobiliaria_id', imob.id)
          .eq('ativo_rodizio', true),
        supabase
          .from('leads')
          .select('*, corretores(nome)')
          .eq('imobiliaria_id', imob.id)
          .eq('status', 'visita_agendada')
          .order('data_visita', { ascending: false })
          .limit(10),
      ]);

    setMetrics({
      leadsMes: leadsRes.count || 0,
      visitasFechadas: visitasCountRes.count || 0,
      totalImoveis: imoveisRes.count || 0,
      corretoresAtivos: corretoresRes.count || 0,
    });

    setVisitasRecentes((visitasListRes.data as Lead[]) || []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  async function handleToggleModalidade(
    field: 'ia_venda_ativa' | 'ia_temporada_ativa' | 'ia_mensal_ativa'
  ) {
    if (!imobiliaria) return;
    const novoValor = !imobiliaria[field];
    setSavingToggle(field);

    setImobiliaria({ ...imobiliaria, [field]: novoValor });

    const { error } = await supabase
      .from('imobiliarias')
      .update({ [field]: novoValor })
      .eq('id', imobiliaria.id);

    if (error) {
      setImobiliaria({ ...imobiliaria, [field]: !novoValor });
    }
    setSavingToggle(null);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Visão Geral</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Acompanhe o desempenho do seu agente de IA e gerencie as modalidades ativas.
        </p>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Leads Atendidos no Mês
            </span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{metrics.leadsMes}</p>
          <p className="mt-1 text-xs text-slate-500">Atendimentos iniciados via WhatsApp</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Visitas Fechadas pela IA
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <CalendarCheck2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.visitasFechadas}
          </p>
          <p className="mt-1 text-xs text-emerald-600 font-medium">
            Qualificadas e agendadas
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Imóveis Sincronizados
            </span>
            <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.totalImoveis}
          </p>
          <p className="mt-1 text-xs text-slate-500">Disponíveis na base da IA</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Corretores no Rodízio
            </span>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.corretoresAtivos}
          </p>
          <p className="mt-1 text-xs text-slate-500">Ativos para receber visitas</p>
        </div>
      </div>

      {/* Controles de Modalidade de Atendimento da IA */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2.5 mb-4">
          <Bot className="w-5 h-5 text-blue-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Modalidades de Atendimento da IA
            </h3>
            <p className="text-xs text-slate-500">
              Defina quais carteiras o agente está autorizado a ofertar e agendar visitas.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              key: 'ia_venda_ativa' as const,
              title: 'Compra & Venda',
              desc: 'Qualificação de financiamento, permuta e agendamento de visitas.',
            },
            {
              key: 'ia_temporada_ativa' as const,
              title: 'Locação Temporada',
              desc: 'Consulta de datas, diárias, capacidade de hóspedes e reservas.',
            },
            {
              key: 'ia_mensal_ativa' as const,
              title: 'Locação Mensal (Anual)',
              desc: 'Triagem de garantia locatícia, pacote mensal e visita presencial.',
            },
          ].map((item) => {
            const active = Boolean(imobiliaria?.[item.key]);
            return (
              <div
                key={item.key}
                className={`p-4 rounded-xl border transition-colors flex items-start justify-between gap-4 ${
                  active
                    ? 'border-blue-200 bg-blue-50/30'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-600 mt-1">{item.desc}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  disabled={savingToggle === item.key}
                  onClick={() => handleToggleModalidade(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
                    active ? 'bg-blue-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabela Recente de Visitas Fechadas pela IA */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Visitas Fechadas pela IA
            </h3>
            <p className="text-xs text-slate-500">
              Últimos leads qualificados e encaminhados automaticamente aos corretores.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Imóvel / Modalidade
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Resumo da Qualificação
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Data/Hora da Visita
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Corretor Responsável
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {visitasRecentes.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    Nenhuma visita agendada pela IA ainda. Assim que os primeiros leads
                    forem qualificados no WhatsApp, aparecerão aqui.
                  </td>
                </tr>
              ) : (
                visitasRecentes.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm font-medium text-slate-900">
                        {lead.cliente_nome}
                      </p>
                      <p className="text-xs text-slate-500">{lead.cliente_whatsapp}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-900 font-medium">
                        {lead.imovel_titulo || 'Imóvel em definição'}
                      </p>
                      {lead.modalidade && (
                        <span className="inline-block mt-1 px-2 py-0.5 text-xs font-medium rounded-md bg-blue-50 text-blue-700">
                          {lead.modalidade}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {lead.resumo_qualificacao || 'Lead qualificado pelo agente IA.'}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        {lead.data_visita
                          ? new Date(lead.data_visita).toLocaleString('pt-BR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })
                          : 'A confirmar'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                        {lead.corretores?.nome || 'Fila de Rodízio'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}