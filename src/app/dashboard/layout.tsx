import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Imobiliaria } from '@/types/database';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  let { data: imobiliaria } = await supabase
    .from('imobiliarias')
    .select('*')
    .eq('user_id', user.id)
    .single();

  // Fallback caso o registro ainda não exista por algum motivo
  if (!imobiliaria) {
    const { data: created } = await supabase
      .from('imobiliarias')
      .insert({
        user_id: user.id,
        nome: user.user_metadata?.nome_imobiliaria || 'Minha Imobiliária',
        email: user.email || '',
        whatsapp_instance: `imobai_${user.id.replace(/-/g, '')}`,
      })
      .select()
      .single();
    imobiliaria = created;
  }

  const typedImob = imobiliaria as Imobiliaria;

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Header
          imobiliariaNome={typedImob?.nome || 'Minha Imobiliária'}
          whatsappStatus={typedImob?.whatsapp_status || 'disconnected'}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}