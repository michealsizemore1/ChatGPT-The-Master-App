# Ten Years Out AI videos: original ominous music bed (64 s loop, writes bed.wav). Dec 27 2026, picked by the owner.
import numpy as np, wave, numba
sr=44100; T=64; t=np.arange(int(sr*T))/sr
def n(f): return 440*2**((f-69)/12)
@numba.njit
def lp(x,fc,sr):
    a=np.exp(-2*np.pi*fc/sr); y=np.empty_like(x); p=0.0
    for i in range(len(x)): p=(1-a)*x[i]+a*p; y[i]=p
    return y
L=np.zeros(len(t)); R=np.zeros(len(t))
# sub drone with slow beating
for f,a,ph in [(n(26),.32,0),(n(26)*1.004,.24,.5),(n(33),.12,1)]:
    L+=a*np.sin(2*np.pi*f*t+ph); R+=a*np.sin(2*np.pi*f*1.0015*t+ph+.3)
# dark pad
def saw(f,tt): return 2*((f*tt)%1)-1
chords=[[50,53,57,58],[50,53,57,60],[46,50,53,57],[48,51,55,58]]
for k,ch in enumerate(chords):
    s,e=int(k*16*sr),int((k+1)*16*sr); tt=t[s:e]-k*16
    env=np.minimum(1,tt/3)*np.minimum(1,(16-tt)/3)
    xl=sum(saw(n(m)*0.996,tt) for m in ch); xr=sum(saw(n(m)*1.004,tt) for m in ch)
    L[s:e]+=lp(xl,700.0,sr)*env*0.09; R[s:e]+=lp(xr,700.0,sr)*env*0.09
# heartbeat-like low pulse every 1 s (double thump), 60 bpm
for b in np.arange(0,T,1.0):
    for off,amp in [(0,1),(0.22,.6)]:
        s=int((b+off)*sr); m=min(len(t)-s,int(.35*sr)); tt=np.arange(m)/sr
        th=amp*0.45*np.sin(2*np.pi*(55*np.exp(-tt*6)+38)*tt)*np.exp(-tt*9)
        L[s:s+m]+=th; R[s:s+m]+=th
# ticking clock / data pulse, high, every 0.5 s, quiet
for b in np.arange(0,T,0.5):
    s=int(b*sr); m=int(.03*sr); tt=np.arange(m)/sr
    tk=0.05*np.sin(2*np.pi*3200*tt)*np.exp(-tt*200)
    L[s:s+m]+=tk*.8; R[s:s+m]+=tk
# eerie high tone that rises in the second half
s=int(32*sr); tt=t[s:]-32
hi=0.035*np.sin(2*np.pi*(n(81)+tt*0.8)*tt)*np.minimum(1,tt/10)*(0.6+0.4*np.sin(2*np.pi*0.2*tt))
L[s:]+=hi; R[s:]+=hi*.9
# noise wind swells
rng=np.random.default_rng(5); wn=lp(rng.standard_normal(len(t)),400.0,sr)
sw=0.5+0.5*np.sin(2*np.pi*t/16-1.5); L+=wn*sw*0.06; R+=np.roll(wn,999)*sw*0.06
# fades for loop
f=np.minimum(1,t/2)*np.minimum(1,(T-t)/2); L*=f; R*=f
x=np.stack([L,R],1); x/=np.abs(x).max()*1.05
w=wave.open('bed.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x*32767).astype(np.int16).tobytes())
