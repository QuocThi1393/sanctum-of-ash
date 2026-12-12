// .19 Progression & Rewards — per hero, single equipped title.
export const TITLES=Object.freeze({
 honesty:Object.freeze({name:"The Reward for Honesty",description:"Phần thưởng của lòng trung thực",unlock:"Trả Búa vàng cho Thợ Rèn",hpPct:5,mpPct:5,forgeDiscount:true}),
 greed:Object.freeze({name:"Price of Greed",description:"Cái giá của lòng tham",unlock:"Bán Búa vàng và mua danh hiệu từ Thương Nhân",hpPct:5,mpPct:5}),
 // Story titles (Lời Kể Bên Tàn Lửa)
 listener:Object.freeze({name:"Người Nghe Chuyện",description:"Đọc hết nhật ký của Garrick",unlock:"Nhặt đủ 4 trang nhật ký của Garrick",critPct:3}),
 hired:Object.freeze({name:"Lưỡi Kiếm Thuê",description:"Giữ đúng hợp đồng",unlock:"Kết thúc: giữ hợp đồng",atkPct:6}),
 oathbreaker:Object.freeze({name:"Kẻ Xé Khế Ước",description:"Không giao ấn",unlock:"Kết thúc: xé hợp đồng",hpPct:5,defPct:5}),
 gate:Object.freeze({name:"Người Mở Cổng",description:"Hạ con chó canh cổng địa ngục",unlock:"Hoàn thành nhiệm vụ hạ Ma Khẩu (phase 5)",spdPct:4}),
 souls:Object.freeze({name:"Người Đưa Linh Hồn Về",description:"Hạ Mephisto ở Ác Mộng",unlock:"Hạ Mephisto ở độ khó Ác Mộng",hpPct:4,mpPct:4,atkPct:3})
});
export const POTION_PRICE=200,POTION_RECOVERY=.4;
export function expAward(exp,difficulty){return Math.max(1,Math.round(exp*(difficulty==="hell"?1.25:.5)));}
export function expRequired(l){return Math.round(50*Math.pow(1.42,Math.min(l,12)-1)*Math.pow(1.25,Math.min(Math.max(l-12,0),12))*Math.pow(1.2,Math.max(l-24,0)));}
export function reconcileProgress(p,max){if(p.level>=max){p.exp=0;return;}p.nextExp=expRequired(p.level);while(p.exp>=p.nextExp&&p.level<max){p.exp-=p.nextExp;p.level++;p.statPoints=(p.statPoints||0)+3;p.skillPoints=(p.skillPoints||0)+1;p.nextExp=expRequired(p.level);}if(p.level>=max)p.exp=0;}
const known=id=>typeof id==="string"&&Object.prototype.hasOwnProperty.call(TITLES,id);
export function normalizeTitles(p){const had=p.activeTitle!==undefined;const ids=Array.isArray(p.unlockedTitles)?p.unlockedTitles.filter(id=>typeof id==="string"):[];if(p.quest==="returned")ids.push("honesty");if(p.greed)ids.push("greed");p.unlockedTitles=[...new Set(ids)];if(!had)p.activeTitle=p.unlockedTitles.find(known)||null;else if(p.activeTitle!==null&&(!known(p.activeTitle)||!p.unlockedTitles.includes(p.activeTitle)))p.activeTitle=null;}
export function ownsTitle(p,id){return !!p&&known(id)&&Array.isArray(p.unlockedTitles)&&p.unlockedTitles.includes(id);}
export function activeTitle(p){return ownsTitle(p,p?.activeTitle)?TITLES[p.activeTitle]:null;}
export function grantTitle(p,id){if(!known(id))return false;normalizeTitles(p);if(!ownsTitle(p,id))p.unlockedTitles.push(id);if(!activeTitle(p))p.activeTitle=id;return true;}
export function selectTitle(p,id){if(!p||(id!==null&&!ownsTitle(p,id)))return false;p.activeTitle=id;return true;}
export function titleBuff(p){const t=activeTitle(p);return {hp:1+(t?.hpPct||0)/100,mp:1+(t?.mpPct||0)/100,atk:1+(t?.atkPct||0)/100,def:1+(t?.defPct||0)/100,spd:1+(t?.spdPct||0)/100,crit:t?.critPct||0,forgeDiscount:!!t?.forgeDiscount};}
export function clampResources(p,st){p.hp=Math.min(p.hp,st.maxHp);p.mp=Math.min(p.mp,st.maxMp);}
