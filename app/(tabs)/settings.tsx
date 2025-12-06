import { BlurView } from "expo-blur";
import React, { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

export default function Settings() {
  const [isFahrenheit, setIsFahrenheit] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  return (
    <View style={styles.container}>

      <Text style={styles.title}>Settings</Text>

      <BlurView intensity={50} tint="dark" style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Use Fahrenheit (°F)</Text>
          <Switch
            value={isFahrenheit}
            onValueChange={setIsFahrenheit}
            thumbColor="#fff"
          />
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Dark Mode</Text>
          <Switch
            value={darkMode}
            onValueChange={setDarkMode}
            thumbColor="#fff"
          />
        </View>
      </BlurView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 70,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 20,
  },
  card: {
    padding: 15,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  label: {
    fontSize: 16,
    color: "#fff",
  },
});
