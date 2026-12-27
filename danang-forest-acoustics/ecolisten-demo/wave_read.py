"""EcoListen forest sound demo. Input is uncompressed WAV."""
import io, math, json, argparse
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import spectrogram, resample_poly
from scipy.special import expit
from scipy.ndimage import zoom

SR=16000
N=5*SR
ROOT=Path(__file__).resolve().parent
def read(src):
    try: rate,x=wavfile.read(src)
    except ValueError:
        # Some Dong Nai files end in a partial 16-bit PCM frame.
        import wave
        if hasattr(src,'seek'): src.seek(0)
        with wave.open(str(src) if isinstance(src,Path) else src,'rb') as f:
            if f.getsampwidth()!=2: raise
            rate=f.getframerate()
            x=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,f.getnchannels())
    if x.dtype.kind=='u': x=(x.astype('f')-128)/128
    elif x.dtype.kind=='i': x=x.astype('f')/float(2**(x.itemsize*8-1))
    else: x=x.astype('f')
    if x.ndim==2: x=x.mean(1)
    if not len(x) or not np.isfinite(x).all(): raise ValueError('Invalid WAV')
    if rate!=SR:
        g=math.gcd(rate,SR)
        x=resample_poly(x,SR//g,rate//g)
    return x.astype('f')
