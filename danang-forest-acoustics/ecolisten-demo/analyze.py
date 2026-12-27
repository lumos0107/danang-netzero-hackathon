"""EcoListen local research demo. No network required."""
import argparse,json
from pathlib import Path
import numpy as np
import onnxruntime as ort
from scipy.signal import resample_poly
from scipy.special import expit


from wave_read import read
from acoustic import feature
ROOT=Path(__file__).resolve().parent
def session(name):
 opts=ort.SessionOptions();opts.intra_op_num_threads=3
 return ort.InferenceSession(str(ROOT/(name+'.onnx')),opts,providers=['CPUExecutionProvider'])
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

def analyze(file):
    x = read(file)
    if np.max(abs(x)) <= 1e-6:
        raise ValueError("Silent recording")
    saw = resample_poly(resample_poly(x, 1, 2), 2, 1)[:len(x)]
    result = dict(file=Path(file).name, duration_s=len(x)/16000,
                  mode="noncommercial_research_demo", detections=[], status={}, birds=[],
                  models={"chainsaw": "FP_mixed", "engine_generator": "v04"})
    for name, signal, threshold in [("chainsaw", saw, 0.60), ("engine_generator", x, 0.87)]:
        if not (ROOT / (name + ".onnx")).is_file():
            raise FileNotFoundError(f"Copy {name}.onnx from the team ZIP next to analyze.py")
        hits, state = detect(signal, name, 16000, 5, threshold, feature)
        result["status"][name] = dict(state=state, threshold=threshold, window_s=5)
        result["detections"].extend(hits)
    result["detections"].sort(key=lambda r:r["start"])
    for name in ("gunshot", "gibbon", "birds"):
        result["status"][name] = {"state":"disabled"}
    return result

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("audio", type=Path)
    parser.add_argument("--out", type=Path, default=Path("report.json"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".json" or args.out.resolve() == args.audio.resolve():
        parser.error("Choose a separate JSON output file")
    args.out.write_text(json.dumps(analyze(args.audio), indent=2, ensure_ascii=False,
                                   allow_nan=False), encoding="utf8")
    print("Saved", args.out)
