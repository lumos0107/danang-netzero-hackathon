import numpy as np, io, wave, csv, zipfile, sys
from scipy.signal import resample_poly
from pathlib import Path

def features(src):
    with wave.open(src,'rb') as w:
        if w.getsampwidth()!=2 or w.getcomptype()!='NONE':raise ValueError('Use signed PCM16 WAV')
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).mean(1)/32768.
        sr=w.getframerate()
    if abs(len(x)/sr-60)>.01: raise ValueError('Expected one minute')
    if not np.isfinite(x).all() or not x.any():raise ValueError('No usable signal')
    x=resample_poly(x,16000,sr).astype('f')
    x=np.pad(x[:960000],(256,256+max(0,960000-len(x))))
    frames=np.lib.stride_tricks.sliding_window_view(x,512)[::160][:6000]
    s=20*np.log10(1e-6+np.abs(np.fft.rfft(frames*np.hanning(512).astype('f'))[:,:256]))
    s=s.reshape(6000,128,2).max(2)
    norm=(s-np.median(s,axis=0))/10
    local=(s-np.median(s,axis=1,keepdims=True))/15
    return np.stack([norm,local],axis=1).clip(-3,4).reshape(60,100,2,128).transpose(0,2,3,1).astype('f')

if __name__=='__main__':
    z=zipfile.ZipFile(sys.argv[1])
    fn=next(n for n in z.namelist() if n.endswith('/annotations_all_60.csv'))
    rows=list(csv.DictReader(io.StringIO(z.read(fn).decode('utf-8-sig'))))
    names=sorted(set(r['Recording'] for r in rows))
    species=sorted(set(r['Species'] for r in rows))
    y=np.zeros((len(names),60,len(species)),dtype='f')
    for r in rows:
        i=names.index(r['Recording']);k=species.index(r['Species'])
        a,b=float(r['Begin_Time_(s)']),float(r['End_Time_(s)'])
        for t in range(60):
            if min(b,t+1)-max(a,t)>=.2 or (a>=t and b<=t+1):y[i,t,k]=1
    keep=y.max(1).sum(0)>=10
    labels=np.array(species)[keep]
    base=list(csv.DictReader(open('exp2_dongnai_per_recording.csv')))
    assert {n:int(v) for n,v in zip(names,y.max(1).sum(1))}=={r['recording']:int(r['richness_true']) for r in base}
    assert set(labels)=={r['species'] for r in csv.DictReader(open('exp2_dongnai_per_species.csv'))}
    x=np.stack([features(io.BytesIO(z.read(fn.rsplit('/',1)[0]+'/Recordings/'+n))) for n in names])
    from sklearn.model_selection import GroupKFold
    fold=np.zeros(len(names),int)
    for f,(_,idx) in enumerate(GroupKFold(5).split(x.reshape(-1,2,128,100),groups=np.repeat(names,60))): fold[np.unique(idx//60)]=f
    np.savez('features.npz',x=x,y=y[:,:,keep],true=y.max(1).sum(1),names=names,labels=labels,fold=fold)
    print(x.shape,labels.size,np.bincount(fold))
