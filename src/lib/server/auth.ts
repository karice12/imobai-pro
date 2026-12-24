import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function getCompanyContext(){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)return {response:NextResponse.json({error:"Não autenticado."},{status:401}) as NextResponse,supabase:null,user:null,company:null,role:null};
 const {data:company,error:companyError}=await supabase.from("imobiliarias").select("id,nome,whatsapp_instancia,owner_id,tipo_conta").maybeSingle();
 if(companyError)return {response:NextResponse.json({error:companyError.message},{status:400}) as NextResponse,supabase:null,user:null,company:null,role:null};
 if(!company)return {response:NextResponse.json({error:"Nenhuma operação vinculada a esta conta."},{status:404}) as NextResponse,supabase:null,user:null,company:null,role:null};
 if(company.owner_id===user.id)return {response:null,supabase,user,company,role:"owner" as const};
 const {data:member,error:memberError}=await supabase.from("imobiliaria_membros").select("papel").eq("imobiliaria_id",company.id).eq("user_id",user.id).eq("ativo",true).maybeSingle();
 if(memberError||!member)return {response:NextResponse.json({error:"Acesso à equipe indisponível."},{status:403}) as NextResponse,supabase:null,user:null,company:null,role:null};
 return {response:null,supabase,user,company,role:member.papel as "gestor"|"corretor"};
}
export function evolutionConfig(){let base=process.env.EVOLUTION_API_URL?.replace(/\/$/,"");const key=process.env.EVOLUTION_API_KEY;if(!base||!key)throw new Error("Configure EVOLUTION_API_URL e EVOLUTION_API_KEY no ambiente do servidor.");
 // Em desenvolvimento o Next costuma rodar no Windows host, fora da rede Docker.
 // Nesse caso o alias evolution_api só existe entre containers; localhost expõe a porta publicada.
 if(process.env.NODE_ENV==="development"){try{const url=new URL(base);if(url.hostname==="evolution_api")base=`${url.protocol}//localhost${url.port?`:${url.port}`:""}`;}catch{}}
 return {base,key};}

export function companyInstanceName(companyId: string) {
 return `imobai-${companyId.replaceAll("-", "")}`;
}

export async function configureEvolutionWebhook(base: string, key: string, instance: string) {
 const url = process.env.EVOLUTION_WEBHOOK_URL;
 const token = process.env.EVOLUTION_WEBHOOK_TOKEN;
 if (!url || !token) throw new Error("Configure EVOLUTION_WEBHOOK_URL e EVOLUTION_WEBHOOK_TOKEN no servidor antes de conectar o WhatsApp.");
 const response = await fetch(`${base}/webhook/set/${encodeURIComponent(instance)}`, {
  method: "POST",
  headers: { "Content-Type": "application/json", apikey: key },
  body: JSON.stringify({ webhook: { enabled: true, url, webhookByEvents: false, base64: false, events: ["MESSAGES_UPSERT"], headers: { "x-imobai-token": token } } }),
  cache: "no-store",
 });
 if (!response.ok) {
  const payload = await response.json().catch(() => ({}));
  throw new Error(typeof payload.message === "string" ? payload.message : "A Evolution não aceitou a configuração segura do webhook.");
 }
}
