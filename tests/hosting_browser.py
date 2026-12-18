"""Uses a disposable pre-built Hostinger archive and local Node 24. No remote account."""
import os,sys,subprocess,tempfile,shutil,secrets,base64,time,urllib.request,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(sys.argv[1]).resolve()
assert json.loads((root/'buildai.config.json').read_text())['hostinger'] is True
assert not (root/'.env.local').exists()
port=os.environ.get('QA_PORT','3136')
backend='http://127.0.0.1:'+port
# Local HTTPS is required for secure cookies in Playwright's request client.
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.client import HTTPConnection
import ssl, threading
class Proxy(BaseHTTPRequestHandler):
 def do_GET(self):
  conn=HTTPConnection('127.0.0.1',int(port),timeout=60)
  try:
   n=int(self.headers.get("content-length",0))
   headers={k:v for k,v in self.headers.items() if k.lower() not in ("connection","accept-encoding")}
   headers["X-Forwarded-Proto"]="https"
   conn.request(self.command,self.path,self.rfile.read(n) if n else None,headers=headers)
   r=conn.getresponse()
   content=r.read()
   self.send_response(r.status)
   for k,v in r.getheaders():
    if k.lower() not in ("content-length","connection","transfer-encoding","keep-alive"):self.send_header(k,v)
   self.send_header("content-length",str(len(content)))
   self.end_headers()
   self.wfile.write(content)
  finally:conn.close()
 do_POST=do_GET
 def log_message(self,*args): pass
code=secrets.token_urlsafe(32)
password=secrets.token_urlsafe(20)
headers={'x-buildai':'1','Content-Type':'application/json'}
def start(folder,config):
 server=subprocess.Popen(['node_modules/.bin/next','start','-H','127.0.0.1'],cwd=folder,env={**os.environ,'PORT':port,'BUILDAI_DEMO':'1','BUILDAI_SOURCE':'1',**config})
 for _ in range(90):
  try:
   urllib.request.urlopen(backend+'/').close()
   return server
  except OSError:time.sleep(.3)
 server.terminate()
 raise RuntimeError('No server')
def stop(s):
 s.terminate();s.wait(timeout=20)
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
 private=Path(d)/'private'
 private.mkdir(mode=0o700)
 key,cert=Path(d)/"key.pem",Path(d)/"cert.pem"
 subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-keyout",key,"-out",cert],check=True,stderr=subprocess.DEVNULL)
 proxy=ThreadingHTTPServer(("127.0.0.1",0),Proxy)
 context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
 context.load_cert_chain(cert,key)
 proxy.socket=context.wrap_socket(proxy.socket,server_side=True)
 threading.Thread(target=proxy.serve_forever,daemon=True).start()
 url="https://127.0.0.1:"+str(proxy.server_port)
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page(ignore_https_errors=True,viewport={'width':375,'height':825})
 page.set_default_timeout(30000)
 def post(path,data):return page.request.post(url+'/api/'+path,headers=headers,data=data)
 def state():return page.request.get(url+'/api/state').json()
 s=start(root,{'BUILDAI_DATA':str(root/'public'),'BUILDAI_SETUP_CODE':code})
 try:assert state()=={'error':'HOST_SETUP'}
 finally:stop(s)
 s=start(root,{'BUILDAI_DATA':str(private),'BUILDAI_SETUP_CODE':code})
 try:
  assert state()=={'registration':True,'demo':False,'setup':True}
  assert post('demo',{}).status==401
  page.goto(url)
  page.get_by_role('button',name='खाता बनाएँ',exact=True).click()
  dialog=page.locator('form.login')
  owner={'email':'owner@example.test','password':password,'name':'Owner','org':'Business','setup':code}
  assert post('register',{**owner,'setup':'incorrect'}).json()['error']=='SETUP_CODE'
  for k,v in owner.items():dialog.locator('input[name='+k+']').fill(v)
  dialog.locator('button.primary').click()
  for _ in range(45):
   st=state()
   if 'state' in st:break
   time.sleep(.2)
  assert 'state' in st and not st['registration'] and not st['state']['source'],list(st)
  assert page.request.get(url+'/api/source?hostinger=1').status==404
  assert post('register',owner).json()['error']=='CLOSED'
  response=post('change',{'version':st['state']['version'],'action':'project','client':{'name':'Customer'},'data':{'name':'First site','width':30,'length':50}})
  created=response.json()
  pid=created['id']
  sample=page.evaluate("""()=>{const c=document.createElement('canvas');c.width=800;c.height=340;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,800,340);ctx.fillStyle='black';ctx.font='42px Arial';['Invoice No: 4523','Date: 02/08/2025','Grand Total: 1250.50'].forEach((s,i)=>ctx.fillText(s,50,80+i*84));return c.toDataURL().split(',')[1]}""")
  scan=post('scan',{'data':sample}).json()
  assert scan.get('amount')==1250.5 and scan.get('reference')=='4523' and scan.get('date')=='2025-08-02',scan
  png=page.evaluate("""async font=>{
 const family=await new FontFace('BillHindi','url(data:font/ttf;base64,'+font+')').load();document.fonts.add(family);
 const c=document.createElement('canvas');c.width=1050;c.height=420;
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='52px BillHindi,Arial';
 ['बिल संख्या : 4523','दिनांक : 02/08/2025','कुल राशि : 8650.50'].forEach((t,i)=>g.fillText(t,60,108+120*i));
 return c.toDataURL().split(',')[1]}""",base64.b64encode((Path(__file__).resolve().parents[1]/'fonts/NotoSansDevanagari-Regular.ttf').read_bytes()).decode())
  mixed=post('scan',{'data':png,'hindi':True}).json()
  print("Printed Hindi sample",mixed)
  assert mixed.get("amount") in (None,8650.5) and (mixed.get("amount") or mixed.get("reviewAmount")),mixed
  tx=post('change',{'version':created['state']['version'],'projectId':pid,'action':'save','kind':'expense','data':{'amount':1250.50,'category':'Other','date':'2025-08-02'},'upload':{'name':'sample.png','data':sample}}).json()
  fid=tx['state']['projects'][0]['rows'][0]['file']['id']
  assert page.request.get(url+'/api/render').json()=={'enabled':False}
  assert not (root/'data').exists()
  print('PASS managed setup, one owner, private storage, portable OCR, demo and source disabled')
 finally:stop(s)
 moved=Path(d)/'new-release';moved.mkdir()
 for name in ['.next','public','package.json','next.config.mjs','fonts','buildai.config.json']:
  item=root/name
  if item.is_dir():shutil.copytree(item,moved/name,ignore=shutil.ignore_patterns('cache'))
  else:shutil.copy2(item,moved/name)
 (moved/'node_modules').symlink_to((root/'node_modules').resolve(),target_is_directory=True)
 s=start(moved,{'BUILDAI_DATA':str(private),'BUILDAI_SETUP_CODE':''})
 try:
  page.context.clear_cookies()
  assert not state()['registration']
  saved=post('login',{'email':owner['email'],'password':password}).json()['state']
  assert saved['projects'][0]['totals']['spent']==1250.5
  assert page.request.get(url+'/api/file/'+fid).body()==base64.b64decode(sample)
  assert page.request.get(url+'/api/report/'+pid+'?full=1').body().startswith(b'%PDF')
  print('PASS clean release directory and restart with setup code removed, login, balance, receipt, PDF')
 finally:stop(s);browser.close();proxy.shutdown();proxy.server_close()
