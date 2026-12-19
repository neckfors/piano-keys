# Publishes the app to Cloudflare Pages: writes sw.js, copies only the app files to a clean folder and deploys that.
# The project name is in .pages-project (git-ignored: the address is unlisted). Needs `npx wrangler login` once.
# Run: py -3 -I deploy.py
import pathlib
import shutil
import subprocess
import sys
import tempfile

root = pathlib.Path(__file__).resolve().parent
name = (root / '.pages-project').read_text(encoding='utf-8').strip()
subprocess.check_call([sys.executable, '-I', str(root / 'build-sw.py')])
site = pathlib.Path(tempfile.mkdtemp(prefix='piano-keys-'))
try:
    for f in ('index.html', 'sw.js', 'manifest.webmanifest'):
        shutil.copy(root / f, site / f)
    for d in ('css', 'js', 'icons', 'samples'):
        shutil.copytree(root / d, site / d)
    # Hidden for now: search engines may not list it. Remove the first rule's X-Robots-Tag to make it public.
    (site / '_headers').write_text('/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n/sw.js\n  Cache-Control: no-cache\n', encoding='utf-8')
    subprocess.check_call(f'npx wrangler pages deploy . --project-name {name} --branch main', cwd=site, shell=True)
finally:
    shutil.rmtree(site, ignore_errors=True)
