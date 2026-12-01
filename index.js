import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerRootComponent } from 'expo';
import App from './App';
import AppRecoveryBoundary from './AppRecoveryBoundary';
function Root(){return <SafeAreaProvider><AppRecoveryBoundary><App/></AppRecoveryBoundary></SafeAreaProvider>;}
registerRootComponent(Root);
