'use client';
import {useMemo,useState} from 'react';
import {createBooking} from '@/app/actions';
import type {Room} from '@/lib/types';
import {money,today} from '@/lib/format';

export default function BookingForm({room,checkIn='',checkOut='',guests=1,name='',email='',phone='',taxRate=5,currency='INR'}:{room:Room;checkIn?:string;checkOut?:string;guests?:number;name?:string;email?:string;phone?:string;taxRate?:number;currency?:string}){
  const [stayIn,setStayIn]=useState(checkIn),[stayOut,setStayOut]=useState(checkOut);
  const estimate=useMemo(()=>{
    if(!stayIn||!stayOut)return null;
    const nights=Math.round((Date.parse(`${stayOut}T00:00:00Z`)-Date.parse(`${stayIn}T00:00:00Z`))/86400000);
    if(!Number.isFinite(nights)||nights<1)return null;
    const subtotal=Number(room.price_per_night)*nights;
    const tax=Math.round(subtotal*taxRate)/100;
    return {nights,subtotal,tax,total:subtotal+tax};
  },[stayIn,stayOut,room.price_per_night,taxRate]);
  return <form action={createBooking} className="summary stack">
    <h2 style={{margin:'0 0 5px'}}>Reserve your stay</h2>
    <input type="hidden" name="roomId" value={room.id}/>
    <div className="formgrid">
      <div className="field"><label htmlFor="checkIn">Check in</label><input id="checkIn" type="date" name="checkIn" min={today()} value={stayIn} onChange={event=>setStayIn(event.target.value)} required/></div>
      <div className="field"><label htmlFor="checkOut">Check out</label><input id="checkOut" type="date" name="checkOut" min={stayIn||today()} value={stayOut} onChange={event=>setStayOut(event.target.value)} required/></div>
      <div className="field"><label htmlFor="guests">Guests</label><input id="guests" type="number" name="guests" min="1" max={room.capacity} defaultValue={guests} required/></div>
      <div className="field"><label htmlFor="guestName">Guest name</label><input id="guestName" name="name" minLength={2} defaultValue={name} required/></div>
      <div className="field"><label htmlFor="guestEmail">Email</label><input id="guestEmail" name="email" type="email" defaultValue={email} required/></div>
      <div className="field"><label htmlFor="guestPhone">Phone</label><input id="guestPhone" name="phone" defaultValue={phone} required/></div>
      <div className="field full"><label htmlFor="requests">Special requests</label><textarea id="requests" name="requests" rows={3} maxLength={1000}/></div>
      <div className="field full"><label htmlFor="paymentMethod">Payment option</label><select id="paymentMethod" name="method"><option value="pay_at_hotel">Pay at Hotel</option><option value="demo">Simulate Successful Payment — DEMO PAYMENT</option></select><small className="muted">Demo option records a simulated payment only. No card or banking details are collected.</small></div>
    </div>
    {estimate?<div className="noticebox"><strong>Stay estimate</strong><div className="summaryrow"><span>Room</span><strong>{room.room_name} · {room.room_number}</strong></div><div className="summaryrow"><span>Check in</span><strong>{stayIn}</strong></div><div className="summaryrow"><span>Check out</span><strong>{stayOut}</strong></div><div className="summaryrow"><span>Stay length</span><strong>{estimate.nights} {estimate.nights===1?'night':'nights'}</strong></div><div className="summaryrow"><span>Room subtotal</span><strong>{money(estimate.subtotal,currency)}</strong></div><div className="summaryrow"><span>Sample tax ({taxRate}%)</span><strong>{money(estimate.tax,currency)}</strong></div><div className="summaryrow"><strong>Estimated total</strong><strong>{money(estimate.total,currency)}</strong></div><small>Final bill is checked and calculated again by the server.</small></div>:<p className="noticebox">Choose valid dates to see the stay estimate.</p>}
    <button className="btn gold">Confirm booking</button>
    <small className="muted">Estimate only. The server uses the current database room rate and sample tax setting.</small>
  </form>;
}
