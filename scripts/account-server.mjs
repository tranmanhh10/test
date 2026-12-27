import { readFileSync } from 'node:fs';
import { dirname,join } from 'node:path';
import { database,databasePath } from '../auth/storage.mjs';
import { accountWebsite } from '../auth/website.mjs';
import { fileObjects } from '../auth/object-files.mjs';

let db;
try {
  const production=process.env.NODE_ENV==='production';
  const localPort=Number(process.env.ASL_PORT||3100);
  if(!production&&(!Number.isInteger(localPort)||localPort<1024||localPort>65535)) throw new Error('Choose a valid local port.');
  const origin=new URL(production?process.env.ASL_ORIGIN:'http://127.0.0.1:'+localPort);
  let tls;
  if(production) {
    if(origin.protocol!=='https:'||origin.href!==origin.origin+'/'||
      !process.env.ASL_TLS_KEY||!process.env.ASL_TLS_CERT) throw new Error('Production requires an HTTPS origin and TLS certificate and key files.');
    tls={key:readFileSync(process.env.ASL_TLS_KEY),cert:readFileSync(process.env.ASL_TLS_CERT),minVersion:'TLSv1.2'};
  }
  const file=databasePath();
  db=database(file);
  const server=accountWebsite(db,origin,fileObjects(join(dirname(file),'media')),{tls});
  server.on('error',error=>{console.error('Could not start server: '+error.code);process.exitCode=1;});
  server.listen(Number(origin.port||(production?443:localPort)),production?(process.env.ASL_BIND||'127.0.0.1'):'127.0.0.1',
    ()=>console.log('Sign in at '+origin.origin+'/admin/login/'));
} catch(error) {
  db?.close();
  console.error(error.message);
  process.exitCode=1;
}
