import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL;
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data: imobiliaria, error: dbError } = await supabase
      .from('imobiliarias')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (dbError || !imobiliaria) {
      return NextResponse.json(
        { error: 'Imobiliária não encontrada' },
        { status: 404 }
      );
    }

    const instanceName =
      imobiliaria.whatsapp_instance || `imobai_${imobiliaria.id.replace(/-/g, '')}`;

    if (!EVOLUTION_API_URL || !EVOLUTION_API_KEY) {
      return NextResponse.json(
        { error: 'Variáveis EVOLUTION_API_URL ou EVOLUTION_API_KEY não configuradas.' },
        { status: 500 }
      );
    }

    // 1. Tenta criar a instância (caso já exista, a Evolution API retorna erro controlado e seguimos para connect)
    const createRes = await fetch(`${EVOLUTION_API_URL}/instance/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: EVOLUTION_API_KEY,
      },
      body: JSON.stringify({
        instanceName,
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
      }),
    });

    let qrBase64: string | null = null;

    if (createRes.ok) {
      const createData = await createRes.json();
      qrBase64 = createData?.qrcode?.base64 || createData?.base64 || null;
    }

    // 2. Se não veio QR Code na criação (instância já existia), busca via /instance/connect
    if (!qrBase64) {
      const connectRes = await fetch(
        `${EVOLUTION_API_URL}/instance/connect/${instanceName}`,
        {
          method: 'GET',
          headers: {
            apikey: EVOLUTION_API_KEY,
          },
        }
      );

      if (!connectRes.ok) {
        return NextResponse.json(
          { error: 'Falha ao consultar QR Code na Evolution API' },
          { status: 502 }
        );
      }

      const connectData = await connectRes.json();
      qrBase64 = connectData?.base64 || connectData?.qrcode?.base64 || null;

      // Verifica se já está conectada
      if (connectData?.instance?.state === 'open') {
        await supabase
          .from('imobiliarias')
          .update({
            whatsapp_status: 'connected',
            whatsapp_instance: instanceName,
          })
          .eq('id', imobiliaria.id);

        return NextResponse.json({
          status: 'connected',
          instanceName,
        });
      }
    }

    await supabase
      .from('imobiliarias')
      .update({
        whatsapp_status: 'connecting',
        whatsapp_instance: instanceName,
      })
      .eq('id', imobiliaria.id);

    return NextResponse.json({
      status: 'connecting',
      instanceName,
      qrcode: qrBase64,
    });
  } catch (err) {
    console.error('Erro /api/whatsapp/qrcode:', err);
    return NextResponse.json(
      { error: 'Erro interno ao processar conexão WhatsApp' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data: imobiliaria } = await supabase
      .from('imobiliarias')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (!imobiliaria?.whatsapp_instance || !EVOLUTION_API_URL || !EVOLUTION_API_KEY) {
      return NextResponse.json({ status: imobiliaria?.whatsapp_status || 'disconnected' });
    }

    const stateRes = await fetch(
      `${EVOLUTION_API_URL}/instance/connectionState/${imobiliaria.whatsapp_instance}`,
      {
        headers: { apikey: EVOLUTION_API_KEY },
        cache: 'no-store',
      }
    );

    if (stateRes.ok) {
      const stateData = await stateRes.json();
      const state = stateData?.instance?.state;

      if (state === 'open') {
        const ownerJid: string | undefined = stateData?.instance?.ownerJid;
        const phoneNumber = ownerJid ? ownerJid.split('@')[0] : imobiliaria.whatsapp_number;

        await supabase
          .from('imobiliarias')
          .update({
            whatsapp_status: 'connected',
            whatsapp_number: phoneNumber || null,
          })
          .eq('id', imobiliaria.id);

        return NextResponse.json({
          status: 'connected',
          number: phoneNumber,
        });
      }
    }

    return NextResponse.json({ status: imobiliaria.whatsapp_status });
  } catch {
    return NextResponse.json({ status: 'disconnected' });
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { data: imobiliaria } = await supabase
      .from('imobiliarias')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (!imobiliaria) {
      return NextResponse.json({ error: 'Imobiliária não encontrada' }, { status: 404 });
    }

    if (imobiliaria.whatsapp_instance && EVOLUTION_API_URL && EVOLUTION_API_KEY) {
      await fetch(
        `${EVOLUTION_API_URL}/instance/logout/${imobiliaria.whatsapp_instance}`,
        {
          method: 'DELETE',
          headers: { apikey: EVOLUTION_API_KEY },
        }
      ).catch(() => null);
    }

    await supabase
      .from('imobiliarias')
      .update({
        whatsapp_status: 'disconnected',
        whatsapp_number: null,
      })
      .eq('id', imobiliaria.id);

    return NextResponse.json({ status: 'disconnected' });
  } catch (err) {
    console.error('Erro DELETE /api/whatsapp/qrcode:', err);
    return NextResponse.json({ error: 'Erro ao desconectar instância' }, { status: 500 });
  }
}