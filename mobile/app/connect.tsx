import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Pressable,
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
import {
  type ServerConfig,
  fetchServerConfig,
  setServerUrl,
} from "../src/lib/api";
import { colors, fonts, radius, spacing } from "../src/lib/theme";

const { width: SCREEN_W } = Dimensions.get("window");

type Status = "idle" | "checking" | "success" | "error";

export default function ConnectScreen() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [config, setConfig] = useState<ServerConfig | null>(null);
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
    brandOpacity.value = withDelay(200, withTiming(1, { duration: 600, easing: ease }));
    brandY.value = withDelay(200, withTiming(0, { duration: 600, easing: ease }));
    lineWidth.value = withDelay(600, withTiming(SCREEN_W * 0.2, { duration: 800, easing: ease }));
    formOpacity.value = withDelay(800, withTiming(1, { duration: 500, easing: ease }));
    formY.value = withDelay(800, withTiming(0, { duration: 500, easing: ease }));
    footerOpacity.value = withDelay(1100, withTiming(1, { duration: 400, easing: ease }));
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
  const footerStyle = useAnimatedStyle(() => ({ opacity: footerOpacity.value }));

  async function handleConnect() {
    Keyboard.dismiss();
    const trimmed = url.trim();
    if (!trimmed) {
      setErrorMsg("Enter your server URL");
      setStatus("error");
      return;
    }

    // Normalise: add https:// if no scheme provided
    let normalised = trimmed;
    if (!/^https?:\/\//i.test(normalised)) {
      normalised = `http://${normalised}`;
    }
    normalised = normalised.replace(/\/+$/, "");

    setStatus("checking");
    setErrorMsg("");
    setConfig(null);

    try {
      const cfg = await fetchServerConfig(normalised);
      setConfig(cfg);
      setStatus("success");

      // Save and navigate to login after a short delay for visual feedback
      setServerUrl(normalised);
      setTimeout(() => {
        router.replace("/login");
      }, 600);
    } catch (err: any) {
      const msg =
        err?.message === "Not a Cadiv server"
          ? "This doesn't appear to be a Cadiv server"
          : "Could not connect. Check the URL and try again.";
      setErrorMsg(msg);
      setStatus("error");
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Brand */}
        <Animated.View style={[styles.brandContainer, brandStyle]}>
          <CadivMark size={56} delay={100} />
          <View style={{ height: 12 }} />
          <Text style={styles.brand}>CADIV</Text>
          <Text style={styles.tagline}>Connect to your server</Text>
        </Animated.View>

        <Animated.View style={[styles.accentLine, lineStyle]} />

        <View style={{ height: 40 }} />

        {/* Form */}
        <Animated.View style={[styles.formContainer, formStyle]}>
          <Text style={styles.inputLabel}>Server URL</Text>
          <View
            style={[
              styles.inputRow,
              status === "error" && styles.inputRowError,
              status === "success" && styles.inputRowSuccess,
            ]}
          >
            <Ionicons
              name="server-outline"
              size={16}
              color={
                status === "error"
                  ? colors.danger
                  : status === "success"
                    ? colors.positive
                    : colors.steelDark
              }
              style={{ marginRight: 10 }}
            />
            <TextInput
              style={styles.input}
              value={url}
              onChangeText={(t) => {
                setUrl(t);
                if (status !== "idle" && status !== "checking") setStatus("idle");
              }}
              placeholder="https://cadiv.yourdomain.com"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={handleConnect}
              editable={status !== "checking"}
            />
            {status === "success" && (
              <Ionicons name="checkmark-circle" size={18} color={colors.positive} />
            )}
          </View>

          {/* Status messages */}
          {status === "error" && errorMsg ? (
            <Text style={styles.errorText}>{errorMsg}</Text>
          ) : null}

          {status === "success" && config ? (
            <View style={styles.successCard}>
              <View style={styles.successRow}>
                <Ionicons name="checkmark-circle" size={14} color={colors.positive} />
                <Text style={styles.successText}>
                  Cadiv v{config.version}
                </Text>
              </View>
              {config.auth.strava && (
                <View style={styles.successRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.positive} />
                  <Text style={styles.successText}>Strava auth available</Text>
                </View>
              )}
              {config.auth.whoop && (
                <View style={styles.successRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.positive} />
                  <Text style={styles.successText}>Whoop available</Text>
                </View>
              )}
            </View>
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
                <Text style={styles.connectButtonText}>Connect</Text>
              </View>
            )}
          </Pressable>

          <Animated.Text style={[styles.footnote, footerStyle]}>
            Enter the URL of your self-hosted Cadiv server.{"\n"}
            The app will verify the connection before proceeding.
          </Animated.Text>
        </Animated.View>

        {/* Bottom */}
        <Animated.View style={[styles.bottomRow, footerStyle]}>
          <View style={styles.dividerLine} />
          <Text style={styles.versionText}>self-hosted</Text>
          <View style={styles.dividerLine} />
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xxl,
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
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 0,
  },
  inputRowError: {
    borderColor: colors.danger + "60",
  },
  inputRowSuccess: {
    borderColor: colors.positive + "60",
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
  successCard: {
    marginTop: 10,
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.positive + "30",
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
  },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  successText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.chalk,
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
    position: "absolute",
    bottom: 24,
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
