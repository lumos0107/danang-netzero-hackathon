from pathlib import Path
import numpy as np,json,sys
from scipy.special import expit
from features import features
ROOT=Path(__file__).resolve().parent

def pool(z):
    p=np.sort(expit(z),axis=1)
    return np.stack([p[:,-1],p[:,-3:].mean(1),p[:,-10:].mean(1),p.mean(1)],axis=-1)

def scores(z,c):
    f=pool(z)
    logit=np.sum(f*np.array(c['weights']),axis=-1)+c['bias']
    return expit(logit)
def count_features(s):
    return np.stack([s.sum(1),(s>.5).sum(1),(s>.8).sum(1)],1)
def estimate(s,c):
    return np.clip(count_features(s)@np.array(c['count_weights'])+c['count_intercept'],0,61)
def predict(wav):
    import onnxruntime as ort
    cfg=json.loads((ROOT/'config.json').read_text())
    x=features(str(wav))
    def logits(path):
        ses=ort.InferenceSession(str(ROOT/path),providers=['CPUExecutionProvider'])
        return ses.run(None,{'audio_features':x})[0]
    z=((logits('birds.onnx')+logits('regional/birds.onnx'))/2)[None]
    s=scores(z,cfg)
    birds=[dict(species=n,score=round(float(p),4)) for n,p,t in zip(cfg['species'],s[0],cfg['thresholds']) if p>=t]
    n=float(estimate(s,cfg)[0])
    return dict(recording=Path(wav).name,detected_species=sorted(birds,key=lambda b:-b['score']),detected_count_36=len(birds),estimated_richness_61=round(n,2),rounded_estimate=int(np.rint(n)),scope='Dong Nai research pilot; count estimate includes unmodelled species statistically only.')
if __name__=='__main__':
    print(json.dumps(predict(sys.argv[1]),indent=2))
