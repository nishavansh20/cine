#!/bin/bash
D="/tmp/claude-0/-home-claude/1314f83a-ce32-50c9-9f57-18dec48b7699/scratchpad/w"
"$D/srv.sh" stop; cd "$D/New folder (2)"; rm -f data/store.json data/secret.key
"$D/srv.sh" start; sleep 1.5; "$D/srv.sh" stop
node -e "
const crypto=require('crypto');const fs=require('fs');
const s=JSON.parse(fs.readFileSync('data/store.json','utf8'));
const salt='abc123',N=16384,r=8,p=1;
const dk=crypto.scryptSync('testpass123',salt,64,{N,r,p,maxmem:132*N*r*p});
s.users.tester={password:'scrypt:'+N+':'+r+':'+p+'\$'+salt+'\$'+dk.toString('hex'),role:'host'};
s.entries=[];fs.writeFileSync('data/store.json',JSON.stringify(s));"
"$D/srv.sh" start; sleep 1.2; echo ready
