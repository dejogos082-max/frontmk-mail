import type { MailAttachment } from '../types';

function formatSize(bytes:number){
  if(!Number.isFinite(bytes)||bytes<=0)return '0 B';
  const units=['B','KB','MB','GB','TB'];let value=bytes,index=0;
  while(value>=1024&&index<units.length-1){value/=1024;index++;}
  return (index===0?Math.round(value):value.toFixed(value>=100?0:1))+' '+units[index];
}
function url(id:string,inline=false){return '/api/attachments/'+encodeURIComponent(id)+(inline?'?inline=1':'');}
export default function AttachmentList({attachments}:{attachments:MailAttachment[]}){
  if(!attachments?.length)return null;
  return <section className="attachments">
    <h3>📎 Anexos <span>{attachments.length}</span></h3>
    <div className="attachment-grid">
      {attachments.map(a=>{
        const expired=!!a.expires_at&&a.expires_at<=Math.floor(Date.now()/1000);
        const image=/^image\/(jpeg|png|gif|webp|avif|bmp)$/i.test(a.mime_type);
        const video=/^video\//i.test(a.mime_type),audio=/^audio\//i.test(a.mime_type),pdf=a.mime_type==='application/pdf';
        return <article className="attachment-card" key={a.id}>
          {expired?<div className="attachment-expired">Arquivo expirado</div>:image?<a className="attachment-preview" href={url(a.id,true)} target="_blank" rel="noopener noreferrer"><img src={url(a.id,true)} alt={a.filename} loading="lazy"/></a>:video?<video className="attachment-preview" controls preload="metadata" src={url(a.id,true)}/>:audio?<audio controls preload="metadata" src={url(a.id,true)}/>:<div className="attachment-file-icon">{pdf?'PDF':'▤'}</div>}
          <div className="attachment-info"><strong title={a.filename}>{a.filename}</strong><small>{formatSize(a.size_bytes)} · {a.mime_type||'arquivo'}</small>
          {a.expires_at&&!expired&&<small className="attachment-retention">Armazenado na nuvem por até 2 dias</small>}
          </div>
          {!expired&&<div className="attachment-actions">{pdf&&<a href={url(a.id,true)} target="_blank" rel="noopener noreferrer">Abrir</a>}<a href={url(a.id)} download={a.filename}>Baixar</a></div>}
        </article>;
      })}
    </div>
  </section>;
}
