"""EcoListen local research demo. No network required."""
import argparse,io,json,sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from scipy.signal import resample_poly
from scipy.special import expit
from scipy.io import wavfile
from scipy.ndimage import zoom
from wave_read import read
from acoustic import feature
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'birds'))
from features import features
from predict import scores
def session(name):
 opts=ort.SessionOptions();opts.intra_op_num_threads=3
 return ort.InferenceSession(str(ROOT/(name+'.onnx')),opts,providers=['CPUExecutionProvider'])
def image(x,hop):
 from scipy.signal import spectrogram
 a=spectrogram(x,16000 if hop==125 else 8000,nperseg=512,noverlap=512-hop)[2]
 a=10*np.log10(a[::-1]+1e-12)
 a=np.maximum(a,a.max()-80)
 a=(a-a.min())/(np.ptp(a)+1e-9)
 return zoom(a,(128/a.shape[0],128/a.shape[1]),grid_mode=True,mode='nearest',order=1)[None].astype('f')
def detect(x,name,sr,n,threshold,fn):
 if len(x)<sr*n:return [],'too_short'
 sess=session(name);length=n*sr;out=[]
 starts=list(range(0,len(x)-length+1,length//2))
 if starts[-1]+length<len(x):starts.append(len(x)-length)
 for j in range(0,len(starts),16):
  ix=starts[j:j+16];frames=[x[i:i+length] for i in ix]
  p=expit(sess.run(None,{'spectrogram':np.stack([fn(f) for f in frames])})[0].ravel())
  for i,v,f in zip(ix,p,frames):
   if np.max(np.abs(f))>1e-6 and v>=threshold:out.append(dict(start=i/sr,end=(i+length)/sr,label=name,detected=True,confidence=round(float(v),5)))
 return out,'ok'
def analyze(file,experimental=False):
 x=read(file)
 if np.max(abs(x))<=1e-6:raise ValueError('Silent recording')
 low=resample_poly(x,1,2)
 result=dict(file=Path(file).name,duration_s=len(x)/16000,mode='noncommercial_research_demo',detections=[],status={},birds=[],models={'chainsaw':'FP_mixed','engine_generator':'v04','gunshot':'resnet18','gibbon':'resnet18','birds':'Dong Nai pilot'})
 for name,y,sr,n,t,f in [('chainsaw',resample_poly(low,2,1)[:len(x)],16000,5,.6,feature),('engine_generator',x,16000,5,.87,feature),('gunshot',x,16000,1,.90,lambda a:image(a,125)),('gibbon',low[:len(x)//2],8000,12,.30,lambda a:image(a,188))]:
  if not experimental and name in ("gunshot","gibbon"):
   result["status"][name]={"state":"disabled"};continue
  events,status=detect(y,name,sr,n,t,f)
  result['status'][name]=dict(state=status,threshold=t,window_s=n)
  result['detections'].extend(events)
 result['detections'].sort(key=lambda r:r['start'])
 result['status']['birds']=dict(state='too_short' if len(x)<960000 else 'ok',window_s=60,unused_tail_s=(len(x)%960000)/16000)
 if not experimental:
  result["status"]["birds"]={"state":"disabled"};return result
 if len(x)>=960000:
  cfg=json.loads((ROOT/'birds/config.json').read_text())
  models=[session('birds/birds'),session('birds/regional/birds')]
  for j in range(0,len(x)-959999,960000):
   chunk=x[j:j+960000]
   if np.max(abs(chunk))<=1e-6:continue
   mem=io.BytesIO();wavfile.write(mem,16000,(np.clip(chunk,-1,1)*32767).astype('int16'));mem.seek(0)
   feats=features(mem)
   z=np.mean([s.run(None,{'audio_features':feats})[0] for s in models],axis=0)
   probs=scores(z[None],cfg)[0]
   result['birds'].append(dict(start=j/16000,end=j/16000+60,species=[dict(name=k,score=round(float(p),5)) for k,p,t in zip(cfg['species'],probs,cfg['thresholds']) if p>=t]))
 return result
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('audio');ap.add_argument('--out',default='report.json')
 ap.add_argument('--experimental',action='store_true')
 args=ap.parse_args()
 if Path(args.out).resolve()==Path(args.audio).resolve():ap.error('Choose a separate output file')
 Path(args.out).write_text(json.dumps(analyze(args.audio,args.experimental),indent=2,ensure_ascii=False,allow_nan=False),encoding='utf8')
 print('Saved',args.out)
