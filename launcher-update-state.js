// Use the updater's documented events rather than a version-dependent return field.
async function checkUpdate(updater,current){
 let available=null,version=null;
 const yes=info=>{available=true;version=info?.version};
 const no=info=>{available=false;version=info?.version};
 updater.on('update-available',yes);updater.on('update-not-available',no);
 try{
  const result=await updater.checkForUpdates();
  if(!result||available===null)throw Error('Updater did not report an update decision');
  version=version||result.updateInfo?.version;
  if(!version)throw Error('Updater did not report a release version');
  return {available,version,current};
 }finally{updater.removeListener('update-available',yes);updater.removeListener('update-not-available',no)}
}
module.exports={checkUpdate};
