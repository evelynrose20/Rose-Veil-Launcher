const test=require('node:test'),assert=require('node:assert/strict'),{serviceStatus,serviceBase}=require('../service-status');
test('uses root public API for every live service request',async()=>{assert.equal(await serviceBase(),'https://api.rosefires.com');const r=await serviceStatus({fetcher:async url=>{assert.equal(url,'https://api.rosefires.com/health');return {ok:true,json:async()=>({service:'dominion-live',status:'ok',revision:0,serverTime:Date.now()})}}});assert.equal(r.state,'online')});
test('unrelated API health response is not a successful Dominion connection',async()=>{const r=await serviceStatus({fetcher:async()=>({ok:true,json:async()=>({status:'ok'})})});assert.equal(r.state,'unavailable')});

test('preserves a configured legacy prefix',async t=>{
  const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'nocturne-service-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const configFile=path.join(dir,'services.json');
  await fs.writeFile(configFile,JSON.stringify({healthUrl:'https://api.rosefires.com/dominion/health'}));
  assert.equal(await serviceBase(configFile),'https://api.rosefires.com/dominion');
});
