import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { database,databasePath,transaction } from '../auth/storage.mjs';
import { emailOf,encodePassword,nextId } from '../auth/secrets.mjs';

async function setup() {
  if(process.argv.length!==3||process.argv[2]!=='setup') throw new Error('Usage: npm run admin -- setup');
  const db=database(databasePath());
  const check=()=>{
    if(db.prepare("SELECT 1 FROM memberships WHERE role='admin'").get()) throw new Error('An administrator already exists.');
  };
  try{
    check();
    if(!process.stdin.isTTY) throw new Error('Use an interactive terminal for initial setup.');
    let hideInput=false;
    const output=new Writable({
      write(data,encoding,done){
        if(hideInput) done();
        else process.stdout.write(data,encoding,done);
      }
    });
    const terminal=createInterface({input:process.stdin,output,terminal:true});
    let email,encoded;
    try{
      email=emailOf(await terminal.question('Administrator email: '));
      if(!email) throw new Error('Enter a valid email address.');
      hideInput=true;
      console.log('Initial password (hidden, minimum 15 characters):');
      const password=await terminal.question('');
      console.log('Repeat initial password (hidden):');
      if(password!==await terminal.question('')) throw new Error('Passwords do not match.');
      encoded=await encodePassword(password);
    } finally{terminal.close();}
    const id=nextId();
    transaction(db,()=>{
      check();
      db.prepare('INSERT INTO accounts (id,email,password_hash) VALUES (?,?,?)').run(id,email,encoded);
      db.prepare("INSERT INTO memberships (user_id,role) VALUES (?,'admin')").run(id);
    });
    console.log('Administrator created.\nEmail: '+email+'\nUser ID: '+id);
  } finally{db.close();}
}
setup().catch(error=>{console.error(error.message);process.exitCode=1;});
