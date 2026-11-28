"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getBrowserClient } from "../lib/browser";

type Step = "login" | "enroll" | "verify" | "ready";
type Enrollment = {id:string; qr:string; secret:string};
const sections = ["Overview","Websites","Customers","Payments","Licenses","Payment channels","Settlements","Financial review","Audit logs"];

export default function AdminAuth() {
 const [step,setStep]=useState<Step>("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [code,setCode]=useState("");
 const [factorId,setFactorId]=useState("");
 const [enrollment,setEnrollment]=useState<Enrollment|null>(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [summary,setSummary]=useState<unknown>(null);
 const [summaryStatus,setSummaryStatus]=useState("Not requested");
 const inFlight=useRef(false);
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 function clear(){setStep("login");setPassword("");setCode("");setFactorId("");setEnrollment(null);setSummary(null);setSummaryStatus("Not requested");}
 useEffect(()=>{
  let unsubscribe: (()=>void)|undefined;
  try { const {data}=getBrowserClient().auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT") clear();}); unsubscribe=()=>data.subscription.unsubscribe(); }
  catch {setMessage("Application configuration is missing or invalid.");}
  return()=>unsubscribe?.();
 },[]);
 async function run(fn:()=>Promise<void>){
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);setMessage("");
  try{await fn();}catch(e){if(active.current)setMessage(e instanceof Error ? e.message : "Request failed.");}
  finally{inFlight.current=false;if(active.current)setBusy(false);}
 }
 async function serverSession(){
  const c=getBrowserClient();
  const {data,error}=await c.auth.getSession();
  if(error||!data.session)throw new Error("Sign in again.");
  const res=await fetch("/api/admin/session",{method:"POST",headers:{Authorization:"Bearer "+data.session.access_token},cache:"no-store"});
  if(!res.ok)throw new Error("Administrator session could not be verified. Sign in again.");
 }
 async function nextStep(){
  const c=getBrowserClient();
  const {data,error}=await c.auth.getUser();
  if(error||!data.user||data.user.app_metadata.third_party_role!=="master_admin"||!data.user.email_confirmed_at){await c.auth.signOut({scope:"local"});throw new Error("A confirmed administrator account is required.");}
  const level=await c.auth.mfa.getAuthenticatorAssuranceLevel();
  if(level.error)throw new Error("MFA status unavailable.");
  if(level.data.currentLevel==="aal2"){await serverSession();setEnrollment(null);setCode("");setStep("ready");return;}
  const factors=await c.auth.mfa.listFactors();
  if(factors.error)throw new Error("Could not load authentication factors.");
  const factor=factors.data.totp.find(f=>f.status==="verified");
  if(factor){setFactorId(factor.id);setStep("verify");return;}
  setStep("enroll");
 }
 async function login(e:FormEvent){e.preventDefault();await run(async()=>{
  const c=getBrowserClient();const result=await c.auth.signInWithPassword({email:email.trim(),password});setPassword("");
  if(result.error)throw new Error("Login failed. Check your credentials and email confirmation.");
  try{await nextStep();}catch(e){await c.auth.signOut({scope:"local"});clear();throw e;}
 });}
 async function enroll(){await run(async()=>{
  const c=getBrowserClient();
  const list=await c.auth.mfa.listFactors();
  if(list.error)throw new Error("Unable to load MFA factors.");
  if(list.data.all.some(f=>f.status==="verified")){await nextStep();return;}
  // Clear only abandoned, unverified TOTP factors for this authenticated user.
  for(const f of list.data.all.filter(f=>f.factor_type==="totp"&&f.status==="unverified")){const removed=await c.auth.mfa.unenroll({factorId:f.id});if(removed.error)throw new Error("Could not reset unfinished enrollment.");}
  const {data,error}=await c.auth.mfa.enroll({factorType:"totp",friendlyName:"Master Admin"});
  if(error||!data)throw new Error("Could not create authenticator factor.");
  setEnrollment({id:data.id,qr:data.totp.qr_code,secret:data.totp.secret});setFactorId(data.id);setStep("verify");
 });}
 async function verify(e:FormEvent){e.preventDefault();await run(async()=>{
  if(!/^\d{6}$/.test(code))throw new Error("Enter six digits.");
  const result=await getBrowserClient().auth.mfa.challengeAndVerify({factorId,code});setCode("");
  if(result.error)throw new Error("Verification failed. Try the current authenticator code.");
  setEnrollment(null);await nextStep();
 });}
 async function logout(){await run(async()=>{const r=await getBrowserClient().auth.signOut({scope:"local"});clear();if(r.error)throw new Error("Local sign-out completed; server revocation could not be confirmed.");});}
 async function overview(){await run(async()=>{
  setSummary(null);setSummaryStatus("Loading");
  const {data,error}=await getBrowserClient().auth.getSession();
  if(error||!data.session){clear();throw new Error("Sign in again.");}
  const res=await fetch("/api/admin/overview",{method:"POST",headers:{Authorization:"Bearer "+data.session.access_token},cache:"no-store"});
  if(res.status===401||res.status===403){clear();await getBrowserClient().auth.signOut({scope:"local"});throw new Error("Your administrator session is no longer authorized.");}
  if(!res.ok){setSummaryStatus("Backend unavailable or disabled");throw new Error("Overview is not available yet.");}
  const body=await res.json();setSummary(body.data);setSummaryStatus("Verified response");
 });}
 if(step==="ready")return <div className="workspace"><aside><div className="brand"><span className="mark">M</span> Master Admin</div><p className="muted small">CONTROL CENTER</p>{sections.map((s,i)=><div key={s} className={i===0?"nav active":"nav"}>{s}{i>0&&<small>Planned</small>}</div>)}<button className="secondary" disabled={busy} onClick={logout}>Sign out</button></aside><main className="content"><div className="eyebrow">ADMINISTRATION / OVERVIEW</div><h1>Overview</h1><p className="muted">Your administrator session is verified. Operational modules will be added progressively.</p><section className="panel"><h2>Backend overview</h2><p className="muted">{summaryStatus}</p><button disabled={busy} onClick={overview}>Load verified overview</button>{summary!==null&&<pre>{JSON.stringify(summary,null,2)}</pre>}</section>{message&&<p role="alert" className="alert">{message}</p>}</main></div>;
 return <main className="auth"><div className="auth-card"><div className="brand"><span className="mark">M</span> Master Admin</div><div className="eyebrow">RESTRICTED ACCESS</div>
 <h1>{step==="login"?"Welcome back":step==="enroll"?"Secure your account":"Verify your identity"}</h1><p className="muted">{step==="login"?"Sign in with your administrator account.":step==="enroll"?"Set up your authenticator app to continue.":"Enter the current code from your authenticator."}</p>
 {step==="login"&&<form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>Sign in</button></form>}
 {step==="enroll"&&<button disabled={busy} onClick={enroll}>Set up authenticator</button>}
 {step==="verify"&&<form onSubmit={verify}>{enrollment&&<div className="enrollment">{enrollment.qr.startsWith("data:image/svg+xml")&&<img src={enrollment.qr} alt="Authenticator enrollment QR code" width={180} height={180}/>}<p className="muted small">Scan the code, or enter the setup key manually. Keep it private.</p><code>{enrollment.secret}</code></div>}<label>Verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))}/></label><button disabled={busy}>Verify code</button></form>}
 {message&&<p className="alert" role="alert">{message}</p>}{step!=="login"&&<button className="secondary" disabled={busy} onClick={logout}>Sign out</button>}
 <p className="muted small footer">MFA required · No persistent browser tokens</p></div></main>;
}
