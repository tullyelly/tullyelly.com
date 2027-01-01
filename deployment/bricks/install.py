#!/usr/bin/env python3
"""Owner-operated installation only. Never reads/provisions database credentials."""
import hashlib,json,os,pathlib,pwd,grp,subprocess,sys,tempfile,shutil,datetime,re
stage_group=sys.argv[3:]==['--stage-experiences-dev']
if os.geteuid()!=0 or (len(sys.argv)!=3 and not stage_group):
 raise SystemExit('Usage: sudo python3 install.py /absolute/reviewed/artifact REVIEWED_MANIFEST_SHA256')
source=pathlib.Path(sys.argv[1]);approved=sys.argv[2]
if not source.is_absolute() or len(approved)!=64 or any(c not in '0123456789abcdef' for c in approved):raise SystemExit('Invalid reviewed artifact input')
if stage_group:
 if not sys.flags.isolated or pathlib.Path(__file__).parent!=pathlib.Path('/root'):
  raise SystemExit('Use isolated Python with a reviewed root copy')
 script=pathlib.Path(__file__)
 if script.is_symlink() or script.stat().st_uid!=0 or script.stat().st_mode&0o022:
  raise SystemExit('Protected installer required')
 os.umask(0o077)
owner=pwd.getpwnam('giannis')
if int(os.environ.get('SUDO_UID','-1'))!=owner.pw_uid:raise SystemExit('Use the authenticated enrolled owner sudo session')
# Paths belong to the reviewed installer. The incoming manifest can only select a key.
PROFILES={
 'bricks':('/etc/tullyelly-automation','/var/log/tullyelly-automation','bricks.json','bricks.jsonl'),
 'cardattack':('/etc/tullyelly-cardattack','/var/log/tullyelly-cardattack','policy.json','attempts.jsonl'),
}
# Permit only independently protected, argument-free operations; never general elevation.
def protected_operation_rule(line):
 # sudo -l canonicalizes tag order independently of the source sudoers order.
 return re.fullmatch(r'\s*\((tullyelly-(?:bricks|cardattack))\)\s+(?:NOPASSWD:\s*NOSETENV:|NOSETENV:\s*NOPASSWD:)\s*/usr/local/sbin/\1 ""\s*',line)
rules=subprocess.run(['/usr/bin/sudo','-l','-U',owner.pw_name],capture_output=True,text=True,check=True).stdout
for line in rules.splitlines():
 if 'NOPASSWD:' not in line:continue
 match=protected_operation_rule(line)
 if not match:raise SystemExit('BROAD_PASSWORDLESS_SUDO: unexpected elevation; existing rules preserved')
 prior_domain=match.group(1).removeprefix('tullyelly-')
 prior_root=pathlib.Path('/opt/tullyelly-automation')/prior_domain
 prior_policy=pathlib.Path(PROFILES[prior_domain][0])/PROFILES[prior_domain][2]
 prior_manifest=prior_root/'manifest.json'
 for path in [pathlib.Path('/usr/local/sbin')/match.group(1),prior_manifest,prior_policy]:
  state=path.lstat()
  if path.is_symlink() or state.st_uid!=0 or state.st_mode&0o022 or state.st_nlink!=1:raise SystemExit('Existing protected operation metadata drift')
 prior_hash=hashlib.sha256(prior_manifest.read_bytes()).hexdigest()
 if json.loads(prior_policy.read_text()).get('manifestSha')!=prior_hash:raise SystemExit('Existing protected operation approval drift')
 if hashlib.sha256((pathlib.Path('/usr/local/sbin')/match.group(1)).read_bytes()).hexdigest()!=json.loads(prior_manifest.read_text()).get('launcherSha'):raise SystemExit('Existing protected launcher drift')
if stage_group:
 for parent in ['/opt','/etc','/var','/var/lib','/usr/local/sbin','/etc/sudoers.d']:
  path=pathlib.Path(parent)
  if path.resolve()!=path or path.stat().st_uid!=0 or path.stat().st_mode&0o022:
   raise SystemExit('Unsafe service parent')
 PROFILES['experiences-dev']=('/etc/tullyelly-experiences-dev','/var/lib/tullyelly-experiences-dev','policy.json','attempts.jsonl')
base=pathlib.Path('/opt/tullyelly-automation');base.mkdir(mode=0o755,exist_ok=True)
if base.is_symlink() or base.stat().st_uid!=0 or base.stat().st_mode&0o022:raise SystemExit('Protected parent required')
stage=pathlib.Path(tempfile.mkdtemp(prefix='.operation-',dir=base))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
try:
 for name in ['node','runner.cjs','manifest.json','launcher.sh','package-lock.json','guard.py']:
  if stage_group:
   # Read checkout inputs only with the calling owner’s permissions.
   with (stage/name).open('xb') as output:
    subprocess.run(['/usr/bin/cat','--',str(source/name)],stdout=output,timeout=30,
                   user=owner.pw_uid,group=owner.pw_gid,extra_groups=[],check=True)
  else:shutil.copyfile(source/name,stage/name)
  os.chmod(stage/name,0o444)
 if sha(stage/'manifest.json')!=approved:raise SystemExit('Manifest does not match owner approval')
 m=json.loads((stage/'manifest.json').read_text())
 domain=m.get('domain','bricks')
 if stage_group:
  if m.get('groupVersion')!=1 or m.get('operations')!=['card.lcs.save.v1','experience.postal.save.v1']:
   raise SystemExit('Unexpected operation allowlist')
  if domain!='experiences-dev' or m.get('version')!=1 or m.get('sourceDirty') is not False or set(m.get('hostPins',{}))!={'development'} or not m['hostPins']['development']:
   raise SystemExit('Clean development-only Experiences candidate required')
  for path in [base/domain,*PROFILES[domain][:2],'/usr/local/sbin/tullyelly-experiences-dev','/etc/sudoers.d/tullyelly-experiences-dev']:
   if os.path.lexists(path):raise SystemExit('Existing Experiences path preserved')
  for lookup in (pwd.getpwnam,grp.getgrnam):
   try:lookup('tullyelly-experiences-dev')
   except KeyError:continue
   raise SystemExit('Existing Experiences identity preserved')
 if domain not in PROFILES:raise SystemExit('Unknown fixed operation profile')
 service_name='tullyelly-'+domain
 private,logs,policy_name,log_name=PROFILES[domain]
 if m.get('sourceDirty',True):raise SystemExit('Uncommitted artifact cannot be installed')
 for name,key in [('node','nodeSha'),('runner.cjs','runnerSha'),('launcher.sh','launcherSha'),('package-lock.json','lockSha'),('guard.py','guardSha')]:
  if sha(stage/name)!=m[key]:raise SystemExit('Artifact checksum mismatch')
 try:service=pwd.getpwnam(service_name)
 except KeyError:
  subprocess.run(['/usr/sbin/useradd','--system','--user-group','--no-create-home','--home-dir','/nonexistent','--shell','/usr/sbin/nologin',service_name],check=True)
  service=pwd.getpwnam(service_name)
 if service.pw_shell!='/usr/sbin/nologin' or service.pw_uid==owner.pw_uid or grp.getgrgid(service.pw_gid).gr_mem:
  raise SystemExit('Dedicated locked service identity required')
 if service.pw_gid in os.getgrouplist(owner.pw_name,owner.pw_gid):raise SystemExit('Caller must not belong to the secret group')
 dest=base/domain
 if dest.exists():raise SystemExit('Existing installation preserved; owner-reviewed upgrade required')
 if stage_group and (service.pw_uid==0 or service.pw_gid==0 or set(os.getgrouplist(service_name,service.pw_gid))!={service.pw_gid}):
  raise SystemExit('Isolated service required')
 os.chmod(stage/'node',0o555);os.chmod(stage/'launcher.sh',0o555);os.chmod(stage,0o755)
 stage.rename(dest)
 launcher_path='/usr/local/sbin/'+service_name
 if os.path.lexists(launcher_path):raise SystemExit('Existing launcher preserved')
 if not stage_group:shutil.copyfile(dest/'launcher.sh',launcher_path);os.chmod(launcher_path,0o555)
 for directory in [private,logs]:
  path=pathlib.Path(directory)
  if domain=='cardattack' and os.path.lexists(path):raise SystemExit('Existing CardAttack private directory preserved; inspect before recovery')
  if path.exists() and (path.is_symlink() or path.stat().st_uid!=0 or path.stat().st_mode&0o022):raise SystemExit('Protected directory required')
  path.mkdir(mode=0o750,exist_ok=not stage_group)
  if any(x.startswith('system.posix_acl_') for x in os.listxattr(path)):raise SystemExit('Unexpected private directory ACL')
  os.chown(path,0,service.pw_gid);os.chmod(path,0o750)
 log=pathlib.Path(logs)/log_name
 with log.open('x') as f:f.write('')
 os.chown(log,service.pw_uid,service.pw_gid);os.chmod(log,0o600)
 policy=pathlib.Path(private)/policy_name
 with policy.open('x') as f:json.dump({**({'approvals':{}} if stage_group else {}),'version':1,'allowedUid':owner.pw_uid,'actorId':'3139edc3-2957-4804-aabc-814070eab5d2','manifestSha':approved,'environment':'development','readEnabled':False,'writeEnabled':False,'developmentProofEnabled':False,'expiresAt':(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=90)).isoformat().replace('+00:00','Z')},f,indent=2)
 os.chown(policy,0,service.pw_gid);os.chmod(policy,0o640)
 if stage_group:
  print('Staged Experiences disabled. No credential, launcher in PATH or sudo rule created.')
  sys.exit(0)
 sudoers=pathlib.Path('/etc/sudoers.d')/service_name
 if sudoers.exists():raise SystemExit('Existing sudoers preserved')
 content=f'Defaults:{owner.pw_name} timestamp_timeout=0,env_reset,!setenv\n{owner.pw_name} ALL=({service_name}) NOPASSWD:NOSETENV: /usr/local/sbin/{service_name} ""\n'
 pending=sudoers.with_suffix('.pending');
 with pending.open('x') as f:f.write(content)
 os.chmod(pending,0o440)
 try:subprocess.run(['/usr/sbin/visudo','-cf',str(pending)],check=True);pending.rename(sudoers)
 finally:pending.unlink(missing_ok=True)
 print('Installed disabled. No credential was created. Owner must privately enroll only the restricted environment login after database readiness clears.')
finally:
 if stage.exists():shutil.rmtree(stage)
