import { createClient } from "@supabase/supabase-js";
export const headers={"Cache-Control":"no-store"};
export function response(body:unknown,status=200){return Response.json(body,{status,headers});}
export async function verifyAdmin(req:Request){
 const auth=req.headers.get("authorization")||"";
 if(!/^Bearer [A-Za-z0-9._~-]{1,8192}$/.test(auth))return null;
 const token=auth.slice(7);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key?.startsWith("sb_publishable_"))throw new Error("Configuration unavailable");
 const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:"Bearer "+token}}});
 const {data,error}=await c.auth.getUser(token);
 if(error||!data.user||!data.user.email_confirmed_at||data.user.app_metadata.third_party_role!=="master_admin")return null;
 // Claims are parsed only after the Auth service has verified the token.
 const payload=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString("utf8"));
 if(payload.aal!=="aal2"||payload.sub!==data.user.id||typeof payload.session_id!=="string")return null;
 const verified=await c.rpc("third_party_verify_admin_session",{p_user_id:data.user.id,p_session_id:payload.session_id});
 if(verified.error||verified.data!==true)return null;
 return {url,key,token};
}
