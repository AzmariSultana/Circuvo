import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Small persisted preferences. SecureStore has no web implementation, so the web
 * preview falls back to localStorage.
 */
export async function getPreference(key: string): Promise<string | null> {
  if (Platform.OS === "web") return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

export async function setPreference(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}
