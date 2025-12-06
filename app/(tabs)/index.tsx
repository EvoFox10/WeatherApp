import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import LottieView from "lottie-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Image,
  Keyboard,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";


const API_KEY = "a9a0b3a0a909b1df9a9f428f878a84df";

type WeatherData = any;
type ForecastItem = {
  date: string;
  temp: number;
  icon: string;
  desc: string;
};

export default function Index() {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<ForecastItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastMode, setLastMode] = useState<"city" | "location" | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Animate weather card on change
  useEffect(() => {
    if (weather) {
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [weather]);

  // Helpers to build URLs
  function buildCurrentUrl(params: { city?: string; lat?: number; lon?: number }) {
    const base = "https://api.openweathermap.org/data/2.5/weather";
    const common = `&units=metric&appid=${API_KEY}`;
    if (params.city) {
      return `${base}?q=${encodeURIComponent(params.city.trim())}${common}`;
    }
    return `${base}?lat=${params.lat}&lon=${params.lon}${common}`;
  }

  function buildForecastUrl(params: { city?: string; lat?: number; lon?: number }) {
    const base = "https://api.openweathermap.org/data/2.5/forecast";
    const common = `&units=metric&appid=${API_KEY}`;
    if (params.city) {
      return `${base}?q=${encodeURIComponent(params.city.trim())}${common}`;
    }
    return `${base}?lat=${params.lat}&lon=${params.lon}${common}`;
  }

  async function fetchWeatherAndForecastByCity() {
    if (!city.trim()) {
      Alert.alert("Please enter a city");
      return;
    }
    await fetchWeatherAndForecast({ city: city.trim() });
    setLastMode("city");
  }

  async function fetchWeatherAndForecastByLocation() {
    if (Platform.OS === "web") {
      Alert.alert("Location not supported", "Location works best on a device.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      Keyboard.dismiss();

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLoading(false);
        Alert.alert("Permission denied", "Enable location permission to use this feature.");
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      await fetchWeatherAndForecast({ lat: loc.coords.latitude, lon: loc.coords.longitude });
      setLastMode("location");
    } catch (e: any) {
      console.log(e);
      setError("Could not get location");
      setLoading(false);
    }
  }

  async function fetchWeatherAndForecast(params: { city?: string; lat?: number; lon?: number }) {
    if (!API_KEY || API_KEY === "YOUR_API_KEY_HERE") {
      Alert.alert("Missing API key", "Set your OpenWeatherMap key in index.tsx");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setWeather(null);
      setForecast([]);
      Keyboard.dismiss();

      const [currentRes, forecastRes] = await Promise.all([
        fetch(buildCurrentUrl(params)),
        fetch(buildForecastUrl(params)),
      ]);

      const currentText = await currentRes.text();
      const forecastText = await forecastRes.text();

      const currentJson = JSON.parse(currentText);
      const forecastJson = JSON.parse(forecastText);

      if (!currentRes.ok) {
        const message = currentJson?.message || `Error ${currentRes.status}`;
        throw new Error(message);
      }
      if (!forecastRes.ok) {
        const message = forecastJson?.message || `Error ${forecastRes.status}`;
        throw new Error(message);
      }

      setWeather(currentJson);
      setForecast(buildDailyForecast(forecastJson));
    } catch (e: any) {
      console.log(e);
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // Turn 3-hour forecast list into simple daily cards
  function buildDailyForecast(raw: any): ForecastItem[] {
    if (!raw || !raw.list) return [];
    const byDate: Record<string, { temps: number[]; icon: string; desc: string }> = {};

    raw.list.forEach((item: any) => {
      const dateStr = item.dt_txt.split(" ")[0]; // "2025-11-28 12:00:00" -> "2025-11-28"
      if (!byDate[dateStr]) {
        byDate[dateStr] = {
          temps: [],
          icon: item.weather[0].icon,
          desc: item.weather[0].description,
        };
      }
      byDate[dateStr].temps.push(item.main.temp);
    });

    const dates = Object.keys(byDate).slice(0, 5); // first 5 days
    return dates.map((d) => {
      const day = byDate[d];
      const avg =
        day.temps.reduce((sum, t) => sum + t, 0) / Math.max(day.temps.length, 1);
      return {
        date: d,
        temp: Math.round(avg),
        icon: day.icon,
        desc: day.desc,
      };
    });
  }

  function onRefresh() {
    if (!lastMode) return;
    setRefreshing(true);
    if (lastMode === "city" && city.trim()) {
      fetchWeatherAndForecast({ city: city.trim() });
    } else if (lastMode === "location") {
      fetchWeatherAndForecastByLocation();
    } else {
      setRefreshing(false);
    }
  }

  function getMainIconName(): keyof typeof MaterialCommunityIcons.glyphMap {
    if (!weather) return "cloud-outline";
    const main = weather.weather[0].main?.toLowerCase();
    if (main.includes("cloud")) return "weather-cloudy";
    if (main.includes("rain")) return "weather-rainy";
    if (main.includes("clear")) return "weather-sunny";
    if (main.includes("snow")) return "weather-snowy";
    if (main.includes("thunder")) return "weather-lightning";
    if (main.includes("drizzle")) return "weather-partly-rainy";
    return "weather-partly-cloudy";
  }


    function renderCurrentWeather() {
    if (!weather) return null;
  
    const temp = Math.round(weather.main.temp);
    const desc = weather.weather[0].description;
    const name = weather.name;
    const country = weather.sys.country;
    const feels = Math.round(weather.main.feels_like);
    const humidity = weather.main.humidity;
    const wind = Math.round(weather.wind.speed);
  
    const iconCode = weather.weather[0].icon;
    const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;
  
    return (
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [
            {
              translateY: fadeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0],
              }),
            },
          ],
        }}
      >
        <BlurView intensity={70} tint="dark" style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.city}>
                {name}, {country}
              </Text>
              <Text style={styles.desc}>{desc}</Text>
            </View>
            <MaterialCommunityIcons
              name={getMainIconName()}
              size={40}
              color="#fff"
            />
          </View>
  
          <View style={styles.tempRow}>
            <Image source={{ uri: iconUrl }} style={styles.mainIcon} />
            <Text style={styles.temp}>{temp}°C</Text>
          </View>
  
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Feels like</Text>
              <Text style={styles.metaValue}>{feels}°C</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Humidity</Text>
              <Text style={styles.metaValue}>{humidity}%</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Wind</Text>
              <Text style={styles.metaValue}>{wind} m/s</Text>
            </View>
          </View>
        </BlurView>
      </Animated.View>
    );
  }
  

  function getBackgroundForWeather(weather: any) {
    if (!weather) return ["#1f2933", "#0f172a"]; // default

    const main = weather.weather[0].main.toLowerCase();

    if (main.includes("clear")) return ["#4facfe", "#00f2fe"];       // blue sky
    if (main.includes("cloud")) return ["#757f9a", "#d7dde8"];      // cloudy grey
    if (main.includes("rain")) return ["#5f72bd", "#9b23ea"];       // rainy purple/blue
    if (main.includes("snow")) return ["#83a4d4", "#b6fbff"];       // snowy light
    if (main.includes("thunder")) return ["#373b44", "#4286f4"];    // stormy
    if (main.includes("drizzle")) return ["#89f7fe", "#66a6ff"];    // drizzle

    return ["#1f2933", "#0f172a"]; // fallback
  }

  function renderForecastItem({ item }: { item: ForecastItem }) {
    const iconUrl = `https://openweathermap.org/img/wn/${item.icon}@2x.png`;
    const dateObj = new Date(item.date);
    const label = dateObj.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  
    return (
      <BlurView intensity={60} tint="dark" style={styles.forecastCard}>
        <Text style={styles.forecastDate}>{label}</Text>
        <Image source={{ uri: iconUrl }} style={styles.forecastIcon} />
        <Text style={styles.forecastTemp}>{item.temp}°C</Text>
        <Text style={styles.forecastDesc}>{item.desc}</Text>
      </BlurView>
    );
  }
  



  function renderSkeleton() {
    return (
      <View style={[styles.card, { opacity: 0.8 }]}>
        {/* City + description placeholder */}
        <View style={{ marginBottom: 16 }}>
          <View
            style={{
              height: 18,
              width: 140,
              backgroundColor: "#1f2937",
              borderRadius: 6,
              marginBottom: 8,
            }}
          />
          <View
            style={{
              height: 14,
              width: 100,
              backgroundColor: "#111827",
              borderRadius: 6,
            }}
          />
        </View>
  
        {/* Icon + temp row */}
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
          <View
            style={{
              width: 80,
              height: 80,
              borderRadius: 20,
              backgroundColor: "#111827",
              marginRight: 16,
            }}
          />
          <View
            style={{
              height: 36,
              width: 80,
              backgroundColor: "#1f2937",
              borderRadius: 8,
            }}
          />
        </View>
  
        {/* Meta row placeholders */}
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ flex: 1, marginRight: i !== 3 ? 8 : 0 }}>
              <View
                style={{
                  height: 12,
                  width: "70%",
                  backgroundColor: "#111827",
                  borderRadius: 6,
                  marginBottom: 6,
                }}
              />
              <View
                style={{
                  height: 16,
                  width: "60%",
                  backgroundColor: "#1f2937",
                  borderRadius: 6,
                }}
              />
            </View>
          ))}
        </View>
      </View>
    );
  }



  function shouldShowSunnyAnimation(weather: WeatherData | null) {
    if (!weather) return false;
  
    const main = weather.weather?.[0]?.main?.toLowerCase() ?? "";
    const desc = weather.weather?.[0]?.description?.toLowerCase() ?? "";
    const text = main + " " + desc;
  
    // show animation only if it’s clear / mostly clear
    return text.includes("clear");
  }

  function getAnimationForWeather(weather: WeatherData | null) {
    if (!weather) return null;
  
    const main = weather.weather?.[0]?.main?.toLowerCase() ?? "";
    const desc = weather.weather?.[0]?.description?.toLowerCase() ?? "";
    const text = main + " " + desc;


  
  
    if (text.includes("clear")) {
      return require("../../assets/animations/sunny.json");
    }
  
    // 🌧 rain / drizzle / thunder
    if (
      text.includes("rain") ||
      text.includes("drizzle") ||
      text.includes("thunder") ||
      text.includes("storm") ||
      text.includes("mist")
    ) {
      return require("../../assets/animations/rainy.json"); // or "Rainy.json" if you didn't rename
    }
  
    // ☁ clouds / overcast
    if (
      text.includes("cloud") ||
      text.includes("overcast") ||
      text.includes("haze")
    ) {
      return require("../../assets/animations/cloudy.json");
    }
  
    // default: no animation
    return null;
  }
  
  
  const animationSource = getAnimationForWeather(weather);

  



  return (
    <LinearGradient
      colors={getBackgroundForWeather(weather)}
      style={{ flex: 1 }}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
    <View style={{ flex: 1 }}>
  {animationSource && (
    <LottieView
      source={animationSource}
      autoPlay
      loop
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
      }}
    />
  )}

  <ScrollView
    contentContainerStyle={styles.scrollContent}
    refreshControl={
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        tintColor="#fff"
      />
    }
    keyboardShouldPersistTaps="handled"
  >
    {/* rest of your content */}

          <View style={styles.container}>
           {/* HEADER */}
<View style={styles.headerRow}>
  <View>
    <Text style={styles.appTitle}>Weather Pro</Text>
    <Text style={styles.subtitle}>Your smart weather companion</Text>
  </View>
  <MaterialCommunityIcons
    name="weather-partly-cloudy"
    size={32}
    color="#e5e7eb"
  />
</View>

{/* GLASS SEARCH BAR + BUTTONS */}
<BlurView intensity={40} tint="dark" style={styles.searchCard}>

  <View style={styles.searchInputRow}>
    <MaterialCommunityIcons
      name="magnify"
      size={20}
      color="#9ca3af"
      style={{ marginRight: 8 }}
    />

    <TextInput
      style={styles.searchInput}
      placeholder="Search city (e.g. London)"
      placeholderTextColor="#9ca3af"
      value={city}
      onChangeText={setCity}
      returnKeyType="search"
      onSubmitEditing={fetchWeatherAndForecastByCity}
    />
  </View>

  <View style={styles.buttonRow}>
    <TouchableOpacity
      style={styles.primaryButton}
      onPress={fetchWeatherAndForecastByCity}
    >
      <Text style={styles.buttonText}>Search</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.secondaryButton}
      onPress={fetchWeatherAndForecastByLocation}
    >
      <MaterialCommunityIcons
        name="crosshairs-gps"
        size={18}
        color="#e5e7eb"
      />
      <Text style={styles.secondaryButtonText}>Use location</Text>
    </TouchableOpacity>
  </View>

</BlurView>


  
            {loading && renderSkeleton()}
            {!!error && <Text style={styles.error}>{error}</Text>}
  
            {renderCurrentWeather()}
  
            {forecast.length > 0 && (
              <View style={styles.forecastSection}>
                <Text style={styles.sectionTitle}>5-Day Forecast</Text>
  
                <FlatList
                  data={forecast}
                  keyExtractor={(item) => item.date}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  renderItem={renderForecastItem}
                  contentContainerStyle={{ paddingVertical: 8 }}
                />
              </View>
            )}
  
            {!loading && !weather && !error && (
              <Text style={styles.emptyText}>
                Try searching for a city or use your location to see the weather.
              </Text>
            )}
          </View>
        </ScrollView>
      </View>
    </LinearGradient>
  );
  }
  

  

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 40,
  },
  container: {
    flex: 1,
    paddingTop: 70,
    paddingHorizontal: 20,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#f9fafb",
    letterSpacing: 1,
  },
  
  subtitle: {
    fontSize: 13,
    color: "#9ca3af",
    marginTop: 4,
  },
  
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  
  searchCard: {
    borderRadius: 24,
    overflow: "hidden",
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.08)", // matches your glass cards
  },

  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999, // pill
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.12)",
    marginBottom: 12,
  },

  searchInput: {
  flex: 1,
  color: "#fff",
  fontSize: 15,
  paddingVertical: 4,
  },
  
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999, // nice pill
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(15,23,42,0.9)",
    marginBottom: 10,
  },
  
  
  input: {
    flex: 1,
    color: "#f9fafb",
    fontSize: 14,
    paddingVertical: 4,
  },
  
  
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10, // if gap doesn't work in your RN version, remove and add marginRight to primaryButton
  },
  

  inputRow: {
    marginBottom: 10,
  },
  
  input: {
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: "#e5e7eb",
    borderWidth: 1,
    borderColor: "#374151",
  },

  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563eb",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    gap: 6,
    flex: 1,
    justifyContent: "center",
  },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#4b5563",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  buttonText: {
    color: "#f9fafb",
    fontWeight: "600",
  },
  secondaryButtonText: {
    color: "#e5e7eb",
    fontSize: 13,
  },
  error: {
    marginTop: 12,
    color: "#fecaca",
  },
  card: {
    borderRadius: 24,
    overflow: "hidden",   // 👈 important!
    padding: 20,
    marginTop: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  city: {
    fontSize: 20,
    fontWeight: "700",
    color: "#f9fafb",
  },
  desc: {
    fontSize: 14,
    color: "#cbd5f5",
    textTransform: "capitalize",
  },
  tempRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },
  mainIcon: {
    width: 90,
    height: 90,
    marginRight: 10,
  },
  temp: {
    fontSize: 48,
    fontWeight: "800",
    color: "#f9fafb",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    color: "#9ca3af",
    fontSize: 12,
  },
  metaValue: {
    color: "#e5e7eb",
    fontWeight: "600",
    marginTop: 2,
  },
  forecastSection: {
    marginTop: 26,
  },
  sectionTitle: {
    color: "#e5e7eb",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
  },
  forecastCard: {
    borderRadius: 20,
    overflow: "hidden",    // 🔥 makes the blur respect rounded corners
    padding: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.08)", // translucent layer
    width: 110,             // optional — helps make cards consistent
    alignItems: "center",
  },
  forecastDate: {
    color: "#e5e7eb",
    fontSize: 12,
    marginBottom: 4,
  },
  forecastIcon: {
    width: 50,
    height: 50,
  },
  forecastTemp: {
    color: "#f9fafb",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 4,
  },
  forecastDesc: {
    color: "#9ca3af",
    fontSize: 11,
    textAlign: "center",
    textTransform: "capitalize",
    marginTop: 2,
  },
  emptyText: {
    marginTop: 30,
    color: "#9ca3af",
    textAlign: "center",
  },
});
