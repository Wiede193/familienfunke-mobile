// These handlers submit one item (possibly with several images).
export function singleModeration(response){
 const rows=response?.results;
 if(!Array.isArray(rows)||rows.length!==1||typeof rows[0]?.flagged!=='boolean')return null;
 return rows[0];
}

export function consistentMarketDecision(answer){
 const ordinary=['ordinary_item','toy','plush_toy','pet_accessory'];
 if(answer?.decision==='review')return true;
 if(answer?.decision==='allow')return ordinary.includes(answer.category);
 return answer?.decision==='block'&&answer.category!=='unclear'&&!ordinary.includes(answer.category);
}
