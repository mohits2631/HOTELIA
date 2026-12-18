import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
export async function createClient() {
  const jar = cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('HOTELIA needs Supabase setup. Copy .env.example to .env.local and add your project URL and anon key.');
  return createServerClient(url, key, { cookies: { getAll() { return jar.getAll(); }, setAll(cookiesToSet) { try { cookiesToSet.forEach(({name,value,options})=>jar.set(name,value,options)); } catch {} } } });
}
