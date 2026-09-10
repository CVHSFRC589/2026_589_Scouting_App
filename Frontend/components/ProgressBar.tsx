import React from "react";
import { View, Text, StyleSheet } from "react-native";

interface ProgressBarProps {
  currentStep: "Pre" | "Auto" | "Tele" | "Post";
}

const steps = ["Pre", "Auto", "Tele", "Post"];

const ProgressBar: React.FC<ProgressBarProps> = ({ currentStep }) => {
  const currentIndex = steps.indexOf(currentStep);

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Scouting progress"
      accessibilityValue={{ min: 1, max: steps.length, now: currentIndex + 1, text: currentStep }}
    >
      {steps.map((step, index) => {
        const isActive = step === currentStep;
        const isCompleted = index <= currentIndex;

        return (
          <View key={step} style={styles.stepContainer}>
            {index !== 0 && (
              <View
                style={[styles.line, isCompleted && styles.activeLine]}
              />
            )}

            <View style={[styles.circle, isCompleted && styles.completedCircle, isActive && styles.activeCircle]} />

            <Text style={[styles.label, isCompleted && styles.completedLabel, isActive && styles.activeLabel]}>
              {step}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    alignSelf: "center",
  },
  stepContainer: {
    flexDirection: "column",
    alignItems: "center",
    position: "relative",
    flex: 1,
  },
  line: {
    position: "absolute",
    height: 2,
    backgroundColor: "#ccc",
    width: "100%",
    top: 7,
    left: "-50%",
    zIndex: -1,
  },
  activeLine: {
    backgroundColor: "#000000",
  },
  circle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#ccc",
  },
  completedCircle: {
    backgroundColor: "#000000", 
  },
  activeCircle: {
    backgroundColor: "#000000",
  },
  label: {
    marginTop: 5,
    fontSize: 12,
    color: "#ccc",
  },
  completedLabel: {
    color: "#000000", 
  },
  activeLabel: {
    fontWeight: "bold",
    color: "#000000", 
  },
});

export default ProgressBar;
