'use client';
type FormAction=(formData:FormData)=>void|Promise<void>;
export default function ConfirmAction({action,field,value,label,question,className='btn ghost'}:{action:FormAction;field:string;value:string;label:string;question:string;className?:string}){return <form action={action} onSubmit={e=>{if(!window.confirm(question))e.preventDefault()}}><input type="hidden" name={field} value={value}/><button className={className}>{label}</button></form>}
