/* Terrain analysis for the Online Solar Pack.
   Samples a DEM grid over the site boundary, computes slope per cell, delineates
   zones steeper than a threshold (default 10 deg), and traces contour lines
   (marching squares). Pure functions; runs in node and the browser.

   Production: replace elevAt() with a real DEM sample (SRTM 30m via OpenTopoData /
   Open-Elevation / hosted AWS Terrarium tiles). The prototype uses a deterministic
   synthetic elevation field so the algorithm is demonstrable offline — clearly a
   stand-in, exactly like the GSA raster sample. */
(function(global){
const ACRE=4046.856;
function pip(pt,poly){ // ray-cast point-in-polygon (lon/lat)
  let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi))c=!c;}return c;}
function bbox(coords){let a=[1e9,1e9,-1e9,-1e9];coords.forEach(p=>{a[0]=Math.min(a[0],p[0]);a[1]=Math.min(a[1],p[1]);a[2]=Math.max(a[2],p[0]);a[3]=Math.max(a[3],p[1]);});return a;}

// deterministic synthetic elevation (metres) — STAND-IN for a real DEM sample.
// gentle plane + a knoll near one corner so a realistic >10° fringe appears.
function elevAt(xm,ym,W,H){
  const base=14 + 0.012*xm + 0.006*ym;                 // ~0.7–1.2° regional tilt
  const cx=W*0.18,cy=H*0.80,sig=Math.min(W,H)*0.095;   // steeper knoll -> >10° flanks
  const knoll=38*Math.exp(-(((xm-cx)**2+(ym-cy)**2)/(2*sig*sig)));
  const ridge=14*Math.exp(-(((xm-W*0.86)**2)/(2*(W*0.055)**2))); // steeper edge ridge
  return base+knoll+ridge;
}

function analyze(boundary,opts){
  opts=opts||{};const thresh=opts.threshDeg||10, spacing=opts.spacingM||30, interval=opts.intervalM||5;
  const bb=bbox(boundary), midlat=(bb[1]+bb[3])/2, kx=111320*Math.cos(midlat*Math.PI/180), ky=110540;
  const dLon=spacing/kx, dLat=spacing/ky;
  const nx=Math.max(4,Math.ceil((bb[2]-bb[0])/dLon))+1, ny=Math.max(4,Math.ceil((bb[3]-bb[1])/dLat))+1;
  const Wm=(nx-1)*spacing, Hm=(ny-1)*spacing;
  const lon=i=>bb[0]+i*dLon, lat=j=>bb[1]+j*dLat;
  const Z=[]; for(let j=0;j<ny;j++){Z[j]=[];for(let i=0;i<nx;i++)Z[j][i]=elevAt(i*spacing,j*spacing,Wm,Hm);}
  // slope per cell (central differences in metres) + exclusion area inside polygon
  let exclCells=[], inCells=0, slopes=[], eMin=1e9,eMax=-1e9, maxSlope=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const c=[lon(i)+dLon/2,lat(j)+dLat/2];
    if(i<nx-1&&j<ny-1&&pip(c,boundary)){
      const dzdx=(Z[j][Math.min(i+1,nx-1)]-Z[j][i])/spacing;
      const dzdy=(Z[Math.min(j+1,ny-1)][i]-Z[j][i])/spacing;
      const slope=Math.atan(Math.hypot(dzdx,dzdy))*180/Math.PI;
      slopes.push(slope); inCells++; maxSlope=Math.max(maxSlope,slope);
      if(slope>thresh) exclCells.push([[lon(i),lat(j)],[lon(i+1),lat(j)],[lon(i+1),lat(j+1)],[lon(i),lat(j+1)]]);
    }
    const z=Z[j][i]; if(pip([lon(i),lat(j)],boundary)){eMin=Math.min(eMin,z);eMax=Math.max(eMax,z);}
  }
  const cellAc=(spacing*spacing)/ACRE;
  const excludedAc=exclCells.length*cellAc;
  const meanSlope=slopes.length?slopes.reduce((a,b)=>a+b,0)/slopes.length:0;
  // contour lines via marching squares
  const edgeC={0:[0,1],1:[1,2],2:[2,3],3:[3,0]};
  const TBL={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],
             8:[[2,3]],9:[[2,0]],10:[[0,1],[2,3]],11:[[2,1]],12:[[1,3]],13:[[1,0]],14:[[0,3]]};
  const contours=[];
  for(let lv=Math.ceil(eMin/interval)*interval; lv<eMax; lv+=interval){
    const segs=[];
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const P=[[lon(i),lat(j)],[lon(i+1),lat(j)],[lon(i+1),lat(j+1)],[lon(i),lat(j+1)]];
      const zc=[Z[j][i],Z[j][i+1],Z[j+1][i+1],Z[j+1][i]];
      let idx=0; if(zc[0]>lv)idx|=1; if(zc[1]>lv)idx|=2; if(zc[2]>lv)idx|=4; if(zc[3]>lv)idx|=8;
      const pairs=TBL[idx]; if(!pairs)continue;
      const cc=[(lon(i)+lon(i+1))/2,(lat(j)+lat(j+1))/2];
      if(!pip(cc,boundary))continue;
      const interp=e=>{const[a,b]=edgeC[e];const t=(lv-zc[a])/((zc[b]-zc[a])||1e-9);return [P[a][0]+(P[b][0]-P[a][0])*t,P[a][1]+(P[b][1]-P[a][1])*t];};
      pairs.forEach(pr=>segs.push([interp(pr[0]),interp(pr[1])]));
    }
    if(segs.length)contours.push({level:lv,segs});
  }
  return {excludedAc,exclCells,contours,maxSlope,meanSlope,elevMin:isFinite(eMin)?eMin:0,elevMax:isFinite(eMax)?eMax:0,threshDeg:thresh,spacingM:spacing};
}
const API={analyze,pip};
if(typeof module!=='undefined'&&module.exports)module.exports=API; else global.CONTOUR=API;
})(typeof window!=='undefined'?window:globalThis);
