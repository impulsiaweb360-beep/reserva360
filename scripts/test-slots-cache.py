import os, time, json, datetime, requests

def env(k):
    for l in open('/app/.env'):
        if l.startswith(k + '='):
            return l.strip().split('=', 1)[1]
BASE = env('NEXT_PUBLIC_BASE_URL') + '/api'
SB = env('NEXT_PUBLIC_SUPABASE_URL') + '/rest/v1'
KEY = env('SUPABASE_SERVICE_ROLE_KEY')
H = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
CRON = env('CRON_SECRET')
res = []
def check(name, ok, info=''):
    res.append(ok); print(('PASS' if ok else 'FAIL'), name, info)

def rest(method, path, body=None):
    r = requests.request(method, f'{SB}/{path}', headers=H, data=json.dumps(body) if body is not None else None, timeout=30)
    if not r.ok: raise Exception(f'{method} {path} {r.status_code} {r.text}')
    return r.json() if r.text else None

ts = int(time.time())
slug = f'zz-regresion-{ts}'
tid = eid = sid = None
appt_ids = []
try:
    hours = {str(d): {'enabled': True, 'from': '09:00', 'to': '18:00'} for d in range(1, 6)}
    hours['6'] = {'enabled': False}; hours['0'] = {'enabled': False}
    t = rest('POST', 'tenants', {'slug': slug, 'name': f'ZZ Regresion {ts}', 'industry': 'Test', 'email': f'zz{ts}@example.com',
             'plan_id': 'plan_free', 'status': 'active', 'business_hours': hours, 'vacations': []})[0]
    tid = t['id']
    eid = rest('POST', 'employees', {'tenant_id': tid, 'first_name': 'ZZ', 'last_name': 'Emp', 'schedule': {}})[0]['id']
    sid = rest('POST', 'services', {'tenant_id': tid, 'name': 'ZZ Servicio', 'duration_minutes': 60, 'price': 10})[0]['id']

    d = datetime.date.today() + datetime.timedelta(days=5)
    while d.weekday() > 4: d += datetime.timedelta(days=1)
    date = d.isoformat()
    urls = {
        'any': f'{BASE}/public/{slug}/slots?date={date}&service_id={sid}',
        'emp': f'{BASE}/public/{slug}/slots?date={date}&service_id={sid}&employee_id={eid}',
    }
    def get(u):
        r = requests.get(u, timeout=30); return r, r.json() if r.status_code == 200 else {}
    r1, j1 = get(urls['any']); r2, j2 = get(urls['emp'])
    check('1 slots any 200', r1.status_code == 200, len(j1.get('slots', [])))
    check('1 slots emp 200', r2.status_code == 200, len(j2.get('slots', [])))
    slots = j1['slots']
    H_slot = next(s for s in slots if s['label'] == '10:00')
    start = H_slot['start']
    check('6 Cache-Control no-store', 'no-store' in (r1.headers.get('Cache-Control', '')), r1.headers.get('Cache-Control'))
    check('H present before (any/emp)', any(s['start'] == start for s in j1['slots']) and any(s['start'] == start for s in j2['slots']))
    # warm again to ensure cache
    get(urls['any']); get(urls['emp'])

    body = {'slug': slug, 'service_id': sid, 'employee_id': eid, 'start_at': start,
            'client': {'firstName': 'ZZRegresion', 'lastName': 'Cliente', 'email': f'zzcli{ts}@example.com', 'phone': '600123456'}}
    rb = requests.post(f'{BASE}/public/book', json=body, timeout=60)
    check('2 book 200/201', rb.status_code in (200, 201), rb.text[:200])
    if rb.ok: appt_ids.append(rb.json().get('id'))

    r1, j1 = get(urls['any']); r2, j2 = get(urls['emp'])
    check('3 H gone (any)', not any(s['start'] == start for s in j1.get('slots', [])))
    check('3 H gone (emp)', not any(s['start'] == start for s in j2.get('slots', [])))

    rb2 = requests.post(f'{BASE}/public/book', json=body, timeout=60)
    check('4 rebook 409', rb2.status_code == 409, f'{rb2.status_code} {rb2.text[:150]}')
    if rb2.status_code in (200, 201): appt_ids.append(rb2.json().get('id'))

    rest('DELETE', f'appointments?tenant_id=eq.{tid}')
    r1, j1 = get(urls['any']); r2, j2 = get(urls['emp'])
    check('5 H back (any)', any(s['start'] == start for s in j1.get('slots', [])))
    check('5 H back (emp)', any(s['start'] == start for s in j2.get('slots', [])))

    r = requests.get(f'{BASE}/public/x/slots', timeout=30); check('reg slots no service_id 400', r.status_code == 400, r.status_code)
    r = requests.get(f'{BASE}/public/zz-no-existe-{ts}/slots?date={date}&service_id={sid}', timeout=30); check('reg unknown slug 404', r.status_code == 404, r.status_code)
    r = requests.get(f'{BASE}/cron/reminders-24h', timeout=30); check('reg cron no auth 401', r.status_code == 401, r.status_code)
    r = requests.get(f'{BASE}/cron/reminders-24h?secret=valor_incorrecto', timeout=30); check('reg cron bad secret 401', r.status_code == 401, r.status_code)
except Exception as e:
    check('EXCEPTION', False, repr(e))
finally:
    try:
        if tid:
            for tbl in ['appointments', 'clients', 'services', 'employees']:
                rest('DELETE', f'{tbl}?tenant_id=eq.{tid}')
            rest('DELETE', f'tenants?id=eq.{tid}')
            left = rest('GET', f'tenants?slug=eq.{slug}&select=id')
            print('cleanup tenant left:', left)
    except Exception as e:
        print('CLEANUP ERROR', e)
print(f'{sum(res)}/{len(res)} passed')
