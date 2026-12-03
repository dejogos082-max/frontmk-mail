import { randomBytes, pbkdf2Sync, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { stdin, stdout } from 'node:process';
const rl=createInterface({input:stdin,output:stdout});
const email=(await rl.question('Mailbox email: ')).trim().toLowerCase();
const name=(await rl.question('Display name: ')).trim();
const password=await rl.question('Password (12+ characters): ');rl.close();
if(!/^\\S+@\\S+\\.\\S+$/.test(email)||!name||password.length<12){console.error('Invalid account details.');process.exit(1);}
const salt=randomBytes(16),hash=pbkdf2Sync(password,salt,310000,32,'sha256').toString('hex');
const q=s=>\"'\"+s.replaceAll(\"'\",\"''\")+\"'\";
const sql=\`INSERT INTO users(id,email,display_name,password_hash,password_salt,created_at) VALUES(\${q(randomUUID())},\${q(email)},\${q(name)},\${q(hash)},\${q(salt.toString('hex'))},\${Date.now()});\`;
const run=spawnSync('npx',['wrangler','d1','execute','frontmk-mail-staging','--remote','--command',sql],{stdio:'inherit'});process.exit(run.status??1);
