import { router } from "expo-router";
import { Pressable, Image, StyleSheet } from "react-native";
import React from "react";

type backButtonProps = {
    //providing image source isn't working, and its unnecessary since we only want one image for the back button. 
    buttonName: string;
  };
  
const BackButton = (props: backButtonProps) => {

return (
    <Pressable 
            style={styles.backButton}
            onPress={() => router.back()}
            >
            <Image style = {styles.backButtonIcon} source={require('./../assets/images/back_arrow.png')} />
            </Pressable>
)
};

const styles = StyleSheet.create({
backButton: {
    borderRadius: 4,
    borderColor: 'white',
    width: 20,
    height: 20,
    marginBottom: 15,
    marginTop: 25,
},
backButtonIcon: {
    width: 20,
    height: 20,
}
});

export default BackButton;