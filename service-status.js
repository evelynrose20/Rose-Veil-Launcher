const fs=require('node:fs/promises'),path=require('node:path');
async function serviceStatus({fetcher=fetch,configFile=path.join(__dirname,'services.json')}={}){
  let config;try{config=JSON.parse(await fs.readFile(configFile,'utf8'))}catch{return {state:'unknown'}}
  if(!config.healthUrl)return {state:'unconfigured'};
  try{const u=new URL(config.healthUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error('Invalid service URL');const response=await fetcher(u.href,{signal:AbortSignal.timeout(6000),redirect:'error',cache:'no-store'});if(!response.ok)return {state:'unavailable'};const data=await response.json();return {state:data.status==='maintenance'?'maintenance':data.status==='ok'?'online':'unavailable'}}catch{return {state:'unavailable'}}
}
module.exports={serviceStatus};
