import { Building2 } from 'lucide-react';
import { WhatsAppStatus } from '@/types/database';

interface HeaderProps {
  imobiliariaNome: string;
  whatsappStatus: WhatsAppStatus;
}

export function Header({ imobiliariaNome, whatsappStatus }: HeaderProps) {
  const isOnline = whatsappStatus === 'connected';

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
      <div className="flex items-center gap-2.5 pl-12 lg:pl-0">
        <div className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600">
          <Building2 className="w-4 h-4" />
        </div>
        <div>
          <p className="text-xs text-slate-500 leading-none">Imobiliária</p>
          <h1 className="text-sm sm:text-base font-semibold text-slate-900 mt-0.5">
            {imobiliariaNome}
          </h1>
        </div>
      </div>

      {/* Badge Dinâmico de Status do WhatsApp */}
      <div>
        {isOnline ? (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            Online • IA Ativa
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Aguardando QR Code
          </span>
        )}
      </div>
    </header>
  );
}