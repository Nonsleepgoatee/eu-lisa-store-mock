import fs from "node:fs";
const route=fs.readFileSync("src/app/api/stores/711/route.ts","utf8");
const cities=[...route.matchAll(/\["(\d\d)", "([^"]+)"\]/g)];
const rows=new Map();
async function get(fields){
  for(let i=0;i<3;i++){
    try{
      const r=await fetch("https://emap.pcsc.com.tw/EMapSDK.aspx",{method:"POST",headers:{Referer:"https://emap.pcsc.com.tw/"},body:new URLSearchParams({...fields,leftMenuChecked:""}),signal:AbortSignal.timeout(12000)});
      const xml=await r.text();
      if(r.ok && xml.includes("</iMapSDKOutput>"))return xml;
    }catch{}
    await new Promise(resolve=>setTimeout(resolve,1500*(i+1)));
  }
  throw Error(JSON.stringify(fields));
}
const tasks=[];
for(const [,cityid,city] of cities){
  const xml=await get({commandid:"GetTown",cityid});
  const towns=[...xml.matchAll(/<TownName>(.*?)<\/TownName>/g)];
  console.log(city,towns.length,towns[0]?.[1]);
  for(const [,town] of towns) tasks.push({city,town});
}
async function worker(){
  while(tasks.length){
    const place=tasks.shift();
    const xml=await get({commandid:"SearchStore",...place,roadname:"",ID:"",StoreName:"",SpecialStore_Kind:"",address:""});
    for(const [,block] of xml.matchAll(/<GeoPosition>(.*?)<\/GeoPosition>/gs)){
      const val=tag=>block.split("<"+tag+">")[1]?.split("<")[0].trim().replaceAll("&amp;","&");
      const id=val("POIID"),name=val("POIName"),address=val("Address");
      if(/^\d{6}$/.test(id)&&name&&address) rows.set(id,{id,name,address});
    }
    if(tasks.length%50===0)console.log(tasks.length,rows.size);
    await new Promise(resolve=>setTimeout(resolve,210));
  }
}
await Promise.all([worker(),worker(),worker()]);
console.log(rows.size);
if(rows.size<6000)throw Error("Incomplete directory");
fs.writeFileSync("src/lib/store-directory.json",JSON.stringify([...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)),null,1)+"\n");
