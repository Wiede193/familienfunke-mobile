import React,{useEffect,useRef,useState} from 'react';
import {Animated,AppState,Easing,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {seasonalScene} from './SeasonalCalendar.mjs';

const photos={
 winter:[require('./assets/seasons/winter-0.jpg'),require('./assets/seasons/winter-1.jpg'),require('./assets/seasons/winter-2.jpg'),require('./assets/seasons/winter-3.jpg')],
 spring:[require('./assets/seasons/spring-0.jpg'),require('./assets/seasons/spring-1.jpg'),require('./assets/seasons/spring-2.jpg'),require('./assets/seasons/spring-3.jpg')],
 summer:[require('./assets/seasons/summer-0.jpg'),require('./assets/seasons/summer-1.jpg'),require('./assets/seasons/summer-2.jpg'),require('./assets/seasons/summer-3.jpg')],
 autumn:[require('./assets/seasons/autumn-0.jpg'),require('./assets/seasons/autumn-1.jpg'),require('./assets/seasons/autumn-2.jpg'),require('./assets/seasons/autumn-3.jpg')],
};
const preference='familienfunke.seasonal-motion.v1';
const colors={winter:'#FFFFFF',spring:'#FFD1DE',summer:'#FFE29B',autumn:'#FFAD48'};

function Motion({season,source,holiday}){
 const fade=useRef(new Animated.Value(0)).current;
 const drift=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const loops=[[fade,28000],[drift,12000]].map(([value,duration])=>
   Animated.loop(Animated.timing(value,{toValue:1,duration,easing:Easing.linear,useNativeDriver:true,isInteraction:false})));
  loops.forEach(loop=>loop.start());
  return()=>loops.forEach(loop=>loop.stop());
 },[fade,drift]);
 const glow=season==='summer'||holiday==='Silvester'||holiday==='Neujahr';
 const leaf=season==='autumn'||season==='spring';
 return <>
  <Animated.Image source={source} resizeMode="cover" fadeDuration={0} style={[s.photo,{opacity:fade.interpolate({
   inputRange:[0,.43,.5,.93,1],outputRange:[0,0,1,1,0]})}]}/>
  {Array.from({length:season==='winter'?22:10},(_,i)=>{
   const size=leaf?7+i%4:2+i%4;
   const phase=Animated.modulo(Animated.add(Animated.multiply(drift,1+i%2),i*.617),1);
   const shift=phase.interpolate({inputRange:[0,.5,1],outputRange:[-8,10,-8]});
   const fall=phase.interpolate({inputRange:[0,1],outputRange:glow?[40,-40]:[-12,245]});
   return <Animated.View key={i} style={{position:'absolute',top:glow?30+i*15:0,left:(i*37%97)+'%',
    width:size,height:leaf?size*.6:size,borderRadius:size,borderTopLeftRadius:leaf?0:size,
    backgroundColor:glow?colors.summer:colors[season],
    opacity:phase.interpolate({inputRange:[0,.18,.79,1],outputRange:[0,.65,.46,0]}),
    transform:[{translateX:shift},{translateY:fall},{rotate:phase.interpolate({inputRange:[0,1],outputRange:['0deg','280deg']})}]}}/>;
  })}
 </>;
}

export default function SeasonalHero({reduced,scrollY}){
 const [paused,setPaused]=useState(null);
 const [front,setFront]=useState(AppState.currentState==='active');
 const [visible,setVisible]=useState(true);
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{
  let live=true;
  AsyncStorage.getItem(preference).then(v=>{if(live)setPaused(v==='off');}).catch(()=>{if(live)setPaused(true);});
  const sub=AppState.addEventListener('change',state=>setFront(state==='active'));
  const listener=scrollY.addListener(({value})=>setVisible(value<240));
  return()=>{live=false;sub.remove();scrollY.removeListener(listener);};
 },[scrollY]);
 useEffect(()=>{
  if(!front||!visible)return;
  setNow(new Date());
  const timer=setInterval(()=>setNow(new Date()),60000);
  return()=>clearInterval(timer);
 },[front,visible]);
 const {season,label,first,second,holiday}=seasonalScene(now);
 const moving=front&&visible&&!reduced&&paused===false;
 function toggle(){
  setPaused(!paused);
  AsyncStorage.setItem(preference,paused?'on':'off').catch(()=>{});
 }
 return <View style={s.frame}>
  <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
   <Image source={photos[season][first]} style={s.photo} resizeMode="cover" fadeDuration={0}/>
   {moving?<Motion key={season+first+holiday} source={photos[season][second]} season={season} holiday={holiday}/>:null}
  </View>
  <View style={s.badge}><Text style={s.label}>{holiday?'✦  ':''}{label}</Text></View>
  {!reduced&&paused!==null?<Pressable accessibilityRole="button"
   accessibilityLabel={paused?'Bildeffekte einschalten':'Bildeffekte ausschalten'} onPress={toggle}
   style={s.touch}><View style={s.control}>{paused?<View style={s.play}/>:<><View style={s.bar}/><View style={s.bar}/></>}</View></Pressable>:null}
 </View>;
}
const s=StyleSheet.create({
 frame:{width:'100%',maxWidth:440,aspectRatio:1.88,borderRadius:24,overflow:'hidden',backgroundColor:'#423B36',marginBottom:8},
 photo:{position:'absolute',width:'100%',height:'100%'},
 badge:{position:'absolute',bottom:12,left:12,maxWidth:'78%',paddingHorizontal:12,paddingVertical:6,backgroundColor:'rgba(28,26,23,.82)',borderRadius:18},
 label:{color:'#FFF3CE',fontSize:13,fontWeight:'700',letterSpacing:.35},
 touch:{position:'absolute',right:4,top:4,width:48,height:48,alignItems:'center',justifyContent:'center'},
 control:{width:34,height:34,borderRadius:17,backgroundColor:'rgba(28,26,23,.76)',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
 bar:{height:13,width:3,borderRadius:1,backgroundColor:'#FFF'},
 play:{marginLeft:3,borderLeftWidth:11,borderTopWidth:7,borderBottomWidth:7,borderColor:'transparent',borderLeftColor:'#FFF'},
});
