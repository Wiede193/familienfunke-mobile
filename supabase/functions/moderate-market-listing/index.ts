// Retired single-photo legacy moderation route. Never approve or alter an advert here.
Deno.serve(()=>Response.json({error:"Dieser Prüfdienst ist veraltet. Bitte die aktuelle App verwenden."},{status:410,headers:{"Cache-Control":"no-store"}}));
