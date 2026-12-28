# Ten Years Out: lighter, curious pulse for the explaining parts (original). writes light.wav (64 s loop)
import numpy as np, wave, numba, sys
sr=44100; T=62.4; t=np.arange(int(sr*T))/sr
def n(m): return 440*2**((m-69)/12)
@numba.njit
def lp(x,fc,sr):
    a=np.exp(-2*np.pi*fc/sr); y=np.empty_like(x); p=0.0
    for i in range(len(x)): p=(1-a)*x[i]+a*p; y[i]=p
    return y
L=np.zeros(len(t)); R=np.zeros(len(t)); bpm=100; beat=60/bpm; step=beat/2
prog=[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,67]]  # Am7 Fmaj7 Cmaj7 G — 8 beats each
bar=8*beat
for k in range(int(T/bar)+1):
    ch=prog[k%4]; s0=k*bar
    # soft pad
    s,e=int(s0*sr),min(len(t),int((s0+bar)*sr)); tt=t[s:e]-s0
    if e>s:
        env=np.minimum(1,tt/1.5)*np.minimum(1,(bar-tt)/1.0)
        pad=sum(np.sin(2*np.pi*n(m-12)*tt)+0.3*np.sin(2*np.pi*n(m)*1.002*tt) for m in ch)
        L[s:e]+=pad*env*0.035; R[s:e]+=pad*env*0.035
    # plucked arpeggio (8th notes)
    for j in range(16):
        st=s0+j*step
        if st>=T: break
        m=ch[[0,1,2,3,2,1,2,3][j%8]]+12
        s=int(st*sr); m_=min(len(t)-s,int(0.6*sr)); tt=np.arange(m_)/sr
        pl=np.sin(2*np.pi*n(m)*tt)*np.exp(-tt*7)+0.3*np.sin(2*np.pi*n(m)*2*tt)*np.exp(-tt*12)
        pan=0.5+0.35*np.sin(j)
        L[s:s+m_]+=pl*0.06*(1-pan)*2; R[s:s+m_]+=pl*0.06*pan*2
# soft kick on 1 and 3, hat on offbeats
for b in np.arange(0,T,beat):
    i=int(round(b/beat))
    s=int(b*sr)
    if i%2==0:
        m_=min(len(t)-s,int(0.25*sr)); tt=np.arange(m_)/sr
        k=np.sin(2*np.pi*(45+60*np.exp(-tt*30))*tt)*np.exp(-tt*14)*0.28
        L[s:s+m_]+=k; R[s:s+m_]+=k
    so=int((b+beat/2)*sr); m_=min(len(t)-so,int(0.05*sr))
    if m_>0:
        rng=np.random.default_rng(i); h=rng.standard_normal(m_)*np.exp(-np.arange(m_)/sr*90)*0.02
        L[so:so+m_]+=h; R[so:so+m_]+=h*0.8
# bass
for k in range(int(T/bar)+1):
    for j in range(4):
        st=k*bar+j*2*beat
        if st>=T: break
        s=int(st*sr); m_=min(len(t)-s,int(1.6*beat*sr)); tt=np.arange(m_)/sr
        b=np.sin(2*np.pi*n(prog[k%4][0]-24)*tt)*np.minimum(1,tt*40)*np.exp(-tt*1.5)*0.16
        L[s:s+m_]+=b; R[s:s+m_]+=b
x=np.stack([L,R],1); x/=np.abs(x).max()*1.05
w=wave.open(sys.argv[1] if len(sys.argv)>1 else 'light.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x*32767).astype(np.int16).tobytes())
