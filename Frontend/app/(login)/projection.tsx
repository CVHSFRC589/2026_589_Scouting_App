import React from "react";
import { View, Text, StyleSheet } from "react-native";
import BackButton from "@/app/backButton";


const Projection = () => {

  return (
    <View style={styles.container}>
      <View style={styles.titleContainer}>
      <BackButton buttonName="Home Page" />
        <Text style={styles.title}>Projections</Text>
      </View>

      <View style={styles.rowContainer}>
        
        <View style={styles.column}>

          <Text style={styles.subtitle2}>99%</Text>

          <Text style={styles.subtitleBlue}>00000</Text>

          <Text style={styles.subtitleBlue}>00000</Text>

          <Text style={styles.subtitleBlue}>00000</Text>
        </View>

        <View style={styles.column}>

          <Text style={styles.subtitle2}>99%</Text>

          <Text style={styles.subtitleRed}>00000</Text>

          <Text style={styles.subtitleRed}>00000</Text>

          <Text style={styles.subtitleRed}>00000</Text>

        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 25,
    paddingTop: 20,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 10,
  },
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  rowContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  column: {
    flex: 1,
  },
  subtitleBlue: {
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginBottom: 5,
    color: "#0071BC",
  },
  subtitleRed: {
    fontFamily: "InterBold",
    fontSize: 30,
    textAlign: "left",
    marginBottom: 5,
    color: "#BF1414",
  },
  subtitle2: {
    fontFamily: "InterBold",
    fontSize: 40,
    textAlign: "left",
    marginBottom: 5,
    color: "#949494",
  },
  text: {
    fontFamily: "InterBold",
    fontSize: 18,
    textAlign: "left",
    color: "#fff",
  },
  textBlue: {
    fontFamily: "InterBold",
    fontSize: 18,
    marginBottom: 10,
    textAlign: "left",
    color: "#0071BC",
  },
});

export default Projection;