import React from 'react';
import { AppRegistry, StyleSheet, Text, View } from 'react-native';
import colors from './constants/colors';

function StartupDiagnostic() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Android startup diagnostic</Text>
      <Text style={styles.body}>
        Agar yeh screen nazar aa rahi hai, React Native ka basic Android runtime start ho gaya.
      </Text>
      <Text style={styles.note}>
        Yeh temporary test APK hai. Is mein OG Landmark ke normal screens nahi hain.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 24,
    backgroundColor: colors.light.marketplaceCanvas,
  },
  title: {
    color: colors.light.marketplaceNavy,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 18,
  },
  body: {
    color: colors.light.marketplaceNavy,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 20,
  },
  note: {
    color: colors.light.marketplaceMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});

AppRegistry.registerComponent('main', () => StartupDiagnostic);
