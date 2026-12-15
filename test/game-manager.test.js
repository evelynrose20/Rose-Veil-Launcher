const test=require('node:test'),assert=require('node:assert/strict'),gm=require('../game-manager');test('reject unsafe paths',()=>{for(const p of ['../x','C:/x','a/../../x','CON','a\\b','a.',''])assert.equal(gm.validPath(p),false);assert.equal(gm.validPath('resources/app.asar'),true)});test('reject untrusted download URL',()=>{assert.throws(()=>gm.validate({schema:1,game:'dominion',version:'0.8.7',exe:'Game.exe',files:[{path:'Game.exe',size:1,sha256:'a'.repeat(64),url:'https://example.com/game'}]}))});
test('Electron game archive access uses original filesystem for promises and streams',()=>{
 const vm=require('node:vm'),native=require('node:fs'),source=native.readFileSync(require.resolve('../game-manager'),'utf8');
 const module={exports:{}};let original=0;
 vm.runInNewContext(source,{module,exports:module.exports,process:{versions:{electron:'39.0.0'}},require(id){if(id==='original-fs'){original++;return native}if(id==='node:fs'||id==='node:fs/promises')throw Error('Electron archive-aware fs must not be used');return require(id)}});
 assert.equal(original,1);assert.equal(typeof module.exports.install,'function');
});
