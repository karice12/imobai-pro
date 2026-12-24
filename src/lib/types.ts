export type Imobiliaria = { id: string; nome: string; catalogo_url?: string | null; whatsapp_instancia?: string | null };
export type Corretor = { id: string; nome: string; creci: string; whatsapp: string; email_agenda: string; especialidade: string; ativo: boolean };
export type Imovel = { id: string; codigo: string; titulo: string; modalidade: string; valor: number; fotos: string[] | null };
