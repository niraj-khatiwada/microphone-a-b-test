// K-weighting for mono audio. Compute both biquads at the capture sample rate.
function filter(rate,frequency,q,shelf=false){
  const k=Math.tan(Math.PI*frequency/rate)
  const norm=1+k/q+k*k
  const high=10**(3.999843853973347/20)
  const mid=high**0.4996667741545416
  const b0=shelf?(high+mid*k/q+k*k)/norm:1
  const b1=shelf?2*(k*k-high)/norm:-2
  const b2=shelf?(high-mid*k/q+k*k)/norm:1
  const a1=2*(k*k-1)/norm, a2=(1-k/q+k*k)/norm
  let z1=0,z2=0
  return x=>{
    const y=b0*x+z1
    z1=b1*x-a1*y+z2
    z2=b2*x-a2*y
    return y
  }
}
function power(samples,rate){
  const shelf=filter(rate,1681.974450955533,.7071752369554196,true)
  const highpass=filter(rate,38.13547087602444,.5003270373238773)
  const hop=Math.round(rate/10), blocks=[]
  let sum=0
  for(let i=0;i<samples.length;i++){
    const y=highpass(shelf(samples[i]))
    sum+=y*y
    if((i+1)%hop===0){
      blocks.push(sum/hop)
      sum=0
    }
  }
  // Gate 400 ms windows to exclude pauses. Use the full clip for short takes.
  const windows=[]
  for(let i=3;i<blocks.length;i++)
    windows.push((blocks[i-3]+blocks[i-2]+blocks[i-1]+blocks[i])/4)
  if(!windows.length&&samples.length) windows.push((blocks.reduce((a,b)=>a+b,0)*hop+sum)/samples.length)
  function meanAbove(limit){
    let total=0,count=0
    for(const value of windows) if(value>limit){total+=value;count++}
    return count?total/count:0
  }
  const floor=10**((-70+.691)/10)
  return meanAbove(Math.max(floor,meanAbove(floor)/10))
}
export function matchGains(buffer){
  const levels=[0,1].map(i=>power(buffer.getChannelData(i),buffer.sampleRate))
  const target=Math.min(...levels)
  // Attenuate only. Never boost a quiet or disconnected microphone.
  return target>0?levels.map(level=>Math.sqrt(target/level)):null
}
