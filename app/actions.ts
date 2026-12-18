'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { bookingDetailsSchema } from '@/lib/booking-validation';
import { currentUser, requireAdmin, requireUser } from '@/lib/auth';
export async function createBooking(form: FormData) {
  const parsed = bookingDetailsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(`/rooms/${form.get('roomId')}?error=invalid`);
  const { supabase, user } = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/rooms/${parsed.data.roomId}`)}&checkIn=${parsed.data.checkIn}&checkOut=${parsed.data.checkOut}&guests=${parsed.data.guests}`);
  const d = parsed.data;
  const { data, error } = await supabase.rpc('create_booking', { p_room_id: d.roomId, p_check_in: d.checkIn, p_check_out: d.checkOut, p_number_of_guests: d.guests, p_guest_name: d.name, p_guest_email: d.email, p_guest_phone: d.phone, p_special_requests: d.requests || null, p_payment_method: d.method });
  if (error) redirect(`/rooms/${d.roomId}?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/mybookings'); redirect(`/mybookings/${data.booking_id}?created=1`);
}
export async function cancelBooking(form: FormData) {
  const { supabase } = await requireUser('/mybookings');
  const { error } = await supabase.rpc('cancel_booking', { p_booking_id: String(form.get('bookingId')) });
  if (error) redirect(`/mybookings?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/mybookings'); redirect('/mybookings?cancelled=1');
}
export async function updateProfile(form: FormData) {
  const { supabase, user } = await requireUser('/profile');
  const values = z.object({ full_name: z.string().trim().min(2).max(100), phone: z.string().trim().min(7).max(25) }).safeParse({ full_name: form.get('full_name'), phone: form.get('phone') });
  if (!values.success) redirect('/profile?error=invalid');
  const { error } = await supabase.from('profiles').update(values.data).eq('id', user.id);
  if (error) redirect('/profile?error=save'); revalidatePath('/profile'); redirect('/profile?saved=1');
}
export async function saveRoom(form: FormData) {
  const { supabase } = await requireAdmin();
  const schema = z.object({ id: z.string().optional(), room_number: z.string().min(1).max(12), room_name: z.string().min(2).max(80), category: z.string().min(2), description: z.string().min(10), price_per_night: z.coerce.number().positive(), capacity: z.coerce.number().int().min(1).max(20), amenities: z.string(), image_url: z.string().url(), operational_status: z.enum(['active','maintenance']) });
  const raw = Object.fromEntries(form); const p = schema.safeParse(raw); if (!p.success) redirect('/admin/rooms?error=invalid');
  const { id, amenities, ...fields } = p.data; const payload = { ...fields, amenities: amenities.split(',').map(x=>x.trim()).filter(Boolean) };
  const result = id ? await supabase.from('rooms').update(payload).eq('id',id) : await supabase.from('rooms').insert(payload);
  if (result.error) redirect(`/admin/rooms?error=${encodeURIComponent(result.error.message)}`); revalidatePath('/'); revalidatePath('/rooms'); revalidatePath('/admin/rooms'); redirect('/admin/rooms?saved=1');
}
export async function changeRoomStatus(form: FormData) { const { supabase } = await requireAdmin(); const id=String(form.get('id')); const status=String(form.get('status')); if(!['active','maintenance'].includes(status)) redirect('/admin/rooms'); const {error}=await supabase.from('rooms').update({operational_status:status}).eq('id',id); if(error) redirect('/admin/rooms?error=update'); revalidatePath('/rooms'); revalidatePath('/admin/rooms'); redirect('/admin/rooms?saved=1'); }
export async function deleteRoom(form: FormData) { const {supabase}=await requireAdmin();const id=String(form.get('id'));const {count,error:countError}=await supabase.from('bookings').select('id',{count:'exact',head:true}).eq('room_id',id);if(countError||count)redirect('/admin/rooms?error=history');const {error}=await supabase.from('rooms').delete().eq('id',id);if(error)redirect(`/admin/rooms?error=${encodeURIComponent(error.message)}`);revalidatePath('/rooms');revalidatePath('/admin/rooms');redirect('/admin/rooms?saved=1'); }
export async function adminBookingStatus(form: FormData) { const { supabase }=await requireAdmin(); const id=String(form.get('id')); const status=String(form.get('status')); if(!['confirmed','checked_in','checked_out','cancelled'].includes(status)) redirect('/admin/bookings'); const {error}=await supabase.rpc('admin_set_booking_status',{p_booking_id:id,p_new_status:status}); if(error) redirect(`/admin/bookings?error=${encodeURIComponent(error.message)}`); revalidatePath('/admin/bookings'); revalidatePath('/mybookings'); redirect('/admin/bookings?saved=1'); }
export async function saveSettings(form: FormData) { const {supabase}=await requireAdmin(); const schema=z.object({id:z.string().uuid(),hotel_name:z.string().min(2),description:z.string().min(20),address:z.string().min(4),phone:z.string().min(7),email:z.string().email(),facilities:z.string(),check_in_time:z.string(),check_out_time:z.string(),currency:z.string().length(3),sample_tax_rate:z.coerce.number().min(0).max(100)}); const p=schema.safeParse(Object.fromEntries(form)); if(!p.success) redirect('/admin/settings?error=invalid'); const {id,facilities,...data}=p.data; const {error}=await supabase.from('hotel_settings').update({...data,facilities:facilities.split(',').map(x=>x.trim()).filter(Boolean)}).eq('id',id); if(error) redirect('/admin/settings?error=save'); revalidatePath('/'); redirect('/admin/settings?saved=1'); }
