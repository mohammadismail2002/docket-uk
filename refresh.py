import json,re,html,datetime as dt,concurrent.futures as cf,urllib.request as http
from pathlib import Path
now=dt.datetime.now(dt.timezone.utc)
file=Path('web/data.json')
old=json.loads(file.read_text()) if file.exists() else dict(jobs=[],ok={})
seen={j['url']:j['seen'] for j in old['jobs']}
groups=[r'paralegal|legal (?:assistant|secretary|administrator|pa)\b',r'case ?work|case officer|court (?:officer|clerk|usher)|civil service|council officer|regulatory officer|tribunal officer',r'compliance|\bkyc\b|\baml\b|financial crime|fincrime|complaint|legal (?:ops|operations)|due diligence',r'legal (?:tech|engineer|systems)|service desk|it support|help ?desk|desktop support',r'training contract|trainee solicitor|solicitor apprentice']
skills={'Case management':'case ?work|case management|managing cases','Drafting':'draft|court order','Research':'research|analysis|analytical','Customer service':'customer|client service|customer care','Communication':'communicat|written|verbal|telephone','Administration':'administra|record|organisational','Data':'data|accuracy|attention to detail','Office':'microsoft|excel\\b|outlook|ms office','Technical support':'zendesk|shopify|troubleshoot|technical support','Law':'law degree|llb|legal research|degree in law'}
def get(url):
 with http.urlopen(http.Request(url,headers={'User-Agent':'UKJobsBoard/1.0'}),timeout=18) as response:return json.load(response)
def match(t,l):
 if re.search(r'London,? (Ontario|ON\b|Canada)|\b(senior|sr|manager|director|lead|principal|head|vp|counsel|chief|staff|architect|software engineer)\b',t,re.I) or re.search('London,? (Ontario|ON\\b|Canada)',l,re.I):return
 if not (re.search(r'\blondon\b',l,re.I) or (re.search(r'\b(uk|united kingdom|great britain|england)\b',l,re.I) and 'remote' in l.lower())):return
 return next((i for i in [4,0,1,2,3] if re.search(groups[i],t,re.I)),None)
def parse(b,j):
 t=j.get('title',j.get('name',j.get('text',''))).strip()
 if 'shortcode' in j:
  if j.get('country')!='United Kingdom':return
  l=j.get('city') or ''
  if j.get('telecommuting'):l+=' Remote UK'
  url=j['url'];end=None;d=j.get('description','')
 elif 'hostedUrl' in j:
  l=j['categories'].get('location','');url=j['hostedUrl'];end=None
  d=j.get('descriptionPlain','')+' '+' '.join(i['content'] for i in j.get('lists',[]))
 elif 'absolute_url' in j:
  l=j['location']['name']; url=j['absolute_url']; d=j['content']; end=j.get('application_deadline')
 elif 'jobUrl' in j:
  if not j['isListed']:return
  l=j['location']+(' · Remote' if j['isRemote'] else '');url=j['jobUrl'];d=j['descriptionPlain'];end=None
 else:
  l=j['location']['city']
  if match(t,l)==None or j['location']['country']!='gb':return
  info=get(j['ref']);url=info['postingUrl'];d=' '.join(s.get('text','') for s in info['jobAd']['sections'].values());end=None
 g=match(t,l)
 if g==None or not url.startswith('https://'):return
 d=' '.join(re.sub('<[^>]+>',' ',html.unescape(html.unescape(d or ''))).lower().split())
 if not end:
  m=re.search(r'(?:closing date|application deadline|applications close)[^0-9]{0,35}(\d{1,2})(?:st|nd|rd|th)? (\w+) (20\d\d)',d)
  if m:
   try:end=dt.datetime.strptime(' '.join(m.groups()),'%d %B %Y').date().isoformat()
   except ValueError:pass
 if end and (end[:10]<now.date().isoformat() or (len(end)>10 and dt.datetime.fromisoformat(end.replace('Z','+00:00')).timestamp()<=now.timestamp())):return
 flags=[]
 if re.search(r'\b0\s*[-–]\s*1 year|up to (?:one|1) year',d):flags.append('Check maximum experience')
 d=re.sub(r'\b(?:0|1|zero|one)\s*(?:-|–|to)\s*(?:\d|two|three)\s*years?', 'entry level',d)
 if re.search(r'\b(?:[2-9]|1\d|two|three|four|five|six|seven|eight|ten)(?:\+| plus| to \d|[-–]\d)? years?\b',d):
  flags.append('Check 2+ years’ '+('legal ' if g in [0,4] or re.search('law firm|paralegal|legal experience|pqe',d) else '')+'experience')
 for pattern,label in [(r'legal qualification|qualified (?:lawyer|solicitor|attorney)|bar admission|\bpqe\b|practising certificate','professional qualification'),(r'\b(lpc|sqe[12]?|cilex|cams|acams|itil|ica diploma|comptia|postgraduate|masters degree)\b','certification or further study'),('fluent in|bilingual','language requirement')]:
  if re.search(pattern,d):flags.append('Check '+label)
 hits=[k for k,v in skills.items() if re.search(v,d)]
 level=6 if flags else 20 if re.search('junior|entry.level|graduate|assistant|trainee|apprentice|no experience',t.lower()+' '+d) else 13
 return dict(title=t,company=b,location=l,url=url,group=g,hits=hits,flags=flags,level=level,end=end or '',seen=seen.get(url,now.isoformat()))
sources={**{b:'https://apply.workable.com/api/v1/widget/accounts/'+b+'?details=true' for b in ['legalvision','starling-bank','kody']},'zopa':'https://api.lever.co/v0/postings/zopa?mode=json',**{b:'https://boards-api.greenhouse.io/v1/boards/'+b+'/jobs?content=true' for b in 'alphasights coinbase ripple monzo capitalontap adyen deliveroo gocardless stripe blockchain tide rocketlawyer transfergo'.split()},**{b:'https://api.ashbyhq.com/posting-api/job-board/'+b for b in 'harvey legora lawhive moneybox checkout.com juro wordsmith oaknorth marshmallow 9fin clearbank truelayer griffin'.split()},**{b:'https://api.smartrecruiters.com/v1/companies/'+b+'/postings?limit=100&city=London' for b in ['CliffordChance','Wise','LegalAndGeneral']}}
def fetch(b):
 try:
  data=get(sources[b]);rows=data if isinstance(data,list) else data['jobs'] if 'jobs' in data else data['content']
  result=[v for j in rows if (v:=parse(b,j))]
  old['ok'][b]=now.isoformat()
  return result
 except Exception as e:
  print(b,str(e));failed.append(b)
  return [j for j in old['jobs'] if j['company']==b and old['ok'].get(b,'')>(now-dt.timedelta(hours=24)).isoformat() and (not j['end'] or j['end'][:10]>=str(now.date()))]
failed=[];jobs={};urls=set()
with cf.ThreadPoolExecutor(5) as pool:
 for batch in pool.map(fetch,sources):
  for j in batch:
   key=(j['company'],re.sub(r'\W','',j['title'].lower()),j['location'].lower())
   if j['url'] not in urls:jobs.setdefault(key,j)
   urls.add(j['url'])
file.write_text(json.dumps(dict(time=now.isoformat(),failed=failed,total=len(sources),ok=old['ok'],jobs=list(jobs.values())),indent=1))
print(len(jobs),'jobs')
