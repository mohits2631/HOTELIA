import {requireAdmin} from '@/lib/auth';
import {money} from '@/lib/format';
import RevenueCharts from '@/components/RevenueCharts';

export default async function Reports({searchParams}:{searchParams:{from?:string;to?:string}}){
  const {supabase}=await requireAdmin();
  let query=supabase.from('bookings').select('*,rooms(category)').order('check_in');
  if(searchParams.from)query=query.gte('check_in',searchParams.from);
  if(searchParams.to)query=query.lte('check_in',searchParams.to);
  const {data}=await query;
  const bookings=data||[];
  const valid=bookings.filter(b=>b.booking_status!=='cancelled');
  const bookingValue=valid.reduce((sum,b)=>sum+Number(b.total_amount),0);
  const demoValue=valid.filter(b=>b.payment_method==='demo'&&b.payment_status==='paid').reduce((sum,b)=>sum+Number(b.total_amount),0);
  const dailyMap=new Map<string,{count:number;value:number}>();
  for(const booking of bookings){
    const item=dailyMap.get(booking.check_in)||{count:0,value:0};
    item.count+=1;
    if(booking.booking_status!=='cancelled')item.value+=Number(booking.total_amount);
    dailyMap.set(booking.check_in,item);
  }
  const daily=[...dailyMap].sort(([a],[b])=>a.localeCompare(b)).map(([day,item])=>({day,...item}));
  const monthMap=new Map<string,{bookings:number;revenue:number}>();
  for(const booking of valid){
    const month=booking.check_in.slice(0,7),item=monthMap.get(month)||{bookings:0,revenue:0};
    item.bookings+=1;item.revenue+=Number(booking.total_amount);monthMap.set(month,item);
  }
  const months=[...monthMap].sort(([a],[b])=>a.localeCompare(b)).map(([month,item])=>({month,...item}));
  const categoryMap=new Map<string,number>();
  for(const booking of valid){const name=booking.rooms?.category||'Other';categoryMap.set(name,(categoryMap.get(name)||0)+1);}
  const categories=[...categoryMap].map(([name,value])=>({name,value}));
  const statuses=['confirmed','checked_in','checked_out','cancelled'].map(name=>({name,value:bookings.filter(b=>b.booking_status===name).length}));
  const popular=[...categories].sort((a,b)=>b.value-a.value)[0]?.name||'—';
  return <>
    <h2>Revenue reports</h2>
    <form className="filters"><div className="field"><label>From</label><input type="date" name="from" defaultValue={searchParams.from}/></div><div className="field"><label>To</label><input type="date" name="to" defaultValue={searchParams.to}/></div><button className="btn">Apply dates</button></form>
    <div className="stats"><div className="stat"><span>Booking arrivals</span><strong>{bookings.length}</strong></div><div className="stat"><span>Arrival days with bookings</span><strong>{daily.length}</strong></div><div className="stat"><span>Confirmed booking value</span><strong>{money(bookingValue)}</strong></div><div className="stat"><span>Demo payment value</span><strong>{money(demoValue)}</strong></div><div className="stat"><span>Most popular category</span><strong>{popular}</strong></div></div>
    <p className="muted">Confirmed booking value excludes cancelled reservations. Demo payment value counts only paid demo transactions.</p>
    <section className="adminsection"><RevenueCharts months={months} categories={categories} statuses={statuses}/></section>
    <section className="adminsection"><h2>Daily bookings</h2><div className="tablewrap"><table><thead><tr><th>Check-in date</th><th>Bookings</th><th>Non-cancelled booking value</th></tr></thead><tbody>{daily.map(row=><tr key={row.day}><td>{row.day}</td><td>{row.count}</td><td>{money(row.value)}</td></tr>)}</tbody></table>{daily.length===0&&<div className="empty">No bookings in the selected date range.</div>}</div></section>
  </>;
}
