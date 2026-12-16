'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Imovel } from '@/types/database';
import {
  FileCode2,
  Sheet,
  RefreshCw,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Building2,
} from 'lucide-react';

export default function CatalogoPage() {
  const supabase = createClient();

  const [catalogoTipo, setCatalogoTipo] = useState<'xml' | 'sheets'>('xml');
  const [catalogoUrl, setCatalogoUrl] = useState('');
  const [ultimaSincronizacao, setUltimaSincronizacao] = useState<string | null>(null);
  const [imoveis, setImoveis] = useState<Imovel[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadCatalogData = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: imob } = await supabase
      .from('imobiliarias')
      .select('id, catalogo_tipo, catalogo_url, ultima_sincronizacao')
      .eq('user_id', user.id)
      .single();

    if (imob) {
      if (imob.catalogo_tipo) setCatalogoTipo(imob.catalogo_tipo as 'xml' | 'sheets');
      if (imob.catalogo_url) setCatalogoUrl(imob.catalogo_url);
      setUltimaSincronizacao(imob.ultima_sincronizacao);

      const { data: imoveisData } = await supabase
        .from('imoveis')
        .select('*')
        .eq('imobiliaria_id', imob.id)
        .order('created_at', { ascending: false });

      setImoveis((imoveisData as Imovel[]) || []);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadCatalogData();
  }, [loadCatalogData]);

  async function handleSaveAndSync(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/catalog/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          catalogo_tipo: catalogoTipo,
          catalogo_url: catalogoUrl,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erro ao sincronizar catálogo.');
      }

      setUltimaSincronizacao(data.ultima_sincronizacao);
      setFeedback({
        type: 'success',
        text:
          data.warning ||
          'URL salva e webhook disparado! Os imóveis serão atualizados automaticamente.',
      });

      await loadCatalogData();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha na sincronização.',
      });
    } finally {
      setSyncing(false);
    }
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Catálogo de Imóveis</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Conecte sua fonte de imóveis para que o agente de IA consulte valores, fotos e
          disponibilidade em tempo real.
        </p>
      </div>

      {/* Configuração da Fonte */}
      <form
        onSubmit={handleSaveAndSync}
        className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-6"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-3">
            1. Escolha o formato de integração da sua carteira
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Opção 1: XML */}
            <button
              type="button"
              onClick={() => setCatalogoTipo('xml')}
              className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3.5 ${
                catalogoTipo === 'xml'
                  ? 'border-blue-600 bg-blue-50/40'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div
                className={`p-2.5 rounded-lg shrink-0 ${
                  catalogoTipo === 'xml'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <FileCode2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Integração Automática via Link XML
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Compatível com feeds padrão ZAP, VivaReal, Kenlo, Jetimob, Vista e
                  Imoview.
                </p>
              </div>
            </button>

            {/* Opção 2: Google Sheets */}
            <button
              type="button"
              onClick={() => setCatalogoTipo('sheets')}
              className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3.5 ${
                catalogoTipo === 'sheets'
                  ? 'border-blue-600 bg-blue-50/40'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div
                className={`p-2.5 rounded-lg shrink-0 ${
                  catalogoTipo === 'sheets'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Sheet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Planilha Padrão Google Sheets
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Ideal para corretores autônomos ou carteiras enxutas sem CRM.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Input da URL */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="catalogoUrl"
              className="block text-sm font-semibold text-slate-900"
            >
              {catalogoTipo === 'xml'
                ? '2. Cole o Link do Feed XML do seu CRM'
                : '2. Cole o Link de Compartilhamento da Planilha Google Sheets'}
            </label>

            {catalogoTipo === 'sheets' && (
              <a
                href="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/copy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Baixar planilha modelo padrão
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="catalogoUrl"
              type="url"
              required
              value={catalogoUrl}
              onChange={(e) => setCatalogoUrl(e.target.value)}
              placeholder={
                catalogoTipo === 'xml'
                  ? 'https://crm.suaimobiliaria.com.br/feeds/zap-vivareal.xml'
                  : 'https://docs.google.com/spreadsheets/d/...'
              }
              className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            />
            <button
              type="submit"
              disabled={syncing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs disabled:opacity-60 transition-colors shrink-0"
            >
              {syncing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sincronizando...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Salvar e Sincronizar Agora
                </>
              )}
            </button>
          </div>

          {ultimaSincronizacao && (
            <p className="mt-2 text-xs text-slate-500">
              Última sincronização disparada em:{' '}
              <span className="font-medium text-slate-700">
                {new Date(ultimaSincronizacao).toLocaleString('pt-BR')}
              </span>
            </p>
          )}
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </form>

      {/* Tabela de Imóveis Sincronizados */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Imóveis Sincronizados ({imoveis.length})
            </h3>
          </div>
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
                    Código
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Título do Imóvel
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Modalidade
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Valor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Fotos Vinculadas
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {imoveis.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-500"
                    >
                      Nenhum imóvel sincronizado ainda. Cole a URL do seu XML ou Google
                      Sheets acima e clique em &ldquo;Salvar e Sincronizar Agora&rdquo;.
                    </td>
                  </tr>
                ) : (
                  imoveis.map((imovel) => (
                    <tr key={imovel.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-semibold text-slate-700">
                        {imovel.codigo}
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-slate-900">
                          {imovel.titulo}
                        </p>
                        {(imovel.bairro || imovel.cidade) && (
                          <p className="text-xs text-slate-500">
                            {[imovel.bairro, imovel.cidade].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            imovel.modalidade === 'Venda'
                              ? 'bg-blue-50 text-blue-700'
                              : imovel.modalidade === 'Temporada'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {imovel.modalidade}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-slate-900">
                        {formatCurrency(Number(imovel.valor))}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        <div className="inline-flex items-center gap-1.5">
                          <ImageIcon className="w-4 h-4 text-slate-400" />
                          <span>{imovel.qtd_fotos} fotos</span>
                        </div>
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