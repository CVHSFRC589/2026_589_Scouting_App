import { Stack } from "expo-router";
import { ScoutingReportProvider } from './_ScoutingReportContext';
import React from "react";

const RootLayout = () => {
    return (
        <ScoutingReportProvider>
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
        </ScoutingReportProvider>
    )
}

export default RootLayout;
