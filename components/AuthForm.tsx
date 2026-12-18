'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
export default function AuthForm({ mode }: {mode:'login'|'register'|'forgot'}) {
 const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const params=useSearchParams();
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError('');setBusy(true);try{const db=createClient();const f=new FormData(e.currentTarget);let result;
  if(mode==='register'){if(f.get('password')!==f.get('confirm'))throw new Error('Passwords do not match.');result=await db.auth.signUp({email:String(f.get('email')),password:String(f.get('password')),options:{data:{full_name:f.get('full_name'),phone:f.get('phone')},emailRedirectTo:`${location.origin}/auth/callback`}});if(!result.error){setError('Account created. Check your email to confirm, then sign in.');setBusy(false);return;}}
  else if(mode==='login'){result=await db.auth.signInWithPassword({email:String(f.get('email')),password:String(f.get('password'))});if(!result.error){let destination=new URL(params.get('next')||'/mybookings',location.origin);if(destination.origin!==location.origin)destination=new URL('/mybookings',location.origin);for(const key of ['checkIn','checkOut','guests']){const value=params.get(key);if(value)destination.searchParams.set(key,value)}location.assign(destination.pathname+destination.search);return;}}
  else {result=await db.auth.resetPasswordForEmail(String(f.get('email')),{redirectTo:`${location.origin}/auth/reset`});if(!result.error){setError('Password reset link sent. Check your inbox.');setBusy(false);return;}}
  if(result?.error)throw result.error;
 }catch(err){setError(err instanceof Error?err.message:'Unable to continue.');}setBusy(false);}
 return <form className="stack" onSubmit={submit}>{mode==='register'&&<><div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" name="full_name" required minLength={2} autoComplete="name"/></div><div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" required minLength={7} autoComplete="tel"/></div></>}
 <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" required autoComplete="email"/></div>{mode!=='forgot'&&<div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} required autoComplete={mode==='login'?'current-password':'new-password'}/></div>}{mode==='register'&&<div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" required minLength={8}/></div>}
 {error&&<p className="noticebox" role="status">{error}</p>}<button disabled={busy} className="btn gold">{busy?'Please wait…':mode==='register'?'Create account':mode==='forgot'?'Send reset link':'Sign in'}</button>
 {mode==='login'&&<p className="muted">Forgot password? <Link href="/forgotpassword">Reset it</Link></p>}{mode==='login'&&<p className="muted">New to HOTELIA? <Link href="/register">Create an account</Link></p>}{mode==='register'&&<p className="muted">Already registered? <Link href="/login">Sign in</Link></p>}</form>;
}
