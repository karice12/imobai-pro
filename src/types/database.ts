export type WhatsAppStatus = 'disconnected' | 'connecting' | 'connected';
export type ModalidadeType = 'Venda' | 'Mensal' | 'Temporada';
export type EspecialidadeType = 'Todas' | ModalidadeType;

export interface Imobiliaria {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  whatsapp_instance: string | null;
  whatsapp_status: WhatsAppStatus;
  whatsapp_number: string | null;
  ia_venda_ativa: boolean;
  ia_temporada_ativa: boolean;
  ia_mensal_ativa: boolean;
  catalogo_tipo: 'xml' | 'sheets' | null;
  catalogo_url: string | null;
  ultima_sincronizacao: string | null;
  created_at: string;
}

export interface Corretor {
  id: string;
  imobiliaria_id: string;
  nome: string;
  creci: string;
  whatsapp: string;
  google_agenda_email: string;
  especialidade: EspecialidadeType;
  ativo_rodizio: boolean;
  ultimo_atendimento: string | null;
  created_at: string;
}

export interface Imovel {
  id: string;
  imobiliaria_id: string;
  codigo: string;
  titulo: string;
  modalidade: ModalidadeType;
  valor: number;
  qtd_fotos: number;
  cidade: string | null;
  bairro: string | null;
  ativo: boolean;
  created_at: string;
}

export interface Lead {
  id: string;
  imobiliaria_id: string;
  corretor_id: string | null;
  cliente_nome: string;
  cliente_whatsapp: string;
  imovel_titulo: string | null;
  modalidade: ModalidadeType | null;
  resumo_qualificacao: string | null;
  status: 'em_atendimento' | 'visita_agendada' | 'descartado';
  data_visita: string | null;
  created_at: string;
  corretores?: {
    nome: string;
  } | null;
}