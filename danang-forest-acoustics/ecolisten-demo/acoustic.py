from wave_read import *
from scipy.ndimage import uniform_filter1d
import onnxruntime as ort
ROOT=Path(__file__).resolve().parent
def feature(x):
    if len(x)!=N: raise ValueError('Pass exactly five seconds at 16 kHz')
    x=x/(np.sqrt(np.mean(x*x))+1e-7)
    x=np.pad(x,(512,512),mode='reflect')
    s=np.lib.stride_tricks.sliding_window_view(x,1024)[::400][:200]
    a=np.abs(np.fft.rfft(s*np.hanning(1025)[:-1].astype('f'),axis=1)[:,:512]).T
    a=20*np.log10(np.maximum(a,1e-5))
    a=np.concatenate((a[:192].reshape(96,2,200).mean(1),a[192:].reshape(32,10,200).mean(1)))
    h=a-uniform_filter1d(a,9,axis=0,mode='constant')/uniform_filter1d(np.ones_like(a),9,axis=0,mode='constant')
    return np.stack([(a-a.mean())/17,h/7]).clip(-4,4).astype('f')
