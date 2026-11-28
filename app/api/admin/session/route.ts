import {verifyAdmin,response} from "../../../../lib/server-auth";
export async function POST(req:Request){try{return await verifyAdmin(req)?response({success:true}):response({success:false},403);}catch{return response({success:false},503);}}
