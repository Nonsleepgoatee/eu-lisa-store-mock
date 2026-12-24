// Runs only after the shopper clicks Add on an individual supplier product.
function capture(){
  if(!/^https:\/\/(www\.)?scandinavia-design\.fr$/.test(location.origin) ||
     !/^\/shop\/(?:[a-z]{2}\/)?[^/]+\/\d+-[^/]+\.html$/i.test(location.pathname)) return null;
  const meta=k=>document.querySelector('meta[property="'+k+'"]')?.content;
  let product={};
  for(const script of document.querySelectorAll('script[type="application/ld+json"]')){
    try{
      const data=JSON.parse(script.textContent);
      const item=[].concat(data['@graph']||data).find(x=>[].concat(x?.['@type']).includes('Product'));
      if(item){product=item;break}
    }catch{}
  }
  const images=new Set();
  function add(src){
    if(!src)return;
    try{
      const u=new URL(src.url||src,location.href);
      if(/^https:\/\/(www\.)?scandinavia-design\.fr$/.test(u.origin)) images.add(u.href);
    }catch{}
  }
  add(meta('og:image'));
  [].concat(product.image||[]).forEach(add);
  document.querySelectorAll('.product-cover img,.product-images img,.product-gallery img,[itemprop="image"] img,main img[data-image-large-src], #product img[src*="-large_default/"]').forEach(el=>add(el.dataset.imageLargeSrc||el.dataset.fullSizeImageUrl||el.currentSrc||el.src));
  const crumb=[...document.querySelectorAll('.breadcrumb a,[aria-label="breadcrumb" i] a')].map(a=>a.innerText.trim()).filter(x=>x && !/^(home|accueil|scandinavia design)$/i.test(x));
  const flags=[...document.querySelectorAll('.product-flags li')].map(el=>el.innerText.trim());
  const tags=[...flags,document.querySelector('h1')?.innerText.split(' – ')[0],product.brand?.name||product.brand,product.category,...crumb,decodeURIComponent(location.pathname.split('/').at(-2)).replaceAll('-',' ')];
  return {url:location.origin+location.pathname,name:document.querySelector('h1')?.innerText?.trim()||product.name||meta('og:title')||document.title,
    tags:[...new Set(tags.filter(t=>typeof t==='string' && t.length<=70))].slice(0,10),images:[...images].slice(0,16)};
}
const $=id=>document.getElementById(id), say=s=>document.querySelector('p').textContent=s;
let picks=[];
async function render(){
  await chrome.storage.local.set({picks});
  const main=document.querySelector('main');
  main.replaceChildren();
  for(const item of picks){
    const row=document.createElement('div'),text=document.createElement('span'),remove=document.createElement('button');
    if(item.images[0]){const img=new Image(44,52);img.referrerPolicy='no-referrer';img.src=item.images[0];row.append(img)}
    text.textContent=item.name;
    remove.textContent='移除';remove.onclick=()=>{picks=picks.filter(x=>x!==item);render()};
    row.append(text,remove);main.append(row);
  }
  $('copy').disabled=$('clear').disabled=!picks.length;
  $('copy').textContent='複製選品車 ('+picks.length+')';
}
chrome.storage.local.get({picks:[]}).then(data=>{picks=data.picks;render()});
$('add').onclick=async()=>{
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!/^https:\/\/(www\.)?scandinavia-design\.fr\//.test(tab.url))throw Error();
    const [{result:item}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:capture});
    if(!item)throw Error();
    if(picks.some(x=>x.url===item.url))return say('此商品已在選品車。');
    picks.push(item);await render();say('已加入 · '+item.images.length+' 張候選圖片');
  }catch{say('請開啟 Scandinavia Design 的單一商品頁後再加入。')}
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(JSON.stringify(picks));say('已複製，請貼至 Hygge 後台。')}
  catch{const area=document.createElement('textarea');area.value=JSON.stringify(picks);document.body.append(area);area.select();say('請按 Ctrl+C 複製。')}
};
$('clear').onclick=()=>{if(confirm('清空此瀏覽器的選品車？不影響商品庫。')){picks=[];render()}};

