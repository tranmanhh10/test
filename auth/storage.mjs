import { DatabaseSync } from 'node:sqlite';
import { readFileSync,readdirSync,mkdirSync,chmodSync } from 'node:fs';
import { resolve,dirname } from 'node:path';

export function transaction(db,work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result=work();
    db.exec('COMMIT');
    return result;
  } catch(error) {db.exec('ROLLBACK');throw error;}
}

const expected={
  '0000_cms.sql':['content_items','revisions','drafts','releases','release_items','active_release','memberships','audit_events'],
  '0001_inquiries.sql':['inquiries'],
  '0002_images.sql':['cms_images','cms_image_usage','cms_image_revision_insert','cms_image_release_insert']
};
export const databasePath=()=>resolve(process.env.ASL_DATABASE||'account-data/cms.sqlite');
export function database(file) {
  if(file!==':memory:') mkdirSync(dirname(file),{mode:0o700,recursive:true});
  const db=new DatabaseSync(file);
  try {
    if(file!==':memory:'&&process.platform!=='win32') chmodSync(file,0o600);
    db.exec('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
    transaction(db,()=>{
      db.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
      const dir=new URL('../drizzle/',import.meta.url);
      const steps=readdirSync(dir).filter(x=>x.endsWith('.sql')).sort().map(x=>[x,new URL(x,dir)]);
      steps.push(['account/schema.sql',new URL('./schema.sql',import.meta.url)]);
      const has=db.prepare('SELECT 1 FROM sqlite_schema WHERE name=?');
      for(const [name,url] of steps) {
        if(db.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(name)) continue;
        const relevant=expected[name]||[];
        const count=relevant.filter(x=>has.get(x)).length;
        if(count&&count!==relevant.length) throw new Error('CMS migration history is incomplete.');
        if(!count) db.exec(readFileSync(url,'utf8'));
        db.prepare('INSERT INTO local_migrations VALUES (?)').run(name);
      }
      if(db.prepare("SELECT 1 FROM pragma_table_info('accounts') WHERE name='image_verifier'").get()) {
        db.exec(readFileSync(new URL('./drop-image-credential.sql',import.meta.url),'utf8'));
        db.prepare('INSERT INTO local_migrations VALUES (?)').run('account/drop-image-credential.sql');
      }
    });
    return db;
  } catch(error) {db.close();throw error;}
}

export function cmsDatabase(db) {
  function prepare(sql,values=[]) {
    const statement=db.prepare(sql);
    return {bind:(...args)=>prepare(sql,args),
      first:key=>{const row=statement.get(...values);return key?row?.[key]??null:row??null;},
      all:()=>({results:statement.all(...values)}),
      run:()=>({meta:statement.run(...values)}),
      execute:()=>statement.columns().length?{results:statement.all(...values)}:{meta:statement.run(...values)}};
  }
  return {prepare,batch:queries=>transaction(db,()=>queries.map(query=>query.execute()))};
}

// The limit is committed before checking a credential, so a restart cannot restore attempts.
export function allow(db,scope,max,duration) {
  const now=Date.now();
  return transaction(db,()=>{
    db.prepare('DELETE FROM verification_limits WHERE expires_at<=?').run(now);
    const row=db.prepare('SELECT attempts FROM verification_limits WHERE scope=?').get(scope);
    if(row) {
      if(row.attempts>=max) return false;
      db.prepare('UPDATE verification_limits SET attempts=attempts+1 WHERE scope=?').run(scope);
    } else {
      if(db.prepare('SELECT COUNT(*) AS n FROM verification_limits').get().n>=2048) return false;
      db.prepare('INSERT INTO verification_limits VALUES (?,?,?)').run(scope,1,now+duration);
    }
    return true;
  });
}
