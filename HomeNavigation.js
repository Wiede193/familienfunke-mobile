// Only real, currently navigable areas are advertised. A match opens the actual screen.
export const HOME_ROUTES = [
  {id:'box',title:'Kleidungskiste manuell erfassen',subtitle:'Kleidungsstücke als Entwürfe anlegen und Pakete anbieten',words:'kiste kistenmodus paket kleidungspaket mehrere teile gruppenfoto paketverkauf kleidung sortieren mehrere sachen flohmarktkiste'},
  {id:'sell',title:'Artikel verkaufen',subtitle:'Einzelne Anzeige mit Foto und Beschreibung erstellen',words:'verkaufen inserieren anzeige artikel hochladen einstellen schnellverkauf verkaufsanzeige annoncen neu erstellen'},
  {id:'myListings',title:'Meine Anzeigen',subtitle:'Eigene Angebote, Entwürfe und abgeschlossene Verkäufe ansehen',words:'meine anzeigen meine inserate eigene angebote meine artikel verwalten status bearbeiten entwurf fertig veröffentlicht ausstehende anzeigen'},
  {id:'favorites',title:'Meine Merkliste',subtitle:'Gespeicherte Kinderartikel schnell wiederfinden',words:'merkliste favoriten favoritenliste herz gespeicherte anzeigen gemerkt merken artikel'},
  {id:'market',title:'Familienbasar durchsuchen',subtitle:'Kaufen, tauschen, verschenken und Angebote finden',words:'flohmarkt basar kaufen secondhand suchen artikel finden angebot preis verschenken tauschen merkliste kinderwagen kinderkleidung schuhe bücher spielzeug möbel'},
  {id:'discover',title:'Familien in der Nähe',subtitle:'Andere Familien nach Region und Interessen kennenlernen',words:'familie familien menschen eltern finden kennenlernen kontakte tinder entdecken in der naehe umkreis kennenlernen vernetzen neue freunde person personen umgebung naehe nahe'},
  {id:'map',title:'Familienkarte',subtitle:'Spielplätze und Ausflugsziele auf der Karte entdecken',words:'karte spielplatz spielplaetze ausflug ausflugsziele ort in der naehe parks spielorte spielmoeglichkeiten'},
  {id:'outing',title:'Ausflugsplaner',subtitle:'Ausflug nach Budget, Altersgruppen und Entfernung planen',words:'ausflugsplaner wochenendausflug tagesausflug ausflug planen wochenende planen familienausflug planung unternehmung budget'},
  {id:'decisions',title:'Beschlüsse einfach erklärt',subtitle:'Amtliche Entscheidungen, Gesetzesstand und verständliche Einordnung',words:'politik beschluss beschlüsse bundesregierung kabinett landtag bundestag ministerien entscheidungen gesetze gesetzgebung gesetzesänderung politische neuigkeiten regierung beschlossene gesetze kindergeld familienleistungen'},
  {id:'healthy',title:'Sport & Gesundheit',subtitle:'Sportvereine, Bewegung, Ernährung, Videos und Rad- oder Wanderwege',words:'healthy sport gesundheit gesund sportverein sportvereine sportarten sportangebote fitness regional verein sportvereinssuche kinderturnen kinderschwimmen ernährung ernaehrung essen kochen bewegung videos trainingsvideo radfahren wandern radwege wanderwege inklusion'},
  {id:'guide',title:'Familienwissen & Anträge',subtitle:'Leistungen, Anlaufstellen, Formulare und Fristen',words:'wegweiser ratgeber elterngeld elternzeit kindergeld kinderzuschlag leistung antrag amt behörde formulare fristen schwangerschaft'},
  {id:'tv',title:'Familienfunke TV',subtitle:'Ausgewählte YouTube-Videos für Eltern',words:'youtube video videos fernsehen videokanal familienvideos influencer vorlesen medienerziehung'},
  {id:'play',title:'Familienzeit – Quiz & Spiele',subtitle:'Gemeinsam rätseln und Beschäftigungsideen entdecken',words:'quiz familienquiz rätsel raetsel knobeln spiele spielen familienzeit regen beschäftigung beschaeftigung spielideen wissensfragen sudoku sodoku solitar solitaer solitaire vier gewinnt 4 gewinnt worterratsel woerterraetsel wortratsel wortsuche schach dame damenspiel kreuzwortratsel kreuzwortraetsel kreuzworträtsel bilderpuzzle puzzle'},
  {id:'calendar',title:'Mein Familienkalender',subtitle:'Private Termine, gemerkte Treffen und Ausflüge',words:'kalender familienkalender wochenplan privatausflug eigener privater termin termine planen termin eintragen'},
  {id:'events',title:'Treffen & Veranstaltungen',subtitle:'Gemeinsame Aktivitäten finden und planen',words:'veranstaltung termin treffen event kindergeburtstag ausmachen'},
  {id:'contacts',title:'Kontakte & Nachrichten',subtitle:'Anfragen und private Gespräche verwalten',words:'chat nachricht anschreiben kontakt freundschaft einladung'},
  {id:'profile',title:'Mein Familienprofil',subtitle:'Hobbys, Fotos, Region und Sichtbarkeit anpassen',words:'profil bearbeiten hobby hobbies interessen datenschutz privatsphaere einstellen passwort email code einmalcode anmeldung konto account sichtbarkeit foto einstellungen'},
  {id:'partners',title:'Kitas & Partnerwelt',subtitle:'Kindergärten, Vereine und Kita-Flohmärkte',words:'kita kindergarten einrichtung partner foerderverein verein kitaflohmarkt betreuung'},
  {id:'help',title:'Hilfe & FAQ',subtitle:'Anleitungen zur Bedienung von Familienfunke',words:'hilfe fragen faq problem anleitung app funktioniert fehler support zugang loeschen konto kuendigen'},
  {id:'chat',title:'Private Nachrichten',subtitle:'Bestehende Unterhaltungen öffnen',words:'chat chats unterhaltung unterhaltungen gespräch gespräche postfach'},
  {id:'inbox',title:'Neuigkeiten',subtitle:'Benachrichtigungen ansehen, lesen und löschen',words:'neuigkeiten benachrichtigungszentrale ungelesen hinweise benachrichtigungen löschen'},
  {id:'push',title:'Benachrichtigungseinstellungen',subtitle:'Push-Hinweise für dieses Gerät einstellen',words:'push pushnachrichten benachrichtigungseinstellungen gerätebenachrichtigungen sperrbildschirm ton deaktivieren'},
  {id:'aboutApp',title:'Über Familienfunke',subtitle:'Informationen zur App und ihrem Konzept',words:'über uns familienfunke app informationen konzept'},
  {id:'inclusion',title:'Familien & Inklusion',subtitle:'Informationen zur Teilhabe und zu geplanten Angeboten',words:'inklusion teilhabe barrierefreiheit unterstuetzung'}
];
export const HOME_PAGE_IDS = HOME_ROUTES.map(x=>x.id);
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9äöüß]+/g,' ').trim();
const STOP=new Set(['ich','du','die','der','das','und','oder','ein','eine','mit','zu','wo','wie','kann','können','mochte','moechte','möchte','finde','mir','bitte','auf','in','fur','für','ist','von','meine','meinen','was','finden','suchen','machen','zeigen']);
// Product descriptions should open the marketplace, not the general app FAQ.
export function looksLikeMarketProductQuery(value){
 const n=normalize(value);
 // A selling intent must open the create-ad workflow, not a buyer search.
 if(/\b(verkaufen|inserieren|einstellen|anbieten|verschenken)\b/.test(n))return false;
 const product=/(jeans|hose|jacke|pullover|body|strampler|schuh|kleid|t shirt|shirt|leggings|spielzeug|kinderwagen|kindersitz|buggy|fahrrad|buch|bücher|moebel|möbel)/.test(n);
 const attribute=/(blau|rot|grun|gruen|gelb|schwarz|weiß|weiss|rosa|größe|groesse|gross|grosse|kaufen|suche|suchen|finden|preis|grosse|hundert|\b\d{2,3}\b)/.test(n);
 const standalone=/^(?:kinder|baby)?(?:jeans|hosen?|jacken?|pullover|bodys?|strampler|schuhe?|kleider?|shirts?|leggings|spielzeug|kinderwagen|kindersitz|buggy|fahrrader?|bucher?|moebel|mobel)$/.test(n);
 return product&&(attribute||standalone);
}
// A single search action chooses the local knowledge answer for explicit
// questions, while places and product searches remain navigational.
export function looksLikeKnowledgeQuestion(value){
 const raw=String(value||'').trim();
 const n=normalize(raw);
 if(!n)return false;
 if(/^(wo finde|wo gibt|wo ist|wo sind|welcher spielplatz|welches schwimmbad)\b/.test(n))return false;
 return /^(wie|warum|wieso|weshalb|was ist|was bedeutet|was muss|welche unterlagen|wer hilft|wann muss|wann kann|wie lange|kann ich|darf ich)\b/.test(n)
   ||raw.includes('?');
}
export function findHomeRoutes(value){
 const intent=normalize(value);
 if(/\b(youtube|familienfunke tv|videokanal|familienvideos)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='tv')];
 if(/^(dame|dame spielen|dame spiel)$/.test(intent))return [HOME_ROUTES.find(x=>x.id==='play')];
 if(/\b(quiz|familienquiz|familienzeit|ratsel|raetsel|knobeln|spielideen|sudoku|sodoku|solitar|solitaer|solitaire|worterratsel|woerterraetsel|wortratsel|wortsuche|vier gewinnt|4 gewinnt|schach|damenspiel|kreuzwortratsel|kreuzwortraetsel|bilderpuzzle|puzzle)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='play')];
 if(/\b(kalender|familienkalender|wochenplan)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='calendar')];
 if(/\b(merkliste|favoriten|favoritenliste)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='favorites')];
 if(/\b(meine anzeigen|meine inserate|eigene anzeigen|eigene inserate)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='myListings')];
 if(/^(treffen|veranstaltungen|veranstaltung|events)$/.test(intent))return [HOME_ROUTES.find(x=>x.id==='events')];
 if(/\b(kita|kindergarten|kitaplatz)\b/.test(intent)&&/\b(antrag|anmeldung|formular|frist)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='guide'),HOME_ROUTES.find(x=>x.id==='partners')];
 if(/^(chat|chats|private nachrichten|unterhaltungen)$/.test(intent))return [HOME_ROUTES.find(x=>x.id==='chat')];
 if(/\b(beschlusse|beschluss|regierung|bundestag|landtag|gesetzgebung|gesetzesanderung|kabinett)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='decisions')];
 if(/\b(kindergeld|kinderzuschlag|elterngeld|elternzeit|wohngeld|unterhaltsvorschuss|mutterschaftsgeld)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='guide'),HOME_ROUTES.find(x=>x.id==='decisions')];
 if(/\b(push|pushnachrichten|benachrichtigungseinstellungen|sperrbildschirm)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='push')];
 if(/\b(neuigkeiten|benachrichtigungszentrale|benachrichtigungen|ungelesen)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='inbox')];
 if(/\b(radweg|radwege|radtour|radtouren|wanderweg|wanderwege|wandertour|fahrradwege)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='map'),HOME_ROUTES.find(x=>x.id==='healthy')];
 if(/\b(sport|sportverein|sportvereine|sportangebot|sportangebote|fitness|ernahrung|ernahrungswissen|bewegung|gesundheit|healthy|trainingsvideos|kinderschwimmen|kinderturnen)\b/.test(intent))return [HOME_ROUTES.find(x=>x.id==='healthy')];
 if(looksLikeMarketProductQuery(value))return [HOME_ROUTES.find(x=>x.id==='market')];
 const terms=normalize(value).split(' ').filter(x=>x.length>=2&&!STOP.has(x));
 if(!terms.length)return ['discover','map','market','guide'].map(id=>HOME_ROUTES.find(route=>route.id===id));
 return HOME_ROUTES.map(route=>{
   const full=normalize(route.title+' '+route.subtitle+' '+route.words);
   // Avoid accidental partial-word matches such as "ändern" inside "wandern".
   const tokens=new Set(full.split(' ').filter(Boolean));
   const score=terms.reduce((acc,term)=>{
     if(tokens.has(term))return acc+3;
     if(term.length>=5&&[...tokens].some(word=>word.startsWith(term)))return acc+1;
     return acc;
   },0);
   return {...route,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6);
}
