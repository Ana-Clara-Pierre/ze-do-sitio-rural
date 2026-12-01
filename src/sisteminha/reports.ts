import { AUDIO_LIMIT } from './field';
import { supabase } from '@/integrations/supabase/client';

export type FieldReport = { id: string; owner: string; m: string; t: number; photo: Blob | null; audio: Blob | null; seconds: number; sent: boolean };
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=> {
    const req=indexedDB.open('safras-relatos-v1',1);
    req.onupgradeneeded=()=> { req.result.createObjectStore('reports',{keyPath:'id'}); };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
export async function saveReport(report: FieldReport) {
  if (!report.photo && !report.audio) throw new Error('Escolha uma foto ou grave sua mensagem.');
  if(report.seconds > AUDIO_LIMIT) throw new Error('A mensagem pode ter até quinze segundos.');
  const db=await openDb();
  await new Promise<void>((resolve,reject)=> { const tx=db.transaction('reports','readwrite'); tx.objectStore('reports').put(report); tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error); });
  db.close();
}
export async function listReports(owner: string) {
  const db=await openDb();
  const all=await new Promise<FieldReport[]>((resolve,reject)=> { const r=db.transaction('reports').objectStore('reports').getAll(); r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error); });
  db.close(); return all.filter(r=>r.owner===owner);
}
let running: Promise<void> | null=null;
export function syncReports(owner:string):Promise<void> {
  if(running) return running;
  running=upload(owner).finally(()=> { running=null; }); return running;
}
async function upload(owner:string) {
  if(owner==='local' || !navigator.onLine) return;
  const db=supabase as any;
  const reports=await listReports(owner);
  for(const report of reports.filter(r=>!r.sent)) {
    const paths:{photo:string|null;audio:string|null}={photo:null,audio:null};
    for(const kind of ['photo','audio'] as const) {
      const blob=report[kind]; if(!blob) continue;
      const extension=kind==='photo'?'jpg':blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm';
      const path=owner+'/'+report.id+'/'+kind+'.'+extension;
      const {error}=await supabase.storage.from('safras-relatos').upload(path,blob,{contentType:blob.type,upsert:false});
      if(error && !/already exists|duplicate/i.test(error.message)) throw error;
      paths[kind]=path;
    }
    const {error}=await db.from('relatos_campo').upsert({id:report.id,agricultor_id:owner,modulo:report.m,data:new Date(report.t).toISOString(),foto_path:paths.photo,audio_path:paths.audio,audio_segundos:report.seconds},{onConflict:'id',ignoreDuplicates:true});
    if(error) throw error;
    await saveReport({...report,sent:true});
  }
}
export async function compressPhoto(file:File):Promise<Blob> {
  const img=await createImageBitmap(file);
  const scale=Math.min(1,1200/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
  canvas.getContext('2d')?.drawImage(img,0,0,canvas.width,canvas.height);img.close();
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Não consegui guardar essa foto. Tente outra.')),'image/jpeg',0.8));
}