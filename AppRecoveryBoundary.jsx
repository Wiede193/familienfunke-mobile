import React from 'react';
import {View,Text,Pressable,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {FAMILY_COLORS as C} from './FamilyTheme';

// Render/lifecycle failure only. Never transmit or display exception text,
// stack traces, account identifiers, photo paths or user-entered content.
export default class AppRecoveryBoundary extends React.Component {
 state={failed:false,attempt:0};
 static getDerivedStateFromError(){return {failed:true};}
 retry=()=>this.setState(s=>({failed:false,attempt:s.attempt+1}));
 render(){
  if(!this.state.failed)return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
  return <SafeAreaView style={styles.page}><View style={styles.card}>
   <Text accessibilityRole="header" style={styles.title}>Familienfunke konnte nicht geladen werden</Text>
   <Text style={styles.body}>Ein unerwarteter Fehler ist aufgetreten. Bereits gespeicherte Inhalte bleiben auf dem Server. Noch nicht gespeicherte Eingaben können verloren sein.</Text>
   <Text style={styles.body}>Prüfe nach dem Neustart zuerst den aktuellen Stand, bevor du Nachrichten oder Anzeigen erneut abschickst.</Text>
   <Pressable accessibilityRole="button" onPress={this.retry} style={styles.button}><Text style={styles.buttonText}>App-Ansicht neu starten</Text></Pressable>
   <Text style={styles.body}>Falls der Fehler wieder auftritt, schließe die App vollständig und öffne sie erneut. Fehlercode: FF-UI-01.</Text>
  </View></SafeAreaView>;
 }
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:C.bg,justifyContent:'center',padding:20},card:{backgroundColor:C.white,borderRadius:18,padding:22,gap:16},title:{fontSize:23,fontWeight:'800',color:C.ink},body:{fontSize:16,lineHeight:24,color:C.ink},button:{backgroundColor:C.accentDark,minHeight:52,borderRadius:12,padding:14,alignItems:'center',justifyContent:'center'},buttonText:{color:C.white,fontSize:16,fontWeight:'700',textAlign:'center'}});
