export class StripChart {
  constructor() {
    this.filament = document.querySelector('.chart-filament');
    this.transmission = document.querySelector('.chart-transmission');
    
    this.data = []; // array of {t, v, flag}
    this.yMin = 0.6;
    this.yMax = 1.05;
    this.timeWindow = 4.5;
  }
  
  setYRange(min, max) {
    this.yMin = min;
    this.yMax = max;
  }
  
  clear() {
    this.data = [];
    if (this.filament) this.filament.setAttribute('d', '');
    if (this.transmission) this.transmission.setAttribute('width', '0');
  }
  
  pushPoint(simTime, value, flag, period = 2.87) {
    this.data.push({ t: simTime, v: value, flag });
    this.timeWindow = Math.max(1.6 * period, 0.1);
    
    while (this.data.length > 0 && simTime - this.data[0].t > this.timeWindow) {
      this.data.shift();
    }
  }
  
  draw(simTime) {
    if (this.data.length === 0 || !this.filament) return;
    
    const tMin = simTime - this.timeWindow;
    const ySpan = this.yMax - this.yMin;
    
    let path = '';
    let transStart = -1;
    let transEnd = -1;
    let inTrans = false;
    
    for (let i = 0; i < this.data.length; i++) {
      const pt = this.data[i];
      const x = ((pt.t - tMin) / this.timeWindow) * 100;
      let y = 100 - (((pt.v - this.yMin) / ySpan) * 100);
      y = Math.max(-50, Math.min(150, y)); // clamp for sanity
      
      if (i === 0) path += `M${x.toFixed(2)},${y.toFixed(2)} `;
      else path += `L${x.toFixed(2)},${y.toFixed(2)} `;
      
      if (pt.flag && !inTrans) {
        transStart = x;
        inTrans = true;
      } else if (!pt.flag && inTrans) {
        transEnd = x;
        inTrans = false;
      }
    }
    if (inTrans) transEnd = 100; 
    
    this.filament.setAttribute('d', path);
    
    if (transStart !== -1 && transEnd !== -1 && this.transmission) {
      this.transmission.setAttribute('x', transStart);
      this.transmission.setAttribute('width', transEnd - transStart);
    } else if (this.transmission) {
      this.transmission.setAttribute('width', '0');
    }
  }
}
