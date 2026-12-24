class PairRecorder extends AudioWorkletProcessor {
  constructor(){
    super()
    this.reset()
    this.port.onmessage=()=>{
      if(this.offset) this.port.postMessage(this.data.map(channel=>channel.slice(0,this.offset)))
      this.done=true
      this.port.postMessage(null)
    }
  }
  reset(){
    this.data=[new Float32Array(2048),new Float32Array(2048)]
    this.offset=0
  }
  process(inputs){
    if(this.done) return false
    if(!inputs[0].length || !inputs[1].length) return true
    for(let i=0;i<2;i++) this.data[i].set(inputs[i][0],this.offset)
    this.offset+=inputs[0][0].length
    if(this.offset===2048){
      this.port.postMessage(this.data,this.data.map(c=>c.buffer))
      this.reset()
    }
    return true
  }
}
registerProcessor('pair-recorder',PairRecorder)
