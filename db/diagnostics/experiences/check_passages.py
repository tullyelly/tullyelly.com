from pathlib import Path
import hashlib,re
def quote(x):return "'"+x.replace("'","''")+"'"
src=Path('content/chronicles')
manifest=[]
for f in sorted(src.glob('*.mdx')):
 b=f.read_bytes()
 s=b.decode()
 if 'review=' not in s or re.search('^draft: true',s,re.M):continue
 clean=re.sub(r'(?ms)^ *```[^\n]*\n.*?^ *``` *$',lambda m:' '*len(m[0]),s)
 for i,m in enumerate(re.finditer(r'<ReleaseSection\b.*?</ReleaseSection>',clean,re.S),1):
  tag=re.search(r'review=\{\{\s*type: "([^"]+)",\s*id: "([^"]+)"',m[0])
  if not tag:continue
  kind,token=tag.groups()
  external={'usa-usa-usa':'colossal-cafe','deadpool-chrome':'harvest-bread','draft':'draft-gastropub'}.get(f.stem,token)
  a,z=len(s[:m.start()].encode()),len(s[:m.end()].encode())
  manifest.append('('+','.join([quote(f.stem),quote(kind),quote(token),quote(external),str(i),quote(hashlib.sha256(b).hexdigest()),quote(hashlib.sha256(b[a:z]).hexdigest()),str(a),str(z)])+')')
assert len(manifest)==16,len(manifest)
assert (',\n'.join(manifest)) in Path('db/migrations/113_experience_history.sql').read_text()
print("Verified 16 published review positions and source hashes")
