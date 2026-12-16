'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { WhatsAppStatus } from '@/types/database';
import {
  QrCode,
  CheckCircle2,
  WifiOff,
  Loader2,
  ShieldCheck,
  Mic,
  Keyboard,
  PowerOff,
  RefreshCw,
} from 'lucide-react';

export default function WhatsAppConnectionPage() {
  const supabase = createClient();
  const router = useRouter();

  const [status, setStatus] = useState<WhatsAppStatus>('disconnected');
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [qrCodeBase64, setQrCodeBase64] = useState<string | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchInitialStatus = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('imobiliarias')
      .select('whatsapp_status, whatsapp_number')
      .eq('user_id', user.id)
      .single();

    if (data) {
      setStatus(data.whatsapp_status as WhatsAppStatus);
      setPhoneNumber(data.whatsapp_number);
    }
  }, [supabase]);

  useEffect(() => {
    fetchInitialStatus();
  }, [fetchInitialStatus]);

  // Polling automático enquanto aguarda leitura do QR Code
  useEffect(() => {
    if (status !== 'connecting') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/whatsapp/qrcode');
        const data = await res.json();
        if (data.status === 'connected') {
          setStatus('connected');
          setPhoneNumber(data.number || null);
          setQrCodeBase64(null);
          router.refresh();
        }
      } catch {
        // Ignora falhas momentâneas de polling
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [status, router]);

  async function handleGenerateQrCode() {
    setLoadingQr(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/whatsapp/qrcode', { method: 'POST' });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível gerar o QR Code.');
      }

      if (data.status === 'connected') {
        setStatus('connected');
        setQrCodeBase64(null);
        router.refresh();
      } else {
        setStatus('connecting');
        const formattedQr =
          data.qrcode && !data.qrcode.startsWith('data:image')
            ? `data:image/png;base64,${data.qrcode}`
            : data.qrcode;
        setQrCodeBase64(formattedQr);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao conectar WhatsApp.');
    } finally {
      setLoadingQr(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/whatsapp/qrcode', { method: 'DELETE' });
      if (!res.ok) throw new Error('Falha ao desconectar instância.');

      setStatus('disconnected');
      setPhoneNumber(null);
      setQrCodeBase64(null);
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao desconectar.');
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Conexão WhatsApp</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Vincule o número comercial da imobiliária para ativar o atendimento autônomo.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card Principal de Conexão */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Instância Oficial Evolution API
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Escaneie o código pelo aplicativo WhatsApp Business ou tradicional.
                </p>
              </div>

              {/* Status Badge */}
              {status === 'connected' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Conectado {phoneNumber ? `(${phoneNumber})` : ''}
                </span>
              )}
              {status === 'connecting' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Aguardando Leitura
                </span>
              )}
              {status === 'disconnected' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  <WifiOff className="w-3.5 h-3.5" />
                  Desconectado
                </span>
              )}
            </div>

            {errorMsg && (
              <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Área Central do QR Code / Estado */}
            <div className="py-8 flex flex-col items-center justify-center text-center">
              {status === 'connected' ? (
                <div className="max-w-sm space-y-3">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">
                    WhatsApp Conectado e Operante
                  </h4>
                  <p className="text-sm text-slate-600">
                    {phoneNumber
                      ? `Número conectado: +${phoneNumber}. `
                      : ''}
                    O agente ImobAI Pro está respondendo os leads em tempo real.
                  </p>
                </div>
              ) : qrCodeBase64 ? (
                <div className="space-y-4">
                  <div className="p-4 bg-white border-2 border-slate-200 rounded-2xl shadow-xs inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrCodeBase64}
                      alt="QR Code WhatsApp"
                      className="w-60 h-60 object-contain"
                    />
                  </div>
                  <div className="text-xs text-slate-600 max-w-xs mx-auto space-y-1">
                    <p className="font-semibold text-slate-800">
                      1. Abra o WhatsApp no seu celular
                    </p>
                    <p>
                      2. Toque em <strong>Dispositivos conectados</strong> &gt;{' '}
                      <strong>Conectar dispositivo</strong>
                    </p>
                    <p>3. Aponte a câmera para o código acima</p>
                  </div>
                </div>
              ) : (
                <div className="max-w-sm space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                    <QrCode className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-semibold text-slate-900">
                    Nenhuma sessão ativa no momento
                  </h4>
                  <p className="text-sm text-slate-500">
                    Clique no botão abaixo para gerar um novo QR Code de pareamento para o
                    WhatsApp da sua imobiliária.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Ações */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
            {status !== 'disconnected' && (
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 transition-colors"
              >
                {disconnecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PowerOff className="w-4 h-4" />
                )}
                Desconectar Instância
              </button>
            )}

            {status !== 'connected' && (
              <button
                type="button"
                onClick={handleGenerateQrCode}
                disabled={loadingQr}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs disabled:opacity-60 transition-colors"
              >
                {loadingQr ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Gerando QR Code...
                  </>
                ) : qrCodeBase64 ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Atualizar QR Code
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4" />
                    Gerar QR Code
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Card Lateral Informativo: Travas de Segurança */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5 h-fit">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md">
              Proteção Ativa
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-3">
              Travas de Segurança Anti-Banimento
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Camadas nativas configuradas para proteger o chip da sua imobiliária.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                <Keyboard className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Simulação Digitando Humanizada
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Calcula intervalos naturais e exibe o status &ldquo;digitando...&rdquo;
                  proporcional ao tamanho da resposta.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Modo Exclusivo Receptivo (Anti-Bloqueio)
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  A IA responde exclusivamente clientes que iniciam contato, evitando
                  disparos em massa e denúncias de spam.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                <Mic className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Transcrição Automática de Áudio
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Converte mensagens de voz dos clientes em texto instantaneamente para
                  interpretar bairro, valor e perfil do imóvel.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}