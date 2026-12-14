"""Generate seamless physical wave slopes and ridged glacial noise. Requires numpy & Pillow."""
from PIL import Image
import numpy as np
rng = np.random.default_rng(31917)
N = 768
def normalize(a):
    return (a - a.mean()) / np.std(a)
def noise(freq, stretch=1.):
    y,x=np.mgrid[0:N,0:N]/N
    x=x*freq
    y=y*round(freq*stretch)
    table = rng.normal(size=(round(freq*stretch),freq))
    i,j = np.floor(x).astype(int), np.floor(y).astype(int)
    x,y=x-i,y-j
    s,t=x*x*(3-2*x),y*y*(3-2*y)
    i2,j2=(i+1)%table.shape[1],(j+1)%table.shape[0]
    return table[j,i]*(1-s)*(1-t)+table[j,i2]*s*(1-t)+table[j2,i2]*s*t+table[j2,i]*(1-s)*t
def store(name,*channels):
    rgb=np.stack(channels,axis=-1)
    arr=(np.clip(rgb,0,1)*255).astype('uint8')
    Image.fromarray(arr).save('assets/'+name+'.webp',lossless=True,method=4)
def fbm(f):
    return normalize(sum(noise(f*(2**k))*.565**k for k in range(7)))
# Generate a stationary sea spectrum with a dominant wind direction.
x,z = np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N)
k=np.sqrt(x*x+z*z)+1e-5
d=((x*.8+z*.6)/k)**2+.18
spectrum=d*np.exp(-(5/k)**2)/(k**3.72)*np.exp(-.000088*k*k)
sea=np.fft.fft2(rng.normal(size=(N,N)))*np.sqrt(spectrum)
slope=lambda d:normalize(np.fft.ifft2(sea*(1j*d)).real)
store('swell',.5+.162*slope(x),.5+.162*slope(z),.5+.193*fbm(8))
a,b,c=fbm(7),fbm(12),fbm(5)
store('ice',.5+.176*a,.5+.18*b,np.clip(1-abs(c)*.78,0,1)**4)
