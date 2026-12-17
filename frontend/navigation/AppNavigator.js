import React from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import CustomBottomTabBar from '../components/CustomBottomTabBar';
import AnalyticsDashboardScreen from '../screens/AnalyticsDashboardScreen';
import ChatScreen from '../screens/ChatScreen';
import DeviceInfoScreen from '../screens/DeviceInfoScreen';
import DiagnosisScreen from '../screens/DiagnosisScreen';
import ErrorAnalyzerScreen from '../screens/ErrorAnalyzerScreen';
import EvaluationScreen from '../screens/EvaluationScreen';
import HistoryScreen from '../screens/HistoryScreen';
import HomeScreen from '../screens/HomeScreen';
import KnowledgeBaseScreen from '../screens/KnowledgeBaseScreen';
import LoginScreen from '../screens/LoginScreen';
import ProfileScreen from '../screens/ProfileScreen';
import RegisterScreen from '../screens/RegisterScreen';
import SolutionScreen from '../screens/SolutionScreen';
import SplashScreen from '../screens/SplashScreen';
import TroubleshootingProgressScreen from '../screens/TroubleshootingProgressScreen';
import { COLORS } from '../utils/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const AppNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: COLORS.violet,
    background: COLORS.bgPrimary,
    card: COLORS.bgElevated,
    text: COLORS.text,
    border: COLORS.border,
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomBottomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="ChatTab" component={ChatScreen} options={{ title: 'AI Chat' }} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer theme={AppNavTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: COLORS.bgPrimary },
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="Solution" component={SolutionScreen} />
        <Stack.Screen name="Diagnosis" component={DiagnosisScreen} />
        <Stack.Screen name="DeviceInfo" component={DeviceInfoScreen} />
        <Stack.Screen name="ErrorAnalyzer" component={ErrorAnalyzerScreen} />
        <Stack.Screen
          name="TroubleshootingProgress"
          component={TroubleshootingProgressScreen}
        />
        <Stack.Screen name="KnowledgeBase" component={KnowledgeBaseScreen} />
        <Stack.Screen name="AnalyticsDashboard" component={AnalyticsDashboardScreen} />
        <Stack.Screen name="Evaluation" component={EvaluationScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
