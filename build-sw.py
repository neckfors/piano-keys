# Writes sw.js from sw.template.js: version = date + git commit count, FILES = every app file.
import datetime
import json
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parent
files = ['./', 'manifest.webmanifest'] + sorted(
    p.relative_to(root).as_posix() for d in ('css', 'js', 'icons', 'samples') for p in (root / d).rglob('*') if p.is_file())
try:
    n = subprocess.check_output(['git', 'rev-list', '--count', 'HEAD'], cwd=root, text=True, stderr=subprocess.DEVNULL).strip()
except Exception:
    n = '0'
version = f'{datetime.date.today():%Y.%m.%d}.{n}'
src = (root / 'sw.template.js').read_text(encoding='utf-8')
(root / 'sw.js').write_text(src.replace('__VERSION__', version).replace('__FILES__', json.dumps(files, indent=1)), encoding='utf-8', newline='\n')
print('sw.js written, version', version, 'with', len(files), 'files')
