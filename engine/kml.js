/* Real KML parser + site geometry for the Online Solar Pack.
   Pure functions; works in node (regex-based, no DOM) and the browser.
   Parses boundary + multi-feature ground-conditions KML, projects to metres,
   computes area / perimeter / centroid, classifies features, builds SITEGEO. */
(function(global){
const ACRE=4046.856;

function parseKML(text){
  const out=[];
  let pms=text.match(/<Placemark[\s\S]*?<\/Placemark>/gi);
  const blocks = (pms&&pms.length)?pms:[text];
  for(const b of blocks){
    const nm=(b.match(/<name>([\s\S]*?)<\/name>/i)||[])[1]||'';
    const co=(b.match(/<coordinates>([\s\S]*?)<\/coordinates>/i)||[])[1];
    if(!co) continue;
    const coords=co.trim().split(/\s+/).map(t=>{const p=t.split(',');return [parseFloat(p[0]),parseFloat(p[1])];})
      .filter(p=>!isNaN(p[0])&&!isNaN(p[1]));
    if(coords.length>=3) out.push({name:nm.trim(),coords});
  }
  return out;
}
function projXY(coords){
  const mlat=coords.reduce((s,c)=>s+c[1],0)/coords.length;
  const kx=111320*Math.cos(mlat*Math.PI/180), ky=110540;
  return coords.map(c=>[c[0]*kx,c[1]*ky]);
}
function areaM2(coords){const p=projXY(coords);let a=0;for(let i=0;i<p.length;i++){const j=(i+1)%p.length;a+=p[i][0]*p[j][1]-p[j][0]*p[i][1];}return Math.abs(a/2);}
function perimM(coords){const p=projXY(coords);let d=0;for(let i=0;i<p.length;i++){const j=(i+1)%p.length;d+=Math.hypot(p[j][0]-p[i][0],p[j][1]-p[i][1]);}return d;}
function centroidLL(coords){const a=coords.reduce((s,c)=>[s[0]+c[0],s[1]+c[1]],[0,0]);return [a[0]/coords.length,a[1]/coords.length];}
const acres=m2=>m2/ACRE;

function classify(name){
  const n=(name||'').toLowerCase();
  if(/lake|pond|kolam|water|tasik|takung|reservoir|ex-?min/.test(n)) return 'water';
  if(/house|rumah|build|bangunan|struct|road|jalan|river|sungai|forest|hutan|kubur|cemetery|pylon|powerline|surau|masjid|school|sekolah/.test(n)) return 'exclude';
  if(/soil|tanah|cleared|ground|field|ladang|agri|estate/.test(n)) return 'ground';
  return 'unknown';
}

/* boundaryPMs: placemarks from the site-boundary KML (largest = boundary)
   featurePMs:  placemarks from the ground-conditions KML (may be empty) */
function buildSiteGeo(boundaryPMs, featurePMs, opts){
  opts=opts||{}; const setbackM=opts.setbackM||20, slopePct=opts.slopePct!=null?opts.slopePct:0.08;
  if(!boundaryPMs||!boundaryPMs.length) return null;
  // boundary = largest polygon
  const withA=boundaryPMs.map(p=>({...p,a:areaM2(p.coords)})).sort((x,y)=>y.a-x.a);
  const boundary=withA[0];
  const bAc=acres(boundary.a), per=perimM(boundary.coords), cen=centroidLL(boundary.coords);
  // features: from feature file, else any non-largest polygons in the boundary file
  let feats=(featurePMs&&featurePMs.length)?featurePMs:withA.slice(1);
  feats=feats.map(p=>({name:p.name,coords:p.coords,kind:classify(p.name),ac:acres(areaM2(p.coords))}));
  const waterAc=feats.filter(f=>f.kind==='water').reduce((s,f)=>s+f.ac,0);
  const exclAc=feats.filter(f=>f.kind==='exclude'||f.kind==='unknown').reduce((s,f)=>s+f.ac,0);
  // setback ring (inward 20 m) ~ centroid-scale approximation
  const R=Math.sqrt(boundary.a/Math.PI);
  const insetScale=Math.max(0,1-setbackM/R);
  const setbackAc=bAc*(1-insetScale*insetScale);
  const slopeAc=bAc*slopePct; // no DEM in-browser → assumed % (flagged)
  const groundUsableAc=Math.max(0, bAc - waterAc - exclAc - setbackAc - slopeAc);
  const fpvUsableAc=waterAc*0.90;
  return {boundary:{coords:boundary.coords,name:boundary.name,areaAc:bAc,perimM:per,centroid:cen,insetScale},
    features:feats, water:feats.filter(f=>f.kind==='water'),
    gross:bAc, waterAc, exclAc, setbackAc, slopeAc, slopePct, groundUsableAc, fpvUsableAc, setbackM};
}

const API={parseKML,areaM2,perimM,centroidLL,acres,classify,buildSiteGeo,projXY};
if(typeof module!=='undefined'&&module.exports) module.exports=API; else global.KML=API;
})(typeof window!=='undefined'?window:globalThis);
