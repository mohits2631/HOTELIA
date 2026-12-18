import {z} from 'zod';
export function validBookingDates(checkIn:string,checkOut:string,today=new Date().toISOString().slice(0,10)){
 const iso=(x:string)=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(`${x}T00:00:00Z`))&&new Date(`${x}T00:00:00Z`).toISOString().slice(0,10)===x;
 return iso(checkIn)&&iso(checkOut)&&checkIn>=today&&checkOut>checkIn;
}
export const bookingDetailsSchema=z.object({
 roomId:z.string().uuid(),checkIn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Enter a valid check-in date.'),checkOut:z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Enter a valid check-out date.'),guests:z.coerce.number().int().min(1).max(20),name:z.string().trim().min(2).max(100),email:z.string().email(),phone:z.string().trim().min(7).max(25),requests:z.string().max(1000).optional(),method:z.enum(['pay_at_hotel','demo'])
}).superRefine((data,ctx)=>{if(data.checkOut<=data.checkIn)ctx.addIssue({code:z.ZodIssueCode.custom,path:['checkOut'],message:'Check-out must be after check-in.'});if(data.checkIn<new Date().toISOString().slice(0,10))ctx.addIssue({code:z.ZodIssueCode.custom,path:['checkIn'],message:'Check-in cannot be in the past.'});if(!validBookingDates(data.checkIn,data.checkOut))ctx.addIssue({code:z.ZodIssueCode.custom,path:['checkIn'],message:'Enter valid calendar dates.'});});
export function validateGuestCount(guests:number,capacity:number){return Number.isInteger(guests)&&guests>=1&&guests<=capacity;}
