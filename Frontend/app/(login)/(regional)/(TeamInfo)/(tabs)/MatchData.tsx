import React, { useRef, useState } from "react";
import {
  View,
  ScrollView,
  Image,
  Text,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Animated,
  PanResponder,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { useFonts } from "expo-font";
import BackButton from "@/app/backButton";
import {
  LineChart,
  BarChart,
  PieChart,
  ProgressChart,
  ContributionGraph,
  StackedBarChart,
} from "react-native-chart-kit";

const matchData = () => {
  const router = useRouter();
  // options = team
  // secondOptions = match
  // I love our variable names :)
  // So specific and descriptive

  const valueRef = useRef(50);
  const min = 0;
  const max = 100;
  const screenWidth = Dimensions.get("window").width; // Defined here
  const trackPadding = 20; // Keep the padding as before
  const trackWidth = screenWidth * 0.8;
  const tickCount = 5;
  const tickSpacing = screenWidth / tickCount; // Use full screen width for tick spacing

  const options = ["Qualification Matches"]; // MUST ONLY BE NUMBERS, OR BAD STUFF HAPPENS
  const pan = useRef(new Animated.Value(0)).current;
  const tickPositions = [tickSpacing];
  const selectedTick = 1; // Change this to 0, 1, or 2 to move the thumb

  const [fontLoaded] = useFonts({
    Koulen: require("../../../../../assets/fonts/Koulen-Regular.ttf"),
    InterBold: require("../../../../../assets/fonts/Inter_18pt-Bold.ttf"),
    InterExtraBold: require("../../../../../assets/fonts/Inter_18pt-ExtraBold.ttf"),
  });

  const [robot, setRobot] = useState<Robot | null>(null);
  const [isDropdownVisible, setDropdownVisible] = useState(false);
  const [selectedValue, setSelectedValue] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filteredOptions, setFilteredOptions] = useState(options);

  const toggleDropdown = () => {
    setDropdownVisible(!isDropdownVisible);
    setSearchQuery("");
    setFilteredOptions(options);
  };

  const toggleLegend = (index: number) => {
    // Prevent toggling off the last active item
    const activeCount = activeLegend.filter((active) => active).length;
    if (activeCount === 1 && activeLegend[index]) {
      return;
    }

    const newActiveLegend = [...activeLegend];
    newActiveLegend[index] = !newActiveLegend[index];
    setActiveLegend(newActiveLegend);
  };

  if (!fontLoaded) {
    return (
      <View>
        <Text>Loading...</Text>
      </View>
    );
  }

  const legend = [
    { label: "Total Fuel Scored", color: "#FFA500" },
    { label: "Total Fuel Passed", color: "#FFD700" },
  ];

  const [activeLegend, setActiveLegend] = useState([
    true,
    true,
    true,
    true,
    true,
    true,
  ]); // All legend items active by default

  return (
    <ScrollView>
      <View style={styles.container}>
        <BackButton buttonName="Home Page" />
        <Text style={styles.title}>QUALIFICATION DATA</Text>
        <Text style={styles.teamnumber}>99999</Text>
        <Text style={styles.miniSubtitle}>Match Number: 80</Text>

        <View style={{ position: "relative" }}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={toggleDropdown}
          >
            <View style={styles.dropdownContent}>
              <Text style={styles.dropdownButtonText}>
                {selectedValue || "Select Competition"}
              </Text>
              <Text style={styles.dropdownArrow}>
                {isDropdownVisible ? "∧" : "∨"}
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
                data={options.filter((option) =>
                  option.toLowerCase().includes(searchQuery.toLowerCase())
                )}
                keyExtractor={(item: string, index: number) =>
                  index.toString()
                }
                renderItem={({ item }: { item: string }) => (
                  <TouchableOpacity
                    style={styles.option}
                    onPress={async () => {
                      await handleSelect(item);
                    }}
                  >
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

        <Text style={styles.subtitle}>Starting Position</Text>
        <Text style={styles.subtitle}>Climb: </Text>
        <Text style={styles.subtitle}>Driver Rating: </Text>

        <Text style={styles.subtitle}>Quick Tags</Text>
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

        <View style={styles.container} />
        <Text style={styles.subtitle}>Comments</Text>
        <View style={styles.input} />
      </View>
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
    backgroundColor: "#00BCF0",
  },
  track: {
    width: "100%",
    height: 7,
    borderRadius: 5,
    backgroundColor: "#d3d3d3",
    position: "relative",
  },
  quickTagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickTagContainer: {
    width: "50%",
    alignItems: "center",
  },
  quickTagBox: {
    width: "95%",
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
  title: {
    fontFamily: "Koulen",
    fontSize: 40,
    textAlign: "left",
  },
  subtitle: {
    fontFamily: "Koulen",
    fontSize: 36,
    color: "#0071BC",
    textAlign: "left",
    marginTop: 10,
    marginBottom: 10,
  },
  teamnumber: {
    fontFamily: "Koulen",
    fontSize: 36,
    color: "black",
    textAlign: "left",
    marginTop: -30,
  },
  miniSubtitle: {
    fontFamily: "InterBold",
    fontSize: 20,
    color: "#000",
    justifyContent: "center",
    marginTop: 10,
  },
  input: {
    width: "100%",
    height: 45,
    borderColor: "gray",
    borderWidth: 1,
    marginLeft: 6,
    textAlign: "left",
    marginBottom: 10,
    marginTop: 3,
    borderRadius: 8,
  },
  dropdownButton: {
    height: 45,
    width: "100%",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: "#fff",
  },
  dropdownContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dropdownArrow: {
    fontSize: 18,
    color: "#000",
  },
  dropdownButtonText: {
    fontSize: 14,
    color: "#000",
  },
  dropdownContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 100,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    maxHeight: 200,
    top: "100%",
  },
  searchInput: {
    height: 40,
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
    paddingHorizontal: 10,
    fontSize: 16,
    backgroundColor: "#f8f8f8",
  },
  option: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  optionText: {
    fontSize: 14,
    color: "#333",
  },
  noResultsText: {
    textAlign: "center",
    padding: 15,
    fontSize: 16,
    color: "#999",
  },
  drating: {
    fontSize: 30,
    fontFamily: "InterBold",
  },
});

export default matchData;
