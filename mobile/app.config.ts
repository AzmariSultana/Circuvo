import type { ExpoConfig } from "expo/config";

const PAPER = "#F5F4EE";

const config: ExpoConfig = {
  name: "Circuvo",
  slug: "circuvo",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "circuvo",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: "com.circuvo.app",
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: "Circuvo uses the camera to photograph waste for pickup requests.",
      NSPhotoLibraryUsageDescription: "Circuvo lets you attach photos of your waste to pickup requests.",
      NSLocationWhenInUseUsageDescription:
        "Circuvo uses your location to set the pickup address and to share collector progress.",
    },
  },
  android: {
    package: "com.circuvo.app",
    adaptiveIcon: {
      backgroundColor: PAPER,
      foregroundImage: "./assets/images/adaptive-icon.png",
    },
    permissions: ["CAMERA", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"],
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: "single",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-font",
    [
      "expo-splash-screen",
      {
        backgroundColor: PAPER,
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        dark: { backgroundColor: "#0B1512" },
      },
    ],
    [
      "expo-image-picker",
      { photosPermission: "Circuvo lets you attach photos of your waste to pickup requests." },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Circuvo uses your location to set the pickup address and to share collector progress.",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
