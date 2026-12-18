import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'

const {VM_TEST_ORIGIN:origin, VM_TEST_DB_PORT:port, VM_MYSQL:mysql}=process.env
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/)
assert.match(port,/^\d+$/)
const paths=new Set()
async function call(method,path,status,token,body){
 const headers={'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const res=await fetch(origin+'/api'+path,{method,headers,body:JSON.stringify(body)})
 const json=res.status===204?null:await res.json()
 assert.equal(res.status,status,method+' '+path+' expected '+status+' got '+res.status+' '+(json?.detail||''))
 if(status>=400)assert.equal(json.status,status)
 else paths.add(method+' '+path.split('?')[0].replace(/\/\d+(?=\/|$)/g,'/{id}'))
 return json
}
const get=(path,token)=>call('GET',path,200,token)
const password=randomBytes(20).toString('hex')
async function register(name){
 return (await call('POST','/auth/register',201,null,{fullName:name,email:name+'@example.test',password})).accessToken
}
const docs=await (await fetch(origin+'/v3/api-docs')).json()
assert.ok(docs.paths)
assert.equal((await fetch(origin+'/swagger-ui/index.html')).status,200)
for(const [host,status] of [['http://localhost:5173',200],['https://invalid.example',403]]){
 const res=await fetch(origin+'/api/cart',{method:'OPTIONS',headers:{Origin:host,'Access-Control-Request-Method':'PUT'}})
 assert.equal(res.status,status)
 const setupCheck=await fetch(origin+'/api/auth/admin-setup',{method:'OPTIONS',headers:{Origin:host,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-admin-setup'}})
 assert.equal(setupCheck.status,status)
 if(status===200)assert.match(setupCheck.headers.get('access-control-allow-headers'),/x-admin-setup/i)
}
await call('GET','/cart',401)
await call('POST','/auth/register',400,null,{})
const setup='/auth/admin-setup'
const owner={fullName:'Store Owner',email:'owner@example.test',password}
await call('POST',setup,403,null,owner)
const provision=()=>fetch(origin+'/api'+setup,{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Setup':process.env.VM_ADMIN_SETUP_KEY},body:JSON.stringify(owner)})
assert.deepEqual((await Promise.all([provision(),provision()])).map(r=>r.status).sort(),[201,409])
const ownerToken=(await call('POST','/auth/login',200,null,{email:owner.email,password})).accessToken
await get('/admin/dashboard',ownerToken)
await call('POST',setup,201,ownerToken,{...owner,email:'second-admin@example.test'})
const a=await register('alice'),b=await register('bob')
await call('POST',setup,403,b,{...owner,email:'unauthorized@example.test'})
await call('POST','/auth/login',401,null,{email:'alice@example.test',password:'wrong'})
await call('GET','/addresses',401,'bad.token')
await call('GET','/auth/me',401)
assert.equal((await get('/auth/me',a)).fullName,'alice')
assert.equal((await call('PUT','/auth/me',200,a,{fullName:'Alice User',phone:'9876543210'})).fullName,'Alice User')
assert.equal((await get('/auth/me',b)).fullName,'bob')
const cats=await get('/categories')
assert.equal(cats.length,12)
await get('/categories/'+cats[0].id)
const page=await get('/products?size=5&page=1&sort=price&inStock=true')
assert.equal(page.content.length,5)
assert.equal(page.totalElements,88)
const product=(await get('/products?q=VM-000')).content[0]
const id=product.id
assert.equal((await get('/products?q=straw&minPrice=120&maxPrice=120&categoryId='+product.categoryId)).totalElements,1)
assert.equal((await get('/products/'+id)).assets.length,1)
await call('GET','/products/999999',404)
await call('GET','/products?size=0',400)
await call('GET','/products?minPrice=2&maxPrice=1',400)
const aisles=await get('/store/aisles')
assert.equal(aisles.length,16)
const shelves=await get('/store/shelves?aisleId='+aisles[0].id)
assert.equal((await get('/store/positions?shelfId='+shelves[0].id)).length,6)
const inv='/inventory/'+id,adjust=inv+'/adjustments'
const original=(await get(inv)).stockQuantity
const adjustment={requestId:'testing-01',delta:1}
await call('POST',adjust,403,a,adjustment)
execFileSync(mysql,['--no-defaults','--protocol=tcp','-h127.0.0.1','-P'+port,'-uroot','--get-server-public-key','virtualmart_db','-e',
 "INSERT INTO user_roles(user_id,role_id) SELECT u.id,r.id FROM users u CROSS JOIN roles r WHERE u.email='alice@example.test' AND r.code='ADMIN'"])
const admin=(await call('POST','/auth/login',200,null,{email:'alice@example.test',password})).accessToken
assert.equal((await call('POST',adjust,200,admin,adjustment)).stockQuantity,original+1)
await call('POST',adjust,409,admin,adjustment)
await call('POST',adjust,409,admin,{requestId:'negative-01',delta:-999})
const address={label:'Home',recipient:'Test Shopper',phone:'9876543210',line1:'12 Test Road',city:'Pune',stateName:'Maharashtra',pinCode:'411001'}
const addr=async token=>(await call('POST','/addresses',201,token,address)).id
const first=await addr(a),second=await addr(b),url='/addresses/'+first
assert.equal((await get('/addresses',a)).length,1)
await get(url,a)
await call('GET',url,404,b)
await call('PUT',url,200,a,{...address,label:'Work'})
await call('DELETE',url,404,b)
const path='/cart/items/'+id
for(const quantity of [0,1.2,-1])await call('PUT',path,400,a,{quantity})
await call('PUT',path,409,a,{quantity:999})
const put=(who,quantity)=>call('PUT',path,200,who,{quantity})
const replacement={version:0,items:[{productId:id,quantity:1}]}
await call('PUT','/cart',400,a,{version:0,items:[...replacement.items,...replacement.items]})
await call('PUT','/cart',400,a,{version:0,items:[{productId:id,quantity:0}]})
const synced=await call('PUT','/cart',200,a,replacement)
assert.equal(synced.items.length,1)
await call('PUT','/cart',409,a,replacement)
await call('PUT','/cart',409,a,{...replacement,cartId:synced.id,version:synced.version,items:[{productId:id,quantity:1000}]})
assert.equal((await get('/cart',a)).version,synced.version)
await call('DELETE',path,204,a)
await put(a,2)
await call('DELETE','/cart',204,a)
assert.equal((await get('/cart',a)).items.length,0)
const empty=await get('/cart',a)
await call('POST','/orders',409,a,{addressId:first,cartId:empty.id||1,version:empty.version||0})
const cart=await put(a,2)
assert.equal(cart.totalAmount,280)
const checkout=(c,addressId)=>({addressId,cartId:c.id,version:c.version})
await call('POST','/orders',409,a,{...checkout(cart,first),version:0})
await call('POST','/orders',404,a,checkout(cart,second))
const demo={...checkout(cart,first),paymentMethod:'DEMO_ONLINE'}
await call('POST','/orders',409,a,{...demo,expectedTotal:1,demoOutcome:'APPROVE'})
await call('POST','/orders',402,a,{...demo,demoOutcome:'DECLINE'})
assert.equal((await get('/orders',a)).length,0)
assert.equal((await get('/cart',a)).totalAmount,280)
assert.equal((await get(inv)).stockQuantity,original+1)
const placed=await call('POST','/orders',201,a,checkout(cart,first))
assert.equal(placed.order.totalAmount,280)
assert.equal(placed.receipt.method,'COD')
await call('POST','/orders',409,a,checkout(cart,first))
assert.equal((await get(inv)).stockQuantity,original-1)
const order='/orders/'+placed.order.id
assert.equal((await get('/orders',a)).length,1)
await get(order,a)
await call('GET',order,404,b)
await call('POST',order+'/cancel',200,a)
await call('POST',order+'/cancel',409,a)
assert.equal((await get(inv)).stockQuantity,original+1)
const trial=await call('POST','/orders',201,a,{...checkout(await put(a,1),first),paymentMethod:'DEMO_ONLINE',demoOutcome:'APPROVE'})
assert.equal(trial.receipt.paymentStatus,'DEMO_APPROVED')
await call('PUT','/admin/orders/'+trial.order.id+'/status',204,admin,{status:'CANCELLED'})
assert.equal((await get('/orders/'+trial.order.id,a)).receipt.paymentStatus,'VOID')
const ca=await put(a,1),cb=await put(b,1)
await call('POST',adjust,200,admin,{requestId:'last-unit',delta:-original})
const buy=(who,data)=>fetch(origin+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+who},body:JSON.stringify(data)})
const attempts=await Promise.all([buy(a,checkout(ca,first)),buy(b,checkout(cb,second))])
assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409])
assert.equal((await get(inv)).stockQuantity,0)
assert.equal((await get('/cart',attempts[0].status===409?a:b)).items.length,1)
const winner=attempts.findIndex(r=>r.status===201)
const delivered=(await attempts[winner].json()).order
const track='/admin/orders/'+delivered.id+'/status'
await call('PUT',track,403,b,{status:'PACKED'})
await call('PUT',track,409,admin,{status:'DELIVERED'})
await call('PUT','/admin/orders/'+trial.order.id+'/status',409,admin,{status:'PACKED'})
const buyer=[a,b][winner],other=[b,a][winner]
const job='/driver/jobs/'+delivered.id
const customerPath='/orders/'+delivered.id
const assign='/admin/orders/'+delivered.id+'/driver'
const partner={fullName:'Delivery Test',email:'rider@example.test',password}
await call('POST','/admin/drivers',403,b,partner)
const driver=await call('POST','/admin/drivers',201,admin,partner)
const rider=(await call('POST','/auth/login',200,null,{email:partner.email,password})).accessToken
await call('GET','/admin/dashboard',403,rider)
await call('GET','/driver/jobs',403,b)
await call('PUT',assign,409,admin,{driverId:driver.id})
for(const status of ['CONFIRMED','PACKED','SHIPPED']){

 await call('PUT',track,204,admin,{status})
 if(status==='CONFIRMED')await call('PUT',assign,204,admin,{driverId:driver.id})
 assert.equal((await get('/driver/jobs',rider))[0].status,status)
 assert.equal((await get('/orders/'+delivered.id,[a,b][winner])).order.status,status)
}
assert.equal((await get('/driver/jobs',rider))[0].id,delivered.id)
await call('PUT',track,409,admin,{status:'DELIVERED'})
await call('GET',customerPath+'/delivery',404,other)
await call('POST',customerPath+'/code',404,other)
await call('PUT',job+'/location',400,rider,{latitude:98,longitude:1})
const point={latitude:12.99,longitude:77.55}
await call('PUT',job+'/location',204,rider,point)
assert.equal((await get(customerPath+'/delivery',buyer)).latitude,point.latitude)
await call('DELETE',job+'/location',204,rider)
assert.equal((await get(customerPath+'/delivery',buyer)).latitude,null)
const {code}=await call('POST',customerPath+'/code',200,buyer)
const wrong=code==='123456'?'654321':'123456'
await call('POST',job+'/complete',409,rider,{code:wrong})
await call('POST',job+'/complete',204,rider,{code})
await call('POST',job+'/complete',409,rider,{code})
assert.equal((await get('/driver/jobs',rider)).length,0)
const events=await get('/notifications',buyer)
assert.equal(events[0].kind,'DELIVERED')
for(let i=0;i<15;i++){
 if((await get('/notifications',buyer)).some(e=>e.orderId===delivered.id&&e.mailState==='LOCAL'&&e.body.includes(delivered.orderNumber)))break
 if(i===14)throw Error('Confirmation missing')
 await new Promise(r=>setTimeout(r,1000))
}
console.log('PASS assignment, GPS, ownership, code, replay, notification and local confirmation')
await call('POST','/orders/'+delivered.id+'/cancel',409,[a,b][winner])
await call('DELETE',url,204,a)
const dashboard=()=>get('/admin/dashboard',admin)
await call('GET','/admin/dashboard',401)
await call('GET','/admin/dashboard',403,b)
for(const route of ['categories','products','customers','positions','orders/1/collect'])
 await call('POST','/admin/'+route,403,b,{})
await call('DELETE','/admin/positions/1',403,b)
const post=(route,data,status=204)=>call('POST','/admin/'+route,status,admin,data)
const start=await dashboard()
const bob=start.customers.find(c=>c.email==='bob@example.test')
assert.ok(bob)
await post('customers',{id:bob.id,enabled:false})
await call('GET','/auth/me',401,b)
await post('customers',{id:bob.id,enabled:true})
await get('/auth/me',b)
await post('customers',{id:(await get('/auth/me',admin)).id,enabled:false},404)
await post('categories',{name:'QA Bakery',slug:'qa-bakery'})
const cat=(await dashboard()).categories.find(c=>c.slug==='qa-bakery')
await post('categories',{...cat,name:'Baked goods'})
assert.ok((await get('/categories')).some(c=>c.name==='Baked goods'))
const loaf={categoryId:cat.id,name:'Loaf',sku:'BAKE-1',packSize:'1',description:'Baked today',mrp:80,price:70,active:true,imageUri:'/store.png'}
await post('products',{...loaf,price:-1},400)
await post('products',loaf)
loaf.id=(await dashboard()).products.find(p=>p.sku===loaf.sku).id
await post('products',{...loaf,price:64,imageUri:'/new.png'})
const edited=await get('/products/'+loaf.id)
assert.equal(edited.product.price,64)
assert.equal(edited.product.imageUri,'/new.png')
const placement={productId:loaf.id,shelfId:shelves[0].id,slotNumber:7,localX:0,localY:1,localZ:0,facings:1,yawDegrees:0}
await post('positions',{...placement,localX:55},409)
await post('positions',placement)
const slot=(await dashboard()).positions.find(p=>p.productId===loaf.id)
await post('positions',{...slot,localY:1.2})
assert.equal((await get('/store/positions')).find(p=>p.id===slot.id).localY,1.2)
await call('DELETE','/admin/positions/'+slot.id,204,admin)
await post('products',{...loaf,active:false})
await call('GET','/products/'+loaf.id,404)
const collect='orders/'+delivered.id+'/collect'
await post(collect,{})
await post(collect,{},409)
const end=await dashboard()
assert.equal(end.revenue,start.revenue+delivered.totalAmount)
assert.equal(end.payments.find(p=>p.orderId===delivered.id).status,'SUCCESS')
console.log('PASS admin permissions, customer suspension, catalog, positions, COD revenue')
for(const [path,methods] of Object.entries(docs.paths))for(const method of Object.keys(methods)){
 const signature=method.toUpperCase()+' '+path.slice(4)
 assert.ok(paths.has(signature),'Untested '+signature)
}
console.log('PASS: '+paths.size+' operations, authorization, validation, CORS, Swagger, checkout race and cancellation')
