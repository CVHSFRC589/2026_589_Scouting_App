import React, { useRef, useState } from "react";
import { View, ScrollView, Image, Text, Pressable, StyleSheet, TouchableOpacity, TextInput, FlatList, Animated, PanResponder, Dimensions } from "react-native";
import { useRouter } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import {
  LineChart,
  BarChart,
  PieChart,
  ProgressChart,
  ContributionGraph,
  StackedBarChart
} from "react-native-chart-kit";

const qualData = () => {
  const router = useRouter();
    // options = team
    // secondOptions = match
    // I love our variable names :)
    // So specific and descriptive
    
    const valueRef = useRef(50);
    const min = 0;
    const max = 100;
    const screenWidth = Dimensions.get('window').width;  // Defined here
    const trackPadding = 20; // Keep the padding as before
    const trackWidth = screenWidth * 0.8;
    const tickCount = 5;
    const tickSpacing = screenWidth / (tickCount); // Use full screen width for tick spacing
    
    const options = ['Qualification Matches', 'L1 Coral', 'L2 Coral', 'L3 Coral', 'L4 Coral', 'All Coral', 'Removed Algae', 'Processed Algae', 'All Algae', 'Can add more in code']; // MUST ONLY BE NUMBERS, OR BAD STUFF HAPPENS
    const pan = useRef(new Animated.Value(0)).current;
    const tickPositions = [tickSpacing];
    const selectedTick = 1; // Change this to 0, 1, or 2 to move the thumb

    const panResponder = PanResponder.create({
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (e, gestureState) => {
            let newX = gestureState.dx + pan._value;
            if (newX < 0) newX = 0;
            if (newX > trackWidth - 20) newX = trackWidth - 20; // Clamp thumb to track width minus thumb width
        
            const nearestTick = Math.round(newX / tickSpacing) * tickSpacing;
            Animated.timing(pan, {
                toValue: nearestTick,
                duration: 80,
                useNativeDriver: false,
            }).start();
        
            valueRef.current = Math.round((nearestTick / trackWidth) * (max - min) + min);
        },
        onPanResponderRelease: () => {
            const nearestTick = Math.round(pan._value / tickSpacing) * tickSpacing;
            Animated.spring(pan, {
                toValue: nearestTick,
                useNativeDriver: false,
            }).start();
            valueRef.current = Math.round((nearestTick / screenWidth) * (max - min) + min);
        },
    });
    
    // Ensure ticks are placed correctly inside the track
    const renderTicks = () => {
        return Array.from({ length: tickCount }).map((_, index) => {
            return (
                <View
                    key={index}
                    style={[ 
                        styles.tick,
                        { 
                            left: `${(index / (tickCount - 1)) * 100}%`, // Position ticks as a percentage of track width
                        },
                    ]}
                />
            );
        });
    };
    
    var selectedTeam: number | null = null;

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });
  const handleSelect = (value: number) => {
    selectedTeam = value;
    setSelectedValue(value);
    setDropdownVisible(false);
};
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim() === '') {
        setFilteredOptions(options);
    } else {
        const filtered = options.filter((option) =>
            option.toLowerCase().includes(query.toLowerCase())
        );
        setFilteredOptions(filtered);
    }
};

  const [robot, setRobot] = useState<Robot | null>(null);
  const [isDropdownVisible, setDropdownVisible] = useState(false);
    const [selectedValue, setSelectedValue] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filteredOptions, setFilteredOptions] = useState(options);

    const toggleDropdown = () => {
        setDropdownVisible(!isDropdownVisible);
        setSearchQuery('');
        setFilteredOptions(options);
    };
  
  if (!fontLoaded) {
    return (
      <View>
        <Text>Loading...</Text>
      </View>
    );
  }
//[50, 10, 20, 10, 14, 12],
  const legend = [
    { label: "Processed: 50 - 43%", color: "#10942b" },
    { label: "Removed: 10 - 9%", color: "#0cad85" },
    { label: "L1: 20 - 17%", color: "#00bcf0" },
    { label: "L2: 10 - 9%", color: "#0f7bd4" },
    { label: "L3: 14 - 12%", color: "#124eb5" },
    { label: "L4: 12 - 10%", color: "#0e159c" },

  ];

  const data = [
    {
      name: "Deep Climb",
      population: 20,
      color: "#0f3eab",
      legendFontColor: "#7F7F7F",
      legendFontSize: 15
    },
    {
      name: "Shallow Climb",
      population: 30,
      color: "#076ddb",
      legendFontColor: "#7F7F7F",
      legendFontSize: 15
    },
    {
      name: "Park",
      population: 10,
      color: "#029ef2",
      legendFontColor: "#7F7F7F",
      legendFontSize: 15
    },
    {
      name: "N/A",
      population: 10,
      color: "#00bcf0",
      legendFontColor: "#7F7F7F",
      legendFontSize: 15
    },
   
  ];

  const [activeLegend, setActiveLegend] = useState([true, true, true, true, true, true]); // All legend items active by default

  // Original chart data
  const originalData = [
    [50, 10, 20, 10, 14, 12],
    [50, 10, 20, 10, 14, 12],
    [50, 10, 20, 10, 14, 12],
    [50, 10, 20, 10, 14, 12],
  ];

  // Filter chart data based on activeLegend
  const filteredData = originalData.map((stack) =>
    stack.map((value, index) => (activeLegend[index] ? value : 0))
  );

  return(
    <ScrollView>
        <View style={styles.container}>
        <BackButton buttonName="Home Page" />
            <Text style={styles.title}>QUALIFICATION DATA</Text>
            <Text style={styles.teamnumber}>99999</Text> 
            <Text style={styles.miniSubtitle}>Match Number: 80</Text>
            
             <View style={{ position: 'relative' }}>
                            <TouchableOpacity style={styles.dropdownButton} onPress={toggleDropdown}>
                                <View style={styles.dropdownContent}>
                                    <Text style={styles.dropdownButtonText}>
                                        {selectedValue || 'Select Competition'}
                                    </Text>
                                    <Text style={styles.dropdownArrow}>
                                        {isDropdownVisible ? '∧' : '∨'}
                                    </Text>
                                </View>
                            </TouchableOpacity>


            {isDropdownVisible && (
                                <View style={styles.dropdownContainer}>
                                    <TextInput
                                        style={styles.searchInput}
                                        placeholder="Search..."
                                        value={searchQuery}
                                        onChangeText={(text: string) => setSearchQuery(text)}
                                    />
                                    <FlatList
                                        data={options.filter(option => 
                                            option.toLowerCase().includes(searchQuery.toLowerCase())
                                        )}
                                        keyExtractor={(item: string, index: number) => index.toString()}
                                        renderItem={({ item }: { item: string }) => (
                                            <TouchableOpacity style={styles.option} onPress={async () => {
                                                await handleSelect(item)
                                            }}>
                                                <Text style={styles.optionText}>{item}</Text>
                                            </TouchableOpacity>
                                        )}
                                        ListEmptyComponent={() => (
                                            <Text style={styles.noResultsText}>No results found</Text>
                                        )}
                                    />
                                </View>
                            )}
                            </View>
        <Text style={styles.subtitle}>Graph</Text> 
          
<View style={styles.chartContainer}>
  {/* Bar Chart */}
  <StackedBarChart
    data={{
      data: filteredData,
      barColors: legend.map((item) => item.color),
    }}
    width={Dimensions.get("window").width-200} // Adjust width to fit
    height={400}
    chartConfig={{
      backgroundGradientFrom: "#f0f0f0",
      backgroundGradientTo: "#f0f0f0",
      decimalPlaces: 1,
      color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
      labelColor: (opacity = 1) => `rgba(0,0,0,0)`,
      style: { borderRadius: 20 },
    }}
    style={{ marginVertical: 8, borderRadius: 16 }}
    barPercentage={1.5}
    
  />

  {/* Legend */}
  <View style={styles.legendContainer}>
  {legend.map((item, index) => (
    <TouchableOpacity
      key={index}
      style={styles.legendItem}
      onPress={() => {
        // Toggle legend item
        const updatedLegend = [...activeLegend];
        updatedLegend[index] = !updatedLegend[index];
        setActiveLegend(updatedLegend);
      }}
    >
      <View
        style={[
          styles.legendCircle,
          {
            backgroundColor: activeLegend[index]
              ? item.color
              : "transparent", // Hollow circle for deselected
            borderColor: item.color,
            borderWidth: 2,
          },
        ]}
      />
      <Text style={styles.legendText}>{item.label}</Text>
    </TouchableOpacity>
  ))}
  <View style={styles.legendItem}>
        <Text style={styles.legendText}>Total Interactions: 116</Text>
    </View>
</View>
</View>



        {/* <View style={styles.box}></View> */}
        {/* <View style = {styles.container}></View> */}
        <Text style={styles.subtitle}>Starting Position</Text>
        <View style={styles.sliderContainer}>
            <View style={[styles.track, { width: trackWidth }]}>
                {renderTicks()}
                {tickPositions.map((position, index) => (
                    <View
                        key={index}
                        style={[
                            styles.thumb,
                            { transform: [{ translateX: position }] },
                        ]}
                    />
                ))}
            </View>
        </View>

        <View style={styles.rowContainer}>
            <Text style={[styles.text, { flex: 1, textAlign: 'left' }]}>Opposite</Text>
            <Text style={[styles.text, { flex: 1, textAlign: 'right' }]}>Processor</Text>
        </View>
        <View style = {styles.container}></View>

        <View style = {styles.rowContainer}>
            <Text style={styles.subtitle}>Climb: </Text> 
            <Text style={styles.miniSubtitle}>Deep Climb</Text>
        </View>
        <View style = {styles.rowContainer}>
            <Text style={styles.subtitle}>Driver Rating: </Text> 
            <Text style={styles.miniSubtitle}>09/10</Text>
        </View>
            {/* <View style = {styles.rowContainer}> */}
            {/* Don't want to implement this today. A tomorrow problem */}
            <View style = {styles.miniContainer}></View>
                <Text style={styles.subtitle}>Quick Tags</Text> 
                {/* Need to know how these will work... is it based on a boolean? */}
                <View style={styles.quickTagsContainer}>
                    <View style={styles.quickTagContainer}>
                        <View style={styles.quickTagBox}>
                            <Text style={styles.quickTagText}>Disabled - 00</Text>
                        </View>
                        <View style={styles.quickTagBox}>
                            <Text style={styles.quickTagText}>No Show - 00</Text>
                        </View>
                    </View>
                    <View style={styles.quickTagContainer}>
                        <View style={styles.quickTagBox}>
                            <Text style={styles.quickTagText}>Defense - 00</Text>
                        </View>
                        <View style={styles.quickTagBox}>
                            <Text style={styles.quickTagText}>Malfunction - 00</Text>
                        </View>
                    </View>
            </View>
            <View style = {styles.container}></View>
                <Text style={styles.subtitle}>Comments</Text>
                    <View
                        style={styles.input}>
                    </View>
            </View>
            {/* </View> */}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "flex-start",
        padding: 25,
      },
      miniContainer: {
        flex: 1,
        justifyContent: "flex-start",
        padding: 15,
      },
      circle: {
        width: 130,
        height: 130,
        borderRadius: 100,
        backgroundColor: '#00BCF0',
      },
      track: {
        width: '100%', 
        height: 7,
        borderRadius: 5,
        backgroundColor: "#d3d3d3",
        position: "relative",
    },
    quickTagsContainer: {
        flexDirection: "row",
        flexWrap: "wrap", // This allows the 2x2 layout for Pressable boxes
        justifyContent: "space-between",
      },
      quickTagContainer: {
        width: "50%",
        alignItems: "center",
      },
      quickTagBox: {
        width: '95%',
        height: 35,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0071BC",
        borderRadius: 10,
        marginBottom: 5,
      },
      quickTagText: {
        fontFamily: "InterBold",
        fontSize: 14,
        color: "#F5FAFA",
      },
      chartContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        marginLeft: "-22%",
        marginBottom: "-15%",
      },
      
      legendContainer: {
        flexDirection: "column",
        alignItems: "flex-start",
        paddingLeft: 30, // Adds spacing from the chart
        marginTop: "-17%",
      },
      
      legendItem: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: "10%",
      },
      
      legendCircle: {
        width: 15,
        height: 15,
        borderRadius: 7.5,
        marginRight: 8,
      },
      
      legendText: {
        fontSize: 17,
        color: "#7F7F7F",
      },
    sliderContainer: {
        position: "relative",
        alignItems: "center",
        marginTop: 20,
        marginBottom: 10,
    },
    tick: {
        width: 2,
        height: 6.5,
        position: "absolute",
        backgroundColor: "#000000",
    },
    thumb: {
        width: 20,
        height: 20,
        backgroundColor: "#0071BC",
        borderRadius: 10,
        position: "absolute",
        top: -7.5,
        left: -7, // Center thumb on the track
    },
      miniCircle:{
        width: 20,
        height: 20,
        borderRadius: 100,
        backgroundColor: '#00BCF0',
      },
      contentContainer: {
        // padding: 25,
        justifyContent: "center",
        alignItems: "center",
        flexGrow: 1,
      },
      titleContainer: {
        flexDirection: "row",
        alignItems: "center",
      },
      title: {
        fontFamily: "Koulen",
        fontSize: 40,
        textAlign: "left",
        // marginTop: 10,
      },
      subtitle: {
        fontFamily: 'Koulen',
        fontSize: 36,
        color: '#0071BC',
        textAlign: "left",
        marginTop: 10,
      },
      teamnumber: {
        fontFamily: 'Koulen',
        fontSize: 36,
        color: 'black',
        textAlign: "left",
        marginTop:-30,
      },
      miniSubtitle: {
        fontFamily: 'InterBold',
        fontSize: 20,
        color: '#000',
        justifyContent: 'center',
        marginTop: 10,        
    },
      text: {
        fontFamily: 'InterBold',
        fontSize: 20,
        color: '#0071BC',
        marginLeft: 10,
      },
      rowContainer: {
        flexDirection: 'row', 
        justifyContent: 'flex-start', 
        alignItems: 'center', 
      },
      textWithBoxContainer: {
        flexDirection: "row", 
        alignItems: "center",
      },
      AlgaeContainer: {
        width: 55,
        height: 55,
        marginTop: 5,
      },
      roundedBox: {
        backgroundColor: "#0071BC", 
        borderRadius: 8, 
        width: 70, 
        height: 70,
        alignItems: "center", 
        justifyContent: "center", 
        marginTop: 10,
      },
      StairsContainer: {
        width: 55,
        height: 55,
        marginTop: 4,
      },
      CoralContainer: {
        width: 55,
        height: 55,
        marginTop: 4,
      },
      VisionaryContainer: {
        width: 55,
        height: 55,
        marginTop: 2,
      },
      DriveTrainContainer: {
        width: 55,
        height: 55,
        marginTop: 1,
      },
      IntakeContainer: {
        width: 55,
        height: 55,
        marginTop: 1,
      },
      smallBox: {
        width: 90,
        height: 40,
        backgroundColor: '#00BCF0', 
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 8,
        padding: 10,
      },
      textinABox: {
        fontFamily: 'Inter',
        fontSize: 20,
        color: '#00000',
      },
      CoralinABox: {
        fontFamily: 'Inter',
        fontSize: 20,
        color: '#00000',
      },
      Coralbox: {
        width: 45,
        height: 40,
        backgroundColor: '#00BCF0', 
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 8,
        padding: 10,
        marginHorizontal:2,
      },
      textsmall: {
        fontFamily: 'Inter',
        fontSize: 20,
        color: '#00000',
        marginLeft: 10,
      },
      input: {
        width: '100%',
        height: 45,
        borderColor: 'gray',
        borderWidth: 1,
        marginLeft: 6,
        textAlign: 'left',
        marginBottom: 10,
        marginTop: 3,
        borderRadius: 8,
      },
      textComment: {
        fontFamily: "InterBold",
        fontSize: 16,
        textAlign: "center",
        color: "#000000",
      },
      Commenttext:{
        fontFamily: "InterBold",
        fontSize: 16,
        color: "#0071BC",
        marginTop: 15,
        textAlign: 'left',
        marginLeft: 5,
      },
      box: {
        width: '100%', 
        height: 70, 
        // backgroundColor: '#949494', 
        justifyContent: 'center', 
        alignItems: 'center', 
        borderWidth: 4,
        borderColor: '#0071bc',
        borderRadius: 10,
      },
      dropdownButton: {
        height: 45,
        width: '100%',
        justifyContent: 'center',
        // marginBottom: 15,
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        paddingHorizontal: 10,
        backgroundColor: '#fff',
    },
    dropdownContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dropdownArrow: {
        fontSize: 18,
        color: '#000',
    },
    dropdownButtonText: {
        fontSize: 14,
        color: '#000',
    },
    dropdownContainer: {
        position: 'absolute',
        left: 0,
        right: 0,
        zIndex: 100,
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        backgroundColor: '#fff',
        maxHeight: 200,
        top: '100%',
        // width: '100%',
        // marginBottom: 10,
        
        // marginTop: -16,
        // overflow: 'hidden',
    },
    searchInput: {
        height: 40,
        borderBottomWidth: 1,
        borderBottomColor: '#ccc',
        paddingHorizontal: 10,
        fontSize: 16,
        backgroundColor: '#f8f8f8',
    },
    option: {
        padding: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    optionText: {
        fontSize: 14,
        color: '#333',
    },
    noResultsText: {
        textAlign: 'center',
        padding: 15,
        fontSize: 16,
        color: '#999',
    },
    drating:{
      fontSize: 30,
      fontFamily: 'InterBold'
    },
    });

export default qualData;