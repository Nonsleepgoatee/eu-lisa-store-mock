const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const lib={};
new Function("exports",ts.transpileModule(fs.readFileSync("src/lib/supplier.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(lib);
const supplier="https://www.scandinavia-design.fr";
const path="/shop/en/lamps-hoptimist/98264-hoptimist-lamp-2-w-l-led-table-lamp-oak-5722000275749.html";
test("supplier page selection only",()=>{
  assert.equal(lib.supplierId(supplier+path+"?test=1"),"98264");
  for(const url of [supplier+"/shop/en/6177-lamps-hoptimist","https://example.org"+path,supplier+".example.com"+path])assert.throws(()=>lib.parseCart(url));
});
test("picker extracts a single page and cleans duplicate tags",()=>{
  const script=fs.readFileSync("picker/cart.js","utf8").split("const $=")[0];
  const doc={querySelector:q=>q==="h1"?{innerText:"Hoptimist – Lamp"}:null,querySelectorAll:q=>q.includes("ld+json")?[{textContent:JSON.stringify({"@type":"Product",category:"Lamps",brand:{name:"Hoptimist"},image:["/shop/311324-large_default/hoptimist-lamp-2-w-l-led-table-lamp-oak.jpg","https://example.org/a.jpg"]})}]:[]};
  const item=new Function("document","location",script+";return capture()")(doc,new URL(supplier+path));
  const [pick]=lib.parseCart(JSON.stringify([item]));
  assert.equal(pick.images.length,1);assert.deepEqual(pick.tags,["Hoptimist","Lamps","lamps hoptimist"]);
  assert.equal(pick.price,"");
});
