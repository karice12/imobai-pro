# Estado da plataforma

## Verificado em 24/12/2026

- O Supabase tem RLS ativo em `imobiliarias`, `corretores`, `imoveis`, `leads`, `imobai_conversas`, `imobiliaria_membros` e `imobiliaria_convites`.
- Uma sessão autenticada sem vínculo recebeu zero registros nas sete tabelas em um teste de consulta. A edição direta de membros ficou restrita ao campo `ativo`; o banco rejeita leads ligados a imóveis ou corretores de outra operação.
- Uma operação pode ser imobiliária ou conta de corretor autônomo. Titulares de imobiliária emitem convites que expiram em 48 horas. Funcionários confirmam o e-mail antes de aceitar. Gestores veem a operação; corretores veem somente os leads atribuídos ao seu perfil.
- A instância Evolution é derivada do UUID da operação. O vínculo é validado no banco e protegido por índice único.
- O webhook do n8n exige credencial `Header Auth`. A Evolution envia o cabeçalho e o evento `MESSAGES_UPSERT` para o fluxo local publicado. Um evento sintético sem token recebeu 403; o mesmo evento autenticado recebeu 200. Eventos enviados pelo próprio número são filtrados.
- O build de produção do Next.js passou. A Evolution e o n8n responderam às verificações locais.

## Para validar antes do uso com clientes

1. Escanear o QR Code da instância com um número autorizado e testar uma conversa real, incluindo qualificação, catálogo, corretores, agenda e resposta no WhatsApp. Esse teste depende do aparelho do titular e ainda não ocorreu.
2. Hospedar Evolution e n8n com HTTPS e endpoints alcançáveis pela Vercel. Atualmente ambos estão ligados apenas ao Docker local (`127.0.0.1`), portanto a implantação Vercel serve para testar interface e acesso, mas não cria conexões WhatsApp.
3. Testar isolamento com duas contas de imobiliárias distintas e um corretor convidado. Conferir leitura, escrita, atualização e exclusão em cada tabela e nas rotas da aplicação.
4. Definir retenção de conversas e leads, auditoria operacional e rotina de exclusão de dados pessoais antes de atender clientes em produção.
5. Revisar as credenciais de OpenAI e Google Calendar no fluxo n8n e testar os caminhos de erro, especialmente indisponibilidade de agenda e instância sem vínculo.
