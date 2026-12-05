import proof from './tactics-hair-source-colors.json' with {type:'json'};

export const CUSTOM_HAIR_DYES=Object.freeze([
  [9,'Blue-Black'],[10,'Ash Silver'],[11,'Deep Teal'],[12,'Ember Red'],[13,'Midnight Violet'],
].map(Object.freeze));
// RGB ramps are original Ragna Tactics colours, not original-client palettes.
const ramps={
  9:[[6,8,16],[36,62,96],[112,167,225]],
  10:[[12,14,22],[160,166,180],[252,252,255]],
  11:[[4,20,19],[22,126,108],[109,237,197]],
  12:[[23,4,11],[184,55,35],[255,178,99]],
  13:[[12,7,31],[101,47,165],[213,133,249]],
};

// RRGGBBAA, same integer implementation for field sprites and Tavern palette tables.
export function transformHairRgba(rgba,dye) {
  if(!Number.isInteger(dye)||!Object.hasOwn(ramps,dye)||!(rgba&255))return rgba>>>0;
  const shade=(54*(rgba>>>24)+183*(rgba>>>16&255)+19*(rgba>>>8&255))>>>8;
  const ramp=ramps[dye],index=shade>=128?1:0,step=shade-(index?128:0),div=index?127:128;
  const c=i=>Math.floor((ramp[index][i]*(div-step)+ramp[index+1][i]*step+(div>>>1))/div);
  return ((c(0)<<24)|(c(1)<<16)|(c(2)<<8)|(rgba&255))>>>0;
}

function parseCustomHair(id) {
  const match=/^hair-([mf])-(\d+)-(\d+)(?::\d+)?$/.exec(id);
  if(!match)return null;
  const [,sex,style,text]=match,dye=Number(text);
  if(!Object.hasOwn(ramps,dye))return null;
  const colors=proof.shades[sex]?.[style];
  return colors?{sex,style,dye,colors}:null;
}
export function nativeHairSourceId(id) {
  const v=parseCustomHair(id);
  return v?'hair-'+v.sex+'-'+v.style+'-'+v.colors[0]:id;
}
export const customDyesForHair=(sex,style)=>proof.shades[sex]?.[style]?CUSTOM_HAIR_DYES.map(row=>row[0]):[];

const paletteCache=new Map();
export function customHairPalette(id) {
  const v=parseCustomHair(id);
  if(!v)return null;
  const key=v.sex+':'+v.style+':'+v.dye;
  if(!paletteCache.has(key)){
    const colors=new Map(),flat=v.colors[1];
    for(let i=0;i<flat.length;i+=2)colors.set(flat[i],transformHairRgba((flat[i+1]<<8)|255,v.dye)>>>8);
    paletteCache.set(key,colors);
  }
  return paletteCache.get(key);
}
export function recolourHairPixels(pixels,palette) {
  for(let i=0;i<pixels.length;i+=4){
    if(!pixels[i+3])continue;
    const to=palette.get((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
    if(to===undefined)continue;
    pixels[i]=to>>>16;pixels[i+1]=to>>>8&255;pixels[i+2]=to&255;
  }
}
