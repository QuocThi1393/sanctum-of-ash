// One-time palette replacement, limited to the Ignis boss room. No per-frame processing.
import {hex} from '../pixelfx/core/color.js';
import {TILE} from './dungeon.js';
const pairs=[['#541317','#1b1920'],['#b56c1b','#3b3542'],['#241316','#22202a'],['#2c171b','#292531'],['#4d1914','#15141c'],['#160a0c','#14111d'],['#3d1e22','#2b2539'],['#662d28','#4c3d59'],['#0d0608','#0c0a10']];
const lut=new Map(pairs.map(([a,b])=>[hex(a)>>>0,hex(b)>>>0]));
export function darkenIgnisRoom(f){if(!f?.bossRoom||((f.floorNum-1)%4)!==2||f.ignisPalette)return;const r=f.bossRoom;for(let y=Math.max(0,(r.y-1)*TILE);y<Math.min(f.h,(r.y+r.h)*TILE);y++)for(let x=Math.max(0,r.x*TILE);x<Math.min(f.w,(r.x+r.w)*TILE);x++){const i=y*f.w+x,c=lut.get(f.pixels[i]);if(c!==undefined)f.pixels[i]=c;}f.ignisPalette=true;}
