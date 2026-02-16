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
  clearServerUrl,
  getCredentials,
  getServerUrl,
  setCredentials,
} from "../src/lib/api";
import { colors, fonts, radius, spacing } from "../src/lib/theme";

const { width: SCREEN_W } = Dimensions.get("window");

export default function LoginScreen() {
  const { login } = useAuth();
  const stored = getCredentials();
  const [username, setUsername] = useState(stored?.username ?? "");
  const [password, setPassword] = useState(stored?.password ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Staggered entrance animations
  const brandOpacity = useSharedValue(0);
  const brandY = useSharedValue(20);
  const taglineOpacity = useSharedValue(0);
  const lineWidth = useSharedValue(0);
  const ctaOpacity = useSharedValue(0);
  const ctaY = useSharedValue(16);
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
    taglineOpacity.value = withDelay(
      500,
      withTiming(1, { duration: 500, easing: ease }),
    );
    lineWidth.value = withDelay(
      700,
      withTiming(SCREEN_W * 0.2, { duration: 800, easing: ease }),
    );
    ctaOpacity.value = withDelay(
      900,
      withTiming(1, { duration: 500, easing: ease }),
    );
    ctaY.value = withDelay(900, withTiming(0, { duration: 500, easing: ease }));
    footerOpacity.value = withDelay(
      1200,
      withTiming(1, { duration: 400, easing: ease }),
    );

    // Auto-login if we have stored credentials
    if (stored?.username && stored?.password) {
      handleAutoLogin(stored.username, stored.password);
    }
  }, []);

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandOpacity.value,
    transform: [{ translateY: brandY.value }],
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));
  const lineStyle = useAnimatedStyle(() => ({ width: lineWidth.value }));
  const ctaStyle = useAnimatedStyle(() => ({
    opacity: ctaOpacity.value,
    transform: [{ translateY: ctaY.value }],
  }));
  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  async function handleAutoLogin(user: string, pass: string) {
    setLoading(true);
    try {
      const success = await login(user, pass);
      if (success) {
        router.replace("/(tabs)/dash");
        return;
      }
    } catch {
      // auto-login failed, let user try manually
    }
    setLoading(false);
  }

  async function handleSubmit() {
    Keyboard.dismiss();
    setError("");
    const trimmedUser = username.trim();

    if (!trimmedUser || !password) {
      setError("Username and password are required.");
      return;
    }

    setLoading(true);
    try {
      const success = await login(trimmedUser, password);
      if (success) {
        setCredentials(trimmedUser, password);
        router.replace("/(tabs)/dash");
      } else {
        setError("Invalid username or password.");
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong.");
    } finally {
      setLoading(false);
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
          {/* Animated brand mark */}
          <Animated.View style={[styles.brandContainer, brandStyle]}>
            <CadivMark size={56} delay={100} />
            <View style={{ height: 12 }} />
            <Text style={styles.brand}>CADIV</Text>
          </Animated.View>

          <Animated.Text style={[styles.tagline, taglineStyle]}>
            Cycling Intelligence
          </Animated.Text>

          <Animated.View style={[styles.accentLine, lineStyle]} />

          <View style={{ height: 40 }} />

          {/* Form */}
          <Animated.View style={[styles.formContainer, ctaStyle]}>
            <Text style={styles.inputLabel}>Username</Text>
            <View
              style={[styles.inputRow, error ? styles.inputRowError : null]}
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
                  setError("");
                }}
                placeholder="your-username"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            <View style={{ height: 12 }} />
            <Text style={styles.inputLabel}>Password</Text>
            <View
              style={[styles.inputRow, error ? styles.inputRowError : null]}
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
                  setError("");
                }}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
                secureTextEntry
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable
              style={({ pressed }) => [
                styles.submitButton,
                pressed && { opacity: 0.85 },
                loading && { opacity: 0.7 },
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Sign In</Text>
              )}
            </Pressable>
          </Animated.View>

          {/* Server info */}
          <Animated.View style={[styles.serverRow, footerStyle]}>
            <Ionicons name="server-outline" size={12} color={colors.muted} />
            <Text style={styles.serverUrl} numberOfLines={1}>
              {getServerUrl() ?? "—"}
            </Text>
            <Pressable
              onPress={() => {
                clearServerUrl();
                router.replace("/connect" as any);
              }}
              hitSlop={8}
            >
              <Text style={styles.changeServer}>Change</Text>
            </Pressable>
          </Animated.View>

          {/* Bottom brand line */}
          <Animated.View style={[styles.bottomRow, footerStyle]}>
            <View style={styles.dividerLine} />
            <Text style={styles.versionText}>v0.1</Text>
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
  submitButton: {
    backgroundColor: colors.ember,
    paddingVertical: 15,
    borderRadius: radius.md,
    width: "100%",
    alignItems: "center",
    marginTop: 16,
  },
  submitButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "#fff",
    letterSpacing: 0.3,
  },
  serverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    width: "100%",
  },
  serverUrl: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
  },
  changeServer: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: colors.cyan,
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
