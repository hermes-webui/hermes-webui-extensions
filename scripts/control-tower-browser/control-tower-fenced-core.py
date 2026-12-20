"""Start only the isolated Core export, with an audit fence before imports."""
import os
from pathlib import Path
import runpy
import sys

core=Path(sys.argv.pop(1)).resolve(strict=True)
assert Path.cwd()==core and os.environ['HERMES_WEBUI_HOST']=='127.0.0.1'

def fence(event,args):
    block=event in {'subprocess.Popen','os.system','os.exec','os.posix_spawn','os.fork','os.forkpty'}
    if event in {'socket.connect','socket.bind','socket.sendto'}:
        address=args[1]
        block=not (isinstance(address,tuple) and address[0] in ('127.0.0.1','::1'))
    if event=='socket.getaddrinfo':
        block=args[0] not in ('127.0.0.1','::1','localhost',None)
    if block:
        if (event=='subprocess.Popen' and args[0]=='/usr/bin/git' and args[1][1:] in
            (['describe','--tags','--always'],['describe','--tags','--match','v*'])):
            print('Blocked read-only git probe',flush=True)
        else:
            print('REPAIR FENCE REFUSED',event,args[:2],flush=True)
        raise PermissionError(event)

sys.addaudithook(fence)
sys.path.insert(0,str(core))
runpy.run_path(str(core/'server.py'),run_name='__main__')
