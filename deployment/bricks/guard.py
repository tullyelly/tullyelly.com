#!/usr/bin/env python3
"""Read-only metadata guard. No secrets are opened or printed."""
import os,sys
paths=['/etc/tullyelly-automation','/etc/tullyelly-automation/bricks.json','/etc/tullyelly-automation/bricks-secret.json','/var/log/tullyelly-automation','/var/log/tullyelly-automation/bricks.jsonl']
try:
 for path in paths:
  if any(name in ('system.posix_acl_access','system.posix_acl_default') for name in os.listxattr(path,follow_symlinks=False)):
   raise RuntimeError('Unexpected ACL')
except Exception:sys.exit(1)
