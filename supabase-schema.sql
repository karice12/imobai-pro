-- Extensão para geração de UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. TABELA: IMOBILIARIAS (Vinculada 1:1 com auth.users)
-- ==============================================================================
CREATE TABLE public.imobiliarias (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  -- Status e instância Evolution API
  whatsapp_instance TEXT UNIQUE,
  whatsapp_status TEXT NOT NULL DEFAULT 'disconnected' CHECK (whatsapp_status IN ('disconnected', 'connecting', 'connected')),
  whatsapp_number TEXT,
  -- Modalidades de atendimento da IA
  ia_venda_ativa BOOLEAN NOT NULL DEFAULT TRUE,
  ia_temporada_ativa BOOLEAN NOT NULL DEFAULT TRUE,
  ia_mensal_ativa BOOLEAN NOT NULL DEFAULT TRUE,
  -- Integração de Catálogo
  catalogo_tipo TEXT DEFAULT 'xml' CHECK (catalogo_tipo IN ('xml', 'sheets')),
  catalogo_url TEXT,
  ultima_sincronizacao TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 2. TABELA: CORRETORES (Equipe e Fila de Rodízio)
-- ==============================================================================
CREATE TABLE public.corretores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  imobiliaria_id UUID NOT NULL REFERENCES public.imobiliarias(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  creci TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  google_agenda_email TEXT NOT NULL,
  especialidade TEXT NOT NULL DEFAULT 'Todas' CHECK (especialidade IN ('Todas', 'Venda', 'Temporada', 'Mensal')),
  ativo_rodizio BOOLEAN NOT NULL DEFAULT TRUE,
  ultimo_atendimento TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 3. TABELA: IMOVEIS (Sincronizados via XML ou Google Sheets)
-- ==============================================================================
CREATE TABLE public.imoveis (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  imobiliaria_id UUID NOT NULL REFERENCES public.imobiliarias(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  modalidade TEXT NOT NULL CHECK (modalidade IN ('Venda', 'Mensal', 'Temporada')),
  valor NUMERIC(14, 2) NOT NULL DEFAULT 0,
  qtd_fotos INTEGER NOT NULL DEFAULT 0,
  cidade TEXT,
  bairro TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(imobiliaria_id, codigo)
);

-- ==============================================================================
-- 4. TABELA: LEADS (Atendimentos e Visitas Fechadas pela IA)
-- ==============================================================================
CREATE TABLE public.leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  imobiliaria_id UUID NOT NULL REFERENCES public.imobiliarias(id) ON DELETE CASCADE,
  corretor_id UUID REFERENCES public.corretores(id) ON DELETE SET NULL,
  cliente_nome TEXT NOT NULL,
  cliente_whatsapp TEXT NOT NULL,
  imovel_titulo TEXT,
  modalidade TEXT CHECK (modalidade IN ('Venda', 'Mensal', 'Temporada')),
  resumo_qualificacao TEXT,
  status TEXT NOT NULL DEFAULT 'em_atendimento' CHECK (status IN ('em_atendimento', 'visita_agendada', 'descartado')),
  data_visita TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) - Isolamento Total por Imobiliária
-- ==============================================================================
ALTER TABLE public.imobiliarias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corretores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imoveis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Políticas para IMOBILIARIAS
CREATE POLICY "Imobiliária vê apenas seu próprio registro"
  ON public.imobiliarias FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Imobiliária atualiza apenas seu próprio registro"
  ON public.imobiliarias FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Imobiliária insere seu próprio registro"
  ON public.imobiliarias FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Políticas para CORRETORES
CREATE POLICY "Acesso total aos corretores da própria imobiliária"
  ON public.corretores FOR ALL
  USING (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  )
  WITH CHECK (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  );

-- Políticas para IMOVEIS
CREATE POLICY "Acesso total aos imóveis da própria imobiliária"
  ON public.imoveis FOR ALL
  USING (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  )
  WITH CHECK (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  );

-- Políticas para LEADS
CREATE POLICY "Acesso total aos leads da própria imobiliária"
  ON public.leads FOR ALL
  USING (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  )
  WITH CHECK (
    imobiliaria_id IN (SELECT id FROM public.imobiliarias WHERE user_id = auth.uid())
  );

-- ==============================================================================
-- TRIGGER: Cria automaticamente a Imobiliária após SignUp no Supabase Auth
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_imobiliaria_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.imobiliarias (user_id, nome, email, whatsapp_instance)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome_imobiliaria', 'Minha Imobiliária'),
    NEW.email,
    'imobai_' || REPLACE(NEW.id::TEXT, '-', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_imobiliaria_user();
