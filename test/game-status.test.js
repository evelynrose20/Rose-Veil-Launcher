const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../renderer'),'utf8').split('const $=')[0];
const ctx=vm.createContext({});vm.runInContext(source,ctx);
const input={state:{installed:'0.0.1',available:'0.0.1'},lastGameCheck:1};
test('completed game scan replaces stale checking message',()=>{assert.equal(ctx.gameStatus({...input,gameChecking:true}),'Checking game release…');assert.equal(ctx.gameStatus(input),'Ready to play');assert.equal(ctx.gameStatus({...input,state:{...input.state,available:'0.0.2'}}),'Game update available');assert.equal(ctx.gameStatus({...input,gameError:'Network error'}),'Network error')});
