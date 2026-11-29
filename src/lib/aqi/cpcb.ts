export type CPCBResult={value:number|null;category:string|null;reason?:string};
type Band={lo:number;hi:number;aqiLo:number;aqiHi:number};
const BANDS={
 pm10:[[0,50,0,50],[51,100,51,100],[101,250,101,200],[251,350,201,300],[351,430,301,400],[431,Infinity,401,500]],
 pm2_5:[[0,30,0,50],[31,60,51,100],[61,90,101,200],[91,120,201,300],[121,250,301,400],[251,Infinity,401,500]],
 no2:[[0,40,0,50],[41,80,51,100],[81,180,101,200],[181,280,201,300],[281,400,301,400],[401,Infinity,401,500]],
 o3:[[0,50,0,50],[51,100,51,100],[101,168,101,200],[169,208,201,300],[209,748,301,400],[749,Infinity,401,500]],
 co:[[0,1,0,50],[1.1,2,51,100],[2.1,10,101,200],[10.1,17,201,300],[17.1,34,301,400],[34.1,Infinity,401,500]],
 so2:[[0,40,0,50],[41,80,51,100],[81,380,101,200],[381,800,201,300],[801,1600,301,400],[1601,Infinity,401,500]],
 nh3:[[0,200,0,50],[201,400,51,100],[401,800,101,200],[801,1200,201,300],[1201,1800,301,400],[1801,Infinity,401,500]]
} as const;
function subIndex(value:number,bands:readonly (readonly [number,number,number,number])[]):number|null{for(const [lo,hi,a,b] of bands){if(value>=lo&&value<=hi){if(!Number.isFinite(hi))return a;return ((b-a)/(hi-lo))*(value-lo)+a}}return null}
export function cpcbCategory(aqi:number){if(aqi<=50)return"Good";if(aqi<=100)return"Satisfactory";if(aqi<=200)return"Moderate";if(aqi<=300)return"Poor";if(aqi<=400)return"Very Poor";return"Severe"}
export function cpcbCoUgM3ToMgM3(value:number){return value/1000}
export function computeCpcb(values:Partial<Record<keyof typeof BANDS,number[]>>):CPCBResult{
 const means:Partial<Record<keyof typeof BANDS,number>>={};
 for(const key of Object.keys(BANDS) as (keyof typeof BANDS)[]){const arr=(values[key]??[]).filter(Number.isFinite);const needs24=["pm10","pm2_5","no2","so2","nh3"].includes(key);if(needs24){if(arr.length>=16)means[key]=arr.reduce((a,b)=>a+b,0)/arr.length}else if(arr.length)means[key]=Math.max(...arr)}
 const keys=Object.keys(means) as (keyof typeof BANDS)[];if(keys.length<3||!(means.pm2_5!==undefined||means.pm10!==undefined))return{value:null,category:null,reason:"At least 3 pollutants including PM2.5 or PM10 are required; 24h pollutants need at least 16 valid hours."};
 const indexes=keys.map(k=>subIndex(means[k]!,BANDS[k])).filter((x):x is number=>x!==null);if(!indexes.length)return{value:null,category:null,reason:"No pollutant sub-index could be computed."};const value=Math.round(Math.max(...indexes));return{value,category:cpcbCategory(value)};
}
