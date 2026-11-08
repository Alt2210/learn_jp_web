"""Read-only conversion of constant Dart learning content; no Dart runtime required."""
import re,json,shutil,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(r'C:\GR1\learn_jp')
class Parser:
 def __init__(self,text):
  self.ts=re.findall(r"//[^\n]*|/\*[\s\S]*?\*/|'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|[A-Za-z_][\w.]*|\d+(?:\.\d+)?|[^\s]",text);self.ts=[t for t in self.ts if not t.startswith(('//','/*'))];self.i=0
 def pop(self):
  t=self.ts[self.i];self.i+=1;return t
 def peek(self):return self.ts[self.i]
 def expect(self,t):
  got=self.pop()
  if got!=t:raise ValueError((self.i,t,got))
 def value(self):
  t=self.pop()
  if t=='const':return self.value()
  if t[0] in "'\"":
   s=t[1:-1].replace("\\'","'").replace('\\"','"').replace('\\n','\n').replace('\\t','\t').replace('\\\\','\\')
   while self.peek()[0] in "'\"":s+=self.value()
   return s
  if t=='[':
   a=[]
   while self.peek()!=']':
    a.append(self.value())
    if self.peek()==',':self.pop()
   self.pop();return a
  if t=='{':
   a={}
   while self.peek()!='}':
    key=self.value();self.expect(':');a[key]=self.value()
    if self.peek()==',':self.pop()
   self.pop();return a
  if t=='true':return True
  if t=='false':return False
  if t=='null':return None
  if re.fullmatch(r'\d+(\.\d+)?',t):return float(t) if '.' in t else int(t)
  if self.peek()=='(':
   self.pop();d={'_class':t}
   while self.peek()!=')':
    k=self.pop();self.expect(':');d[k]=self.value()
    if self.peek()==',':self.pop()
   self.pop();return d
  return t.split('.')[-1]
def read(file,marker):
 text=(SOURCE/file).read_text(encoding='utf-8');text=text.split(marker,1)[1];text=text[text.index('['):];return Parser(text).value()
types={'MultipleChoiceQuestion':('multipleChoice','goi'),'ListeningQuestion':('listening','choukai'),'ArrangeWordsQuestion':('grammarArrange','bunpou'),'FillInBlankQuestion':('fillInBlank','bunpou'),'KanjiDrawQuestion':('kanjiWriting','kanji'),'VerbConjugationQuestion':('verbConjugation','bunpou'),'ReadingPassageQuestion':('readingPassage','dokkai')}
def clean(x):
 if isinstance(x,list):return [clean(a) for a in x]
 if not isinstance(x,dict):return x
 name=x.get('_class');d={k:clean(v) for k,v in x.items() if k!='_class'}
 if name in types:
  typ,skill=types[name];d={'type':typ,'skillCategory':skill,'difficultyLevel':1,'version':1,**d}
 return d
questions=[]
for item in read('lib/data/starter_questions.dart','starterQuestions ='):
 questions.append({'id':item['id'],**clean(item['question'])})
units=clean(read('lib/data/n5_learning_path.dart','const n5LearningUnits ='))
dest=ROOT/'packages/shared/src/data';dest.mkdir(parents=True,exist_ok=True)
for name,data in [('questions',questions),('catalog',units)]:
 (dest/f'{name}.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
public=ROOT/'apps/web/public/assets';public.mkdir(parents=True,exist_ok=True)
shutil.copytree(SOURCE/'assets/art',public/'art',dirs_exist_ok=True)
fonts=public/'fonts';fonts.mkdir(exist_ok=True)
for family in ['Noto_Sans','Noto_Sans_JP']:
 for weight in ['Regular','Bold']:
  file=('NotoSansJP' if family.endswith('JP') else 'NotoSans')+'-'+weight+'.ttf'
  shutil.copy2(SOURCE/'assets/fonts'/family/'static'/file,fonts/file)
 for license in ['OFL.txt','LICENSE.txt']:
  path=SOURCE/'assets/fonts'/family/license
  if path.exists():shutil.copy2(path,fonts/(family+'-'+license))
manifest={'source':str(SOURCE),'questions':len(questions),'units':len(units),'lessons':sum(len(x['lessons']) for x in units),'files':{str(p.relative_to(SOURCE)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [SOURCE/'lib/data/starter_questions.dart',SOURCE/'lib/data/n5_learning_path.dart']}}
(ROOT/'scripts/source-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(manifest,ensure_ascii=False,indent=2))
