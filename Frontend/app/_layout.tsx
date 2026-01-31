import { Stack } from "expo-router";
import { ScoutingReportProvider } from './_ScoutingReportContext';
import React from "react";
import { AuthProvider } from "../contexts/AuthContext";

const RootLayout = () => {
    return (
        <ScoutingReportProvider>
            <AuthProvider>
                <Stack screenOptions = {{headerShown: false, contentStyle:{
            },
            }}>
                <Stack.Screen
                    name = "index"
                    options = {{
                        headerShown: false,
                        headerTitle: "Welcome Page"
                    }}
                />
            </Stack>
            </AuthProvider>
            
        </ScoutingReportProvider>
    )
}

export default RootLayout;
