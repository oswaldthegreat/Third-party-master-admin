import {verifyAdmin,response} from "../../../../lib/server-auth";
export async function POST(req:Request){try{
 const a=await verifyAdmin(req);if(!a)return response({success:false},403);
 const end=new Date();const start=new Date(end.getTime()-30*86400000);
 const res=await fetch(new URL("/functions/v1/third-party-admin",a.url),{method:"POST",headers:{Authorization:"Bearer "+a.token,apikey:a.key,"Content-Type":"application/json"},body:JSON.stringify({action:"get_dashboard_summary",params:{start_at:start.toISOString(),end_at:end.toISOString()}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)return response({success:false},res.status===401||res.status===403?403:503);
 const body=await res.json();if(body.success!==true)return response({success:false},503);
 return response({success:true,data:body.data});
 }catch{return response({success:false},503);}}
