#!/usr/bin/env python3
"""Owner-operated installation only. Never reads/provisions database credentials."""
import hashlib,json,os,pathlib,pwd,grp,subprocess,sys,tempfile,shutil,datetime
if os.geteuid()!=0 or len(sys.argv)!=3:
 raise SystemExit('Usage: sudo python3 install.py /absolute/reviewed/artifact REVIEWED_MANIFEST_SHA256')
source=pathlib.Path(sys.argv[1]);approved=sys.argv[2]
if not source.is_absolute() or len(approved)!=64 or any(c not in '0123456789abcdef' for c in approved):raise SystemExit('Invalid reviewed artifact input')
owner=pwd.getpwnam('giannis')
if int(os.environ.get('SUDO_UID','-1'))!=owner.pw_uid:raise SystemExit('Use the authenticated enrolled owner sudo session')
# Existing broad passwordless sudo defeats isolation. Refuse; never edit unrelated rules.
rules=subprocess.run(['/usr/bin/sudo','-l','-U',owner.pw_name],capture_output=True,text=True,check=True).stdout
if any('NOPASSWD:' in line for line in rules.splitlines()):
 raise SystemExit('BROAD_PASSWORDLESS_SUDO: owner must remove broad agent-accessible elevation first')
base=pathlib.Path('/opt/tullyelly-automation');base.mkdir(mode=0o755,exist_ok=True)
if base.is_symlink() or base.stat().st_uid!=0 or base.stat().st_mode&0o022:raise SystemExit('Protected parent required')
stage=pathlib.Path(tempfile.mkdtemp(prefix='.bricks-',dir=base))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
try:
 for name in ['node','runner.cjs','manifest.json','launcher.sh','package-lock.json','guard.py']:
  shutil.copyfile(source/name,stage/name);os.chmod(stage/name,0o444)
 if sha(stage/'manifest.json')!=approved:raise SystemExit('Manifest does not match owner approval')
 m=json.loads((stage/'manifest.json').read_text())
 if m.get('sourceDirty',True):raise SystemExit('Uncommitted artifact cannot be installed')
 for name,key in [('node','nodeSha'),('runner.cjs','runnerSha'),('launcher.sh','launcherSha'),('package-lock.json','lockSha'),('guard.py','guardSha')]:
  if sha(stage/name)!=m[key]:raise SystemExit('Artifact checksum mismatch')
 try:service=pwd.getpwnam('tullyelly-bricks')
 except KeyError:
  subprocess.run(['/usr/sbin/useradd','--system','--user-group','--no-create-home','--home-dir','/nonexistent','--shell','/usr/sbin/nologin','tullyelly-bricks'],check=True)
  service=pwd.getpwnam('tullyelly-bricks')
 if service.pw_shell!='/usr/sbin/nologin' or service.pw_uid==owner.pw_uid or grp.getgrgid(service.pw_gid).gr_mem:
  raise SystemExit('Dedicated locked service identity required')
 if service.pw_gid in os.getgrouplist(owner.pw_name,owner.pw_gid):raise SystemExit('Caller must not belong to the secret group')
 dest=base/'bricks'
 if dest.exists():raise SystemExit('Existing installation preserved; owner-reviewed upgrade required')
 os.chmod(stage/'node',0o555);os.chmod(stage/'launcher.sh',0o555);os.chmod(stage,0o755)
 stage.rename(dest)
 shutil.copyfile(dest/'launcher.sh','/usr/local/sbin/tullyelly-bricks');os.chmod('/usr/local/sbin/tullyelly-bricks',0o555)
 for directory in ['/etc/tullyelly-automation','/var/log/tullyelly-automation']:
  path=pathlib.Path(directory)
  if path.exists() and (path.is_symlink() or path.stat().st_uid!=0 or path.stat().st_mode&0o022):raise SystemExit('Protected directory required')
  path.mkdir(mode=0o750,exist_ok=True)
  if any(x.startswith('system.posix_acl_') for x in os.listxattr(path)):raise SystemExit('Unexpected private directory ACL')
  os.chown(path,0,service.pw_gid);os.chmod(path,0o750)
 log=pathlib.Path('/var/log/tullyelly-automation/bricks.jsonl')
 with log.open('x') as f:f.write('')
 os.chown(log,service.pw_uid,service.pw_gid);os.chmod(log,0o600)
 policy=pathlib.Path('/etc/tullyelly-automation/bricks.json')
 with policy.open('x') as f:json.dump({'version':1,'allowedUid':owner.pw_uid,'actorId':'3139edc3-2957-4804-aabc-814070eab5d2','manifestSha':approved,'environment':'development','readEnabled':False,'writeEnabled':False,'developmentProofEnabled':False,'expiresAt':(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=90)).isoformat().replace('+00:00','Z')},f,indent=2)
 os.chown(policy,0,service.pw_gid);os.chmod(policy,0o640)
 sudoers=pathlib.Path('/etc/sudoers.d/tullyelly-bricks')
 if sudoers.exists():raise SystemExit('Existing sudoers preserved')
 content=f'Defaults:{owner.pw_name} timestamp_timeout=0,env_reset,!setenv\n{owner.pw_name} ALL=(tullyelly-bricks) NOPASSWD:NOSETENV: /usr/local/sbin/tullyelly-bricks ""\n'
 pending=sudoers.with_suffix('.pending');pending.write_text(content);os.chmod(pending,0o440)
 try:subprocess.run(['/usr/sbin/visudo','-cf',str(pending)],check=True);pending.rename(sudoers)
 finally:pending.unlink(missing_ok=True)
 print('Installed disabled. No credential was created. Owner must privately enroll only the restricted environment login after database readiness clears.')
finally:
 if stage.exists():shutil.rmtree(stage)
