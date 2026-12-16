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
source_feed = root / 'public/feeds/jobs.json'
export_feed = root / 'out/feeds/jobs.json'
if source_feed.read_bytes() != export_feed.read_bytes():
    raise SystemExit('Public job feed differs from source')

feed = json.loads(export_feed.read_text(encoding='utf-8'))
fields = {'company', 'title', 'url', 'deadline', 'availability', 'applicationStatus'}
statuses = {'미지원', '관심', '보류', '지원완료', '서류 제출', '서류 검토', '과제',
            '1차 면접', '2차 면접', '최종 면접', '처우 협의', '합격', '불합격', '지원 철회'}
if set(feed) != {'schemaVersion', 'jobs'} or feed['schemaVersion'] != 1 or not isinstance(feed['jobs'], list):
    raise SystemExit('Unexpected public job feed schema')
for row in feed['jobs']:
    if not isinstance(row, dict) or set(row) != fields:
        raise SystemExit('Unapproved public fields')
    for field, limit in {'company': 120, 'title': 240, 'deadline': 140}.items():
        value = row[field]
        if field == 'deadline' and value is None:
            continue
        if not isinstance(value, str) or not value or len(value) > limit or re.search(r'[\r\n<>]', value):
            raise SystemExit('Invalid public job text')
    if row['availability'] not in {'모집중', '마감', '미확인'} or row['applicationStatus'] not in statuses:
        raise SystemExit('Invalid public status')
    url = urlsplit(row['url'])
    if url.scheme != 'https' or not url.hostname or url.username or url.password or url.fragment:
        raise SystemExit('Invalid public posting URL')
    allowed_params = (
        {'rec_idx'} if url.hostname.endswith('.saramin.co.kr') else
        {'infoTypeCd', 'infoTypeGroup', 'wantedAuthNo'} if url.hostname.endswith('.work24.go.kr') else
        set()
    )
    if any(key not in allowed_params or not re.fullmatch(r'[A-Za-z0-9_]+', value)
           for key, value in parse_qsl(url.query, keep_blank_values=True)):
        raise SystemExit('Unexpected public link parameters')
print('PASS: only approved job and application fields are exported')
