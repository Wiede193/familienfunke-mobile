// Local civil time. No location, account data or server clock required.
function isEasterWeekend(date){
  // Gregorian computus (Meeus/Jones/Butcher). Compare calendar days across DST.
  const y=date.getFullYear(),a=y%19,b=Math.floor(y/100),c=y%100;
  const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
  const h=(19*a+b-Math.floor(b/4)-g+15)%30;
  const l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7;
  const m=Math.floor((a+11*h+22*l)/451),v=h+l-7*m+114;
  const sunday=Date.UTC(y,Math.floor(v/31)-1,v%31+1);
  const days=(Date.UTC(y,date.getMonth(),date.getDate())-sunday)/86400000;
  return days>=-2&&days<=1;
}

export function seasonalScene(date){
  const month=date.getMonth()+1,day=date.getDate(),hour=date.getHours();
  const season=['winter','spring','summer','autumn'][Math.floor(month%12/3)];
  const holiday=month===12&&day<=26?'Weihnachtszeit':
    month===12&&day===31?'Silvester':month===1&&day===1?'Neujahr':
    month===10&&day>=28?'Halloween':season==='spring'&&isEasterWeekend(date)?'Ostern':'';
  const label=holiday||{winter:'Winterzeit',spring:'Frühling',summer:'Sommerzeit',autumn:'Herbstzeit'}[season];
  // Avoid Christmas trees in February and carved pumpkins in September.
  let first=hour<5||hour>=18?3:hour<11?0:hour<14?1:2;
  const festive=holiday==='Weihnachtszeit'||holiday==='Halloween';
  const last=!festive&&(season==='winter'||season==='autumn')?2:3;
  first=Math.min(first,last);
  const second=first===3?2:first===2&&festive?3:first===0?1:first===1?2:1;
  return {season,label,first,second,holiday};
}
