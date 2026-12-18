import {requireAdmin} from '@/lib/auth';
import Link from 'next/link';
import {saveRoom,changeRoomStatus,deleteRoom} from '@/app/actions';
import ConfirmAction from '@/components/ConfirmAction';
import type {Room} from '@/lib/types';
import {money} from '@/lib/format';

export default async function AdminRooms({searchParams}:{searchParams:{edit?:string;saved?:string;error?:string}}){
  const {supabase}=await requireAdmin();
  const {data}=await supabase.from('rooms').select('*').order('room_number');
  const list=(data||[]) as Room[];
  const edit=list.find(room=>room.id===searchParams.edit);
  return <>
    <section>
      <h2>Room management</h2>
      <p className="muted">Add rooms, edit details and set operational status. Rooms with booking history can be deactivated but cannot be deleted.</p>
      {searchParams.saved&&<p className="noticebox success">Room saved.</p>}
      {searchParams.error&&<p className="noticebox error">{searchParams.error==='history'?'Rooms with booking history cannot be deleted. Set the room to maintenance instead.':`Room could not be saved: ${searchParams.error}`}</p>}
      <div className="summary">
        <h3>{edit?'Edit room':'Add a room'}</h3>
        <form action={saveRoom} className="formgrid">
          {edit&&<input type="hidden" name="id" value={edit.id}/>}
          <div className="field"><label htmlFor="room_number">Room number</label><input id="room_number" name="room_number" defaultValue={edit?.room_number} required/></div>
          <div className="field"><label htmlFor="room_name">Room name</label><input id="room_name" name="room_name" defaultValue={edit?.room_name} required/></div>
          <div className="field"><label htmlFor="category">Category</label><input id="category" name="category" defaultValue={edit?.category} placeholder="Deluxe" required/></div>
          <div className="field"><label htmlFor="price_per_night">Price per night (INR)</label><input id="price_per_night" name="price_per_night" type="number" min="1" step="0.01" defaultValue={edit?.price_per_night} required/></div>
          <div className="field"><label htmlFor="capacity">Maximum guests</label><input id="capacity" name="capacity" type="number" min="1" max="20" defaultValue={edit?.capacity||2} required/></div>
          <div className="field"><label htmlFor="operational_status">Operational status</label><select id="operational_status" name="operational_status" defaultValue={edit?.operational_status||'active'}><option value="active">Active</option><option value="maintenance">Maintenance</option></select></div>
          <div className="field full"><label htmlFor="description">Description</label><textarea id="description" name="description" rows={3} defaultValue={edit?.description} required/></div>
          <div className="field"><label htmlFor="amenities">Amenities, comma separated</label><input id="amenities" name="amenities" defaultValue={edit?.amenities.join(', ')}/></div>
          <div className="field"><label htmlFor="image_url">Photograph URL</label><input id="image_url" name="image_url" type="url" defaultValue={edit?.image_url} required/></div>
          <div className="full actions"><button className="btn gold">{edit?'Save changes':'Add room'}</button>{edit&&<Link className="btn ghost" href="/admin/rooms">Cancel edit</Link>}</div>
        </form>
      </div>
    </section>
    <section className="adminsection">
      <h2>Rooms ({list.length})</h2>
      <div className="tablewrap"><table><thead><tr><th>Room</th><th>Category</th><th>Rate</th><th>Capacity</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{list.map(room=><tr key={room.id}><td>{room.room_name} · {room.room_number}</td><td>{room.category}</td><td>{money(room.price_per_night)}</td><td>{room.capacity}</td><td>{room.operational_status}</td><td><div className="actions">
          <Link href={`/admin/rooms?edit=${room.id}`}>Edit</Link>
          <form action={changeRoomStatus}><input type="hidden" name="id" value={room.id}/><input type="hidden" name="status" value={room.operational_status==='active'?'maintenance':'active'}/><button>{room.operational_status==='active'?'Set maintenance':'Set active'}</button></form>
          <ConfirmAction action={deleteRoom} field="id" value={room.id} label="Delete if unused" question="Delete this room if it has no booking history?"/>
        </div></td></tr>)}</tbody>
      </table></div>
    </section>
  </>;
}
