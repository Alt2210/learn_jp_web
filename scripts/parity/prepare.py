from pathlib import Path
import shutil,re,json,hashlib
root=Path(__file__).resolve().parents[2]
src=Path(r'C:\GR1\learn_jp')
backup=root/'.local/pre-parity'
for name in ['apps/web/src','apps/api/src','packages/shared/src']:
 if not (backup/name).exists():shutil.copytree(root/name,backup/name)
fonts=root/'apps/web/public/assets/fonts'
shutil.copy2(src/'build/flutter_assets/fonts/MaterialIcons-Regular.otf',fonts/'MaterialIcons-Regular.otf')
icons=Path(r'C:\Flutter\flutter\packages\flutter\lib\src\material\icons.dart').read_text(encoding='utf-8')
matches=dict(re.findall(r'static const IconData (\w+) = IconData\(0x([0-9a-f]+)',icons))
names=set()
for p in (src/'lib').rglob('*.dart'):names.update(re.findall(r'Icons\.(\w+)',p.read_text(encoding='utf-8')))
out={n:chr(int(matches[n],16)) for n in names if n in matches}
(root/'apps/web/src/flutter').mkdir(exist_ok=True)
(root/'apps/web/src/flutter/icons.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf-8')
ref=root/'reference/flutter'
(ref/'screens').mkdir(parents=True,exist_ok=True)
for group in ['ui','art']:
 for p in (src/'output'/group).glob('*.png'):
  if not p.name.startswith('walking-'):shutil.copy2(p,ref/'screens'/p.name)
manifest={str(p.relative_to(src)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (src/'lib').rglob('*.dart')}
(ref/'source-sha256.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print('Reference sources:',len(manifest),'Material icons:',len(out))
