"""Public-repository audit; never reads or needs private data."""
from pathlib import Path
import json
from urllib.parse import urlsplit, parse_qsl
import re
root=Path('.')
for name in ('data','collector','migration-source.json','.env','.env.local'):
    if (root/name).exists(): raise SystemExit('Forbidden private/source path found')
if not (root/'out/index.html').is_file(): raise SystemExit('Static export missing')
secret=re.compile(r'(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-proj-[A-Za-z0-9_-]{20,})')
for path in (root/'out').rglob('*'):
    if not path.is_file(): continue
    if path.suffix=='.map' or any(part in ('private','catalog','inbox') for part in path.parts): raise SystemExit('Forbidden export path')
    if secret.search(path.read_text(errors='ignore')): raise SystemExit('Credential pattern in export')

source_feed = root / 'public/feeds/workspace.json'
export_feed = root / 'out/feeds/workspace.json'
if source_feed.read_bytes() != export_feed.read_bytes():
    raise SystemExit('Public workspace feed differs from source')
rules = json.loads((root / 'scripts/public-workspace-fields.json').read_text())
feed = json.loads(export_feed.read_text(encoding='utf-8'))

def exact(value, keys):
    if not isinstance(value, dict) or set(value) != set(keys):
        raise SystemExit('Unexpected public workspace schema')

def scalar(value):
    return value is None or isinstance(value, (str, int, float, bool))

def safe_url(value):
    if value is None:
        return
    url = urlsplit(value)
    if url.scheme != 'https' or not url.hostname or url.username or url.password or url.fragment:
        raise SystemExit('Invalid public posting URL')
    params = (
        {'rec_idx'} if url.hostname.endswith('.saramin.co.kr') else
        {'infoTypeCd', 'infoTypeGroup', 'wantedAuthNo'} if url.hostname.endswith('.work24.go.kr') else
        set()
    )
    if any(key not in params or not re.fullmatch(r'[A-Za-z0-9_]+', val)
           for key, val in parse_qsl(url.query, keep_blank_values=True)):
        raise SystemExit('Unexpected public URL query')

def row(value, group):
    if not isinstance(value, dict) or not set(value) <= set(rules[group]):
        raise SystemExit('Unapproved field in public workspace')
    for key, item in value.items():
        if key in {'sources', 'applicationHistory'}:
            nested = 'sources' if key == 'sources' else 'history'
            if not isinstance(item, list):
                raise SystemExit('Invalid public record list')
            for entry in item:
                row(entry, nested)
        elif key == 'url':
            safe_url(item)
        elif isinstance(item, list):
            if not all(scalar(x) for x in item):
                raise SystemExit('Unexpected nested public field')
        elif not scalar(item):
            raise SystemExit('Unexpected nested public field')

exact(feed, {'schemaVersion', 'workspace'})
if feed['schemaVersion'] != 1:
    raise SystemExit('Unsupported feed version')
ws = feed['workspace']
exact(ws, {'jobs', 'user', 'scans', 'rankings', 'exclusions'})
exact(ws['user'], {'jobs', 'profile', 'tasks', 'settings'})
if ws['exclusions'] != [] or ws['user']['settings'] != {}:
    raise SystemExit('Private settings or exclusions in public feed')
ids = set()
for job in ws['jobs']:
    row(job, 'jobs')
    if not all(isinstance(job.get(k), str) and job[k] for k in ('id','company','title')) or job['id'] in ids:
        raise SystemExit('Missing or duplicate public posting')
    ids.add(job['id'])
for group, entries in [('userJobs', ws['user']['jobs']), ('rankings', ws['rankings'])]:
    if not set(entries) <= ids:
        raise SystemExit('Public workspace references an unknown job')
    for value in entries.values():
        row(value, group)
row(ws['user']['profile'], 'profile')
for group, entries in [('tasks', ws['user']['tasks']), ('scans', ws['scans'])]:
    for value in entries:
        row(value, group)
if re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|01[016789][ -]?\d{3,4}[ -]?\d{4}|AKIA[A-Z0-9]{16}|-----BEGIN [^-]*PRIVATE KEY-----', export_feed.read_text(encoding='utf-8')):
    raise SystemExit('Contact information or credential pattern in the public feed')
print('PASS: approved workspace fields only')
