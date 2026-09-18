import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useState } from "react";
import { Image, Pressable, StyleSheet } from "react-native";

interface DraftValue {
  key: string;
  value: number;
}

interface BackButtonProps {
  buttonName: string;
  datas?: DraftValue[];
  saveDraft?: boolean;
  comment?: string;
}

export default function BackButton({
  buttonName,
  datas,
  saveDraft = false,
  comment,
}: BackButtonProps) {
  const [isSaving, setIsSaving] = useState(false);

  const handlePress = async () => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      const entries: [string, string][] = [];

      if (saveDraft && datas) {
        entries.push(...datas.map(({ key, value }) => [key, JSON.stringify(value)] as [string, string]));
      }
      if (comment !== undefined) {
        entries.push(["cm", comment]);
      }

      if (entries.length > 0) {
        await AsyncStorage.multiSet(entries);
      }
    } catch (error) {
      console.error("Unable to save the scouting draft before navigating back:", error);
    } finally {
      setIsSaving(false);
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(login)/home");
      }
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={buttonName}
      disabled={isSaving}
      hitSlop={12}
      onPress={handlePress}
      style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
    >
      <Image
        accessibilityIgnoresInvertColors
        source={require("../assets/images/back_arrow.png")}
        style={styles.backButtonIcon}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: "center",
    borderRadius: 4,
    height: 44,
    justifyContent: "center",
    marginBottom: 3,
    marginLeft: -12,
    marginTop: 33,
    width: 44,
  },
  pressed: {
    opacity: 0.6,
  },
  backButtonIcon: {
    height: 20,
    width: 20,
  },
});
