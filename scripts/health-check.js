import {readFileSync} from 'node:fs';
const host=process.env.FASTAPI_DEPLOY_HOST;if(!host)throw Error('Missing FASTAPI_DEPLOY_HOST');
const expected=JSON.parse(readFileSync('dist/build-info.json','utf8'));
const pkg=JSON.parse(readFileSync('package.json','utf8'));
for(let i=1;i<=15;i++){
 try{const r=await fetch(`http://${host}:3000/health`,{signal:AbortSignal.timeout(3000)});const h=await r.json();if(r.ok&&h.status==='ok'&&h.service===pkg.name&&h.version===pkg.version&&h.commit===expected.commit){console.log('Health Check PASSED',h);process.exit(0);}throw Error('Service/version/commit mismatch');}catch(e){console.log(`Attempt ${i}: ${e.message}`);if(i<15)await new Promise(r=>setTimeout(r,3000));}
}
process.exit(1);
