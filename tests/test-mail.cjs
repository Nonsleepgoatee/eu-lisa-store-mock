// node --test tests/test-mail.cjs — no network or environment credentials required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const code = ts.transpileModule(require('fs').readFileSync('src/lib/test-mail.ts','utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
test('test mail stays queued without a single test address, retries safely and only targets that inbox',async()=>{
  const env = { RESEND_API_KEY:'fake' };
  const requests=[], updates=[];
  const db = {
    from(){return this},select(){return this},is(){return this},order(){return this},eq(){return this},
    limit(){return this},overrideTypes(){return {data:[{event:'confirmed',order_code:'TEST',attempts:0,id:'one',order_contacts:{orders:{total_twd:260,shipping_twd:60,drops:{fulfillment_mode:'local'},order_items:[{quantity:2,unit_price_twd:100,products:{name:'<test>'}}]}}}]}},
    update(values){updates.push(values);return this}
  };
  const mod={};
  const mockFetch=async(url,options)=>{
    requests.push(options);
    return {ok:requests.length>1,status:429}
  };
  new Function('exports','require','process','fetch',code)(mod,()=>({createAdminClient:()=>db}),{env},mockFetch);
  await mod.flushTestMail();
  env.RESEND_TEST_TO='test@example.com,other@example.com';
  await mod.flushTestMail();
  assert.equal(requests.length,0);
  env.RESEND_TEST_TO='test@example.com';
  await mod.flushTestMail();
  await mod.flushTestMail();
  assert.equal(updates[0].last_error,'Resend HTTP 429');
  assert.ok(updates[1].accepted_at);
  assert.equal(requests[0].headers['Idempotency-Key'],requests[1].headers['Idempotency-Key']);
  const payload=JSON.parse(requests[1].body);
  assert.deepEqual(payload.to,['test@example.com']);
  assert.ok(payload.html.includes('&lt;test&gt;') && !payload.html.includes('歐洲採購'));
  for(const n of [200,60,260]) assert.ok(payload.html.includes('NT$ '+n));
  assert.match(payload.subject,/^\[TEST\].*已確認收款/);
});
