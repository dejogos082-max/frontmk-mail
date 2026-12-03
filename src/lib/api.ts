import type {MailMessage,User} from '../types';
const h={'content-type':'application/json'};
async function req<T>(url:string,init:RequestInit={}):Promise<T>{const r=await fetch(url,{...init,credentials:'same-origin',headers:{...h,...init.headers}});if(!r.ok){const d=await r.json().catch(()=>({error:'Falha'})) as {error?:string};throw new Error(d.error||\`HTTP \${r.status}\`);}return r.json() as Promise<T>;}
export interface MailDomain{domain:string}
export interface RegisterResult{ok:boolean;pending:boolean;email:string;secondaryEmail:string;code:string;verifyAddress:string;subject:string;expiresAt:number}
export interface VerifyResult{active:boolean;email:string}
export const api={
 session:()=>req<{user:User|null}>('/api/session'),
 login:(email:string,password:string)=>req<{user:User}>('/api/login',{method:'POST',body:JSON.stringify({email,password})}),
 logout:()=>req<{ok:boolean}>('/api/logout',{method:'POST',body:'{}'}),
 domains:()=>req<{domains:MailDomain[]}>('/api/domains'),
 register:(alias:string,domain:string,secondaryEmail:string,password:string)=>req<RegisterResult>('/api/register',{method:'POST',body:JSON.stringify({alias,domain,secondaryEmail,password})}),
 verificationStatus:(email:string,password:string)=>req<VerifyResult>('/api/verification/status',{method:'POST',body:JSON.stringify({email,password})}),
 resendVerification:(email:string,password:string)=>req<Pick<RegisterResult,'code'|'subject'|'verifyAddress'|'expiresAt'>>('/api/verification/resend',{method:'POST',body:JSON.stringify({email,password})}),
 messages:(folder:string,q:string)=>req<{messages:MailMessage[]}>(\`/api/messages?folder=\${encodeURIComponent(folder)}&q=\${encodeURIComponent(q)}\`),
 read:(id:string)=>req<{message:MailMessage;body:string;attachments?:{id:string;filename:string;mime_type:string;size_bytes:number}[]}>(\`/api/messages/\${encodeURIComponent(id)}\`),
 star:(id:string,starred:boolean)=>req<{ok:boolean}>(\`/api/messages/\${encodeURIComponent(id)}/star\`,{method:'PATCH',body:JSON.stringify({starred})}),
 move:(id:string,mailbox:string)=>req<{ok:boolean}>(\`/api/messages/\${encodeURIComponent(id)}/move\`,{method:'PATCH',body:JSON.stringify({mailbox})}),
 saveDraft:(id:string,to:string,subject:string,body:string)=>req<{id:string}>('/api/drafts',{method:'PUT',body:JSON.stringify({id,to,subject,body})})
};