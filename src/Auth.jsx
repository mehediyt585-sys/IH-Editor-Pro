import React, { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data?.session || null);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const run = async (task) => {
    setWorking(true); setMessage('');
    try { await task(); }
    catch (error) { setMessage(error?.message || 'Something went wrong. Please try again.'); }
    finally { setWorking(false); }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!email.trim()) { setMessage('Enter your email address.'); return; }
    if (view !== 'forgot' && password.length < 6) { setMessage('Password must be at least 6 characters.'); return; }
    run(async () => {
      if (view === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin }
        });
        if (error) throw error;
        if (!data.session) setMessage('Account created. Check your email to confirm your account, then log in.');
      } else if (view === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage('Password reset link sent. Check your email.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    });
  };

  const googleLogin = () => run(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    if (error) throw error;
  });

  if (loading) return <div className="auth-screen"><div className="auth-card"><div className="auth-logo">IH</div><p>Checking your account…</p></div></div>;

  if (!isSupabaseConfigured) return <div className="auth-screen"><div className="auth-card auth-setup">
    <div className="auth-logo">IH</div><p className="auth-kicker">IH EDITOR PRO</p><h1>Authentication setup required</h1>
    <p>Login screen is ready, but Supabase credentials are not configured in Cloudflare Pages.</p>
    <ol><li>Create a free project at Supabase.</li><li>In Cloudflare Pages → Settings → Environment variables, add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li><li>Redeploy the website. Then enable Google provider in Supabase Authentication settings.</li></ol>
    <p className="auth-note">Only use the Supabase Project URL and anon/public key. Never put a service_role key in website code.</p>
  </div></div>;

  if (session) return <><div className="auth-userbar"><span>Signed in as <b>{session.user.email}</b></span><button type="button" onClick={() => run(async () => { const { error } = await supabase.auth.signOut(); if (error) throw error; })}>Log out</button></div>{children}</>;

  return <main className="auth-screen"><section className="auth-card">
    <div className="auth-logo">IH</div><p className="auth-kicker">IH EDITOR PRO</p>
    <h1>{view === 'signup' ? 'Create your account' : view === 'forgot' ? 'Reset your password' : 'Welcome back'}</h1>
    <p className="auth-subtitle">{view === 'signup' ? 'Start creating with your free video studio.' : view === 'forgot' ? 'We’ll email you a secure reset link.' : 'Sign in to continue to your video editor.'}</p>
    {view !== 'forgot' && <button className="auth-google" type="button" disabled={working} onClick={googleLogin}><span className="google-g">G</span> Continue with Google</button>}
    {view !== 'forgot' && <div className="auth-divider"><span>OR CONTINUE WITH EMAIL</span></div>}
    <form onSubmit={submit}>
      {view === 'signup' && <label>Full name<input autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your name"/></label>}
      <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      {view !== 'forgot' && <label>Password<input type="password" autoComplete={view === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label>}
      {view === 'login' && <button className="auth-forgot" type="button" onClick={()=>{setView('forgot');setMessage('');}}>Forgot password?</button>}
      <button className="auth-submit" type="submit" disabled={working}>{working ? 'Please wait…' : view === 'signup' ? 'Create account' : view === 'forgot' ? 'Send reset link' : 'Log in'}</button>
    </form>
    {message && <p className="auth-message" role="status">{message}</p>}
    <p className="auth-switch">{view === 'signup' ? 'Already have an account?' : view === 'forgot' ? 'Remembered your password?' : 'New to IH Editor Pro?'} <button type="button" onClick={()=>{setView(view === 'signup' ? 'login' : 'signup');setMessage('');}}>{view === 'signup' || view === 'forgot' ? 'Log in' : 'Create account'}</button></p>
    <p className="auth-free">Free to use · Your videos stay on your device</p>
  </section></main>;
}
