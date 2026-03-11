import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from "expo-router";
import { Pressable, Image, StyleSheet } from "react-native";
import React from "react";

type Data = {
    key: string,
    value: number,
}
type backButtonProps = {
    //providing image source isn't working, and its unnecessary since we only want one image for the back button. 
    buttonName: string;
    datas: Data[];
    isHome: string,
    comment: string,
  };
  
const saveStreage = async (key: string, value: number) => {
    const saveDatasString = JSON.stringify(value);
    try {
        await AsyncStorage.setItem(key, saveDatasString);
    }
    catch(error) {
        console.log(error);
    }
}

const saveStreageForComment = async (key: string, value: string) => {
    try {
        await AsyncStorage.setItem(key, value);
    }
    catch(error) {
        console.log(error);
    }
}

const BackButton2 = (props: backButtonProps) => {

return (
    <Pressable 
            style={styles.backButton}
            onPress={() => {
                router.back()
                if(props.isHome === "!true")
                    for(const dt of props.datas)
                        saveStreage(dt.key, dt.value);
                else
                {
                    
                }
                saveStreageForComment('cm', props.comment);
            }}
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

export default BackButton2;