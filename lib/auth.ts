import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
export async function currentUser() { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); return { supabase, user }; }
export async function requireUser(next = '/mybookings') { const { supabase, user } = await currentUser(); if (!user) redirect(`/login?next=${encodeURIComponent(next)}`); return { supabase, user }; }
export async function requireAdmin() { const ctx = await requireUser('/admin'); const { data } = await ctx.supabase.from('profiles').select('role').eq('id', ctx.user.id).single(); if (data?.role !== 'admin') redirect('/?error=admin'); return ctx; }
