import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { CadivMark } from "../src/components/ui/CadivMark";
import { useAuth } from "../src/contexts/AuthContext";
import {
  fetchServerConfig,
  setCredentials,
  setServerUrl,
} from "../src/lib/api";
import { colors, fonts, radius, spacing } from "../src/lib/theme";

const { width: SCREEN_W } = Dimensions.get("window");

type Status = "idle" | "checking" | "success" | "error";

export default function ConnectScreen() {
  const { login } = useAuth();
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Entrance animations
  const brandOpacity = useSharedValue(0);
  const brandY = useSharedValue(20);
  const formOpacity = useSharedValue(0);
  const formY = useSharedValue(16);
  const lineWidth = useSharedValue(0);
  const footerOpacity = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    brandOpacity.value = withDelay(
      200,
      withTiming(1, { duration: 600, easing: ease }),
    );
    brandY.value = withDelay(
      200,
      withTiming(0, { duration: 600, easing: ease }),
    );
    lineWidth.value = withDelay(
      600,
      withTiming(SCREEN_W * 0.2, { duration: 800, easing: ease }),
    );
    formOpacity.value = withDelay(
      800,
      withTiming(1, { duration: 500, easing: ease }),
    );
    formY.value = withDelay(
      800,
      withTiming(0, { duration: 500, easing: ease }),
    );
    footerOpacity.value = withDelay(
      1100,
      withTiming(1, { duration: 400, easing: ease }),
    );
  }, []);

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandOpacity.value,
    transform: [{ translateY: brandY.value }],
  }));
  const lineStyle = useAnimatedStyle(() => ({ width: lineWidth.value }));
  const formStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateY: formY.value }],
  }));
  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  function clearError() {
    if (status === "error") setStatus("idle");
    setErrorMsg("");
  }

  async function handleConnect() {
    Keyboard.dismiss();
    const trimmedUrl = url.trim();
    const trimmedUser = username.trim();

    if (!trimmedUrl) {
      setErrorMsg("Enter your server URL");
      setStatus("error");
      return;
    }
    if (!trimmedUser || !password) {
      setErrorMsg("Username and password are required");
      setStatus("error");
      return;
    }

    // Normalise: add http:// if no scheme provided
    let normalised = trimmedUrl;
    if (!/^https?:\/\//i.test(normalised)) {
      normalised = `http://${normalised}`;
    }
    normalised = normalised.replace(/\/+$/, "");

    setStatus("checking");
    setErrorMsg("");

    try {
      // Step 1: verify server
      await fetchServerConfig(normalised);

      // Step 2: save server URL so login endpoint can reach it
      setServerUrl(normalised);

      // Step 3: login with credentials
      const success = await login(trimmedUser, password);
      if (!success) {
        setErrorMsg("Invalid username or password");
        setStatus("error");
        return;
      }

      // Step 4: save credentials for future re-auth
      setCredentials(trimmedUser, password);
      setStatus("success");

      setTimeout(() => {
        router.replace("/(tabs)/dash");
      }, 400);
    } catch (err: any) {
      const msg =
        err?.message === "Not a Cadiv server"
          ? "This doesn't appear to be a Cadiv server"
          : err?.message ||
            "Could not connect. Check your details and try again.";
      setErrorMsg(msg);
      setStatus("error");
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand */}
          <Animated.View style={[styles.brandContainer, brandStyle]}>
            <CadivMark size={56} delay={100} />
            <View style={{ height: 12 }} />
            <Text style={styles.brand}>CADIV</Text>
            <Text style={styles.tagline}>Connect to your server</Text>
          </Animated.View>

          <Animated.View style={[styles.accentLine, lineStyle]} />

          <View style={{ height: 32 }} />

          {/* Form */}
          <Animated.View style={[styles.formContainer, formStyle]}>
            <Text style={styles.inputLabel}>Server URL</Text>
            <View
              style={[
                styles.inputRow,
                status === "error" && styles.inputRowError,
              ]}
            >
              <Ionicons
                name="server-outline"
                size={16}
                color={colors.steelDark}
                style={{ marginRight: 10 }}
              />
              <TextInput
                style={styles.input}
                value={url}
                onChangeText={(t) => {
                  setUrl(t);
                  clearError();
                }}
                placeholder="https://cadiv.yourdomain.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="next"
                editable={status !== "checking" && status !== "success"}
              />
            </View>

            <View style={{ height: 12 }} />
            <Text style={styles.inputLabel}>Username</Text>
            <View
              style={[
                styles.inputRow,
                status === "error" && styles.inputRowError,
              ]}
            >
              <Ionicons
                name="person-outline"
                size={16}
                color={colors.steelDark}
                style={{ marginRight: 10 }}
              />
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={(t) => {
                  setUsername(t);
                  clearError();
                }}
                placeholder="your-username"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                editable={status !== "checking" && status !== "success"}
              />
            </View>

            <View style={{ height: 12 }} />
            <Text style={styles.inputLabel}>Password</Text>
            <View
              style={[
                styles.inputRow,
                status === "error" && styles.inputRowError,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={16}
                color={colors.steelDark}
                style={{ marginRight: 10 }}
              />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  clearError();
                }}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
                secureTextEntry
                returnKeyType="go"
                onSubmitEditing={handleConnect}
                editable={status !== "checking" && status !== "success"}
              />
            </View>

            {status === "error" && errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            {/* Connect button */}
            <Pressable
              style={({ pressed }) => [
                styles.connectButton,
                pressed && { opacity: 0.85 },
                status === "checking" && { opacity: 0.7 },
              ]}
              onPress={handleConnect}
              disabled={status === "checking" || status === "success"}
            >
              {status === "checking" ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : status === "success" ? (
                <View style={styles.buttonInner}>
                  <Ionicons name="checkmark" size={18} color="#fff" />
                  <Text style={styles.connectButtonText}>Connected</Text>
                </View>
              ) : (
                <View style={styles.buttonInner}>
                  <Ionicons name="link-outline" size={18} color="#fff" />
                  <Text style={styles.connectButtonText}>
                    Connect & Sign In
                  </Text>
                </View>
              )}
            </Pressable>

            <Animated.Text style={[styles.footnote, footerStyle]}>
              Enter your server URL and the credentials{"\n"}
              configured in your .env file.
            </Animated.Text>
          </Animated.View>

          {/* Bottom */}
          <Animated.View style={[styles.bottomRow, footerStyle]}>
            <View style={styles.dividerLine} />
            <Text style={styles.versionText}>self-hosted</Text>
            <View style={styles.dividerLine} />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xxl,
    paddingBottom: 40,
  },
  brandContainer: {
    alignItems: "center",
  },
  brand: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    color: colors.chalk,
    letterSpacing: 6,
  },
  tagline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.steelDark,
    marginTop: 6,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  accentLine: {
    height: 1,
    backgroundColor: colors.ember,
    marginTop: 16,
    borderRadius: 1,
  },
  formContainer: {
    width: "100%",
  },
  inputLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.steelDark,
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  inputRowError: {
    borderColor: colors.danger + "60",
  },
  input: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.chalk,
    paddingVertical: 14,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.danger,
    marginTop: 8,
  },
  connectButton: {
    backgroundColor: colors.ember,
    paddingVertical: 15,
    borderRadius: radius.md,
    width: "100%",
    alignItems: "center",
    marginTop: 16,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  connectButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#fff",
    letterSpacing: 0.3,
  },
  footnote: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: "center",
    lineHeight: 18,
  },
  bottomRow: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dividerLine: {
    width: 32,
    height: 1,
    backgroundColor: colors.line,
  },
  versionText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 10,
    color: colors.muted,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
});
