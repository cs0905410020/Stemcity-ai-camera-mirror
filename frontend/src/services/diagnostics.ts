interface Measured {cameraFps:number|null;renderMs:number|null;renderFps:number|null;sampledAt:number|null}
class DiagnosticMeasurements {
  private renderTimes:number[]=[];private renderFrames=0;private lastRender=0;
  current:Measured={cameraFps:null,renderMs:null,renderFps:null,sampledAt:null};
  recordRender(ms:number){this.renderTimes.push(ms);if(this.renderTimes.length>120)this.renderTimes.shift();this.renderFrames++;const now=performance.now();if(!this.lastRender)this.lastRender=now;if(now-this.lastRender>=1000){this.current.renderMs=this.renderTimes.reduce((a,b)=>a+b,0)/this.renderTimes.length;this.current.renderFps=this.renderFrames*1000/(now-this.lastRender);this.current.sampledAt=now;this.renderFrames=0;this.lastRender=now;}}
  setCameraFps(value:number|null){this.current.cameraFps=value;}
  snapshot(){const age=this.current.sampledAt===null?Infinity:performance.now()-this.current.sampledAt;return{...this.current,renderMs:age<2000?this.current.renderMs:null,renderFps:age<2000?this.current.renderFps:null};}
}
export const diagnosticMeasurements=new DiagnosticMeasurements();
