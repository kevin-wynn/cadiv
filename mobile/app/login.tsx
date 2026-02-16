import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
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
import { clearServerUrl, getServerUrl } from "../src/lib/api";
import { colors, fonts, radius, spacing } from "../src/lib/theme";

const { width: SCREEN_W } = Dimensions.get("window");

export default function LoginScreen() {
  const { login } = useAuth();
  const [loading, setLoading] = React.useState(false);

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

  async function handleLogin() {
    setLoading(true);
    const success = await login();
    setLoading(false);
    if (success) {
      router.replace("/(tabs)/dash");
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Animated brand mark */}
        <Animated.View style={[styles.brandContainer, brandStyle]}>
          <CadivMark size={72} delay={100} />
          <View style={{ height: 16 }} />
          <Text style={styles.brand}>CADIV</Text>
        </Animated.View>

        <Animated.Text style={[styles.tagline, taglineStyle]}>
          Cycling Intelligence
        </Animated.Text>

        {/* Accent line */}
        <Animated.View style={[styles.accentLine, lineStyle]} />

        <View style={styles.spacer} />

        {/* CTA */}
        <Animated.View style={[styles.ctaContainer, ctaStyle]}>
          <Pressable
            style={({ pressed }) => [
              styles.stravaButton,
              pressed && styles.stravaButtonPressed,
            ]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={styles.buttonInner}>
                <Ionicons name="logo-octocat" size={18} color="#fff" />
                <Text style={styles.stravaButtonText}>Connect with Strava</Text>
              </View>
            )}
          </Pressable>

          <Animated.Text style={[styles.footnote, footerStyle]}>
            Sign in with your Strava account to unlock{"\n"}personalized cycling
            analytics
          </Animated.Text>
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
    fontSize: 52,
    color: colors.chalk,
    letterSpacing: 8,
  },
  tagline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.steelDark,
    marginTop: 8,
    letterSpacing: 3,
    textTransform: "uppercase",
  },
  accentLine: {
    height: 1,
    backgroundColor: colors.ember,
    marginTop: 20,
    borderRadius: 1,
  },
  spacer: {
    height: 72,
  },
  ctaContainer: {
    width: "100%",
    alignItems: "center",
  },
  stravaButton: {
    backgroundColor: colors.ember,
    paddingVertical: 15,
    paddingHorizontal: 28,
    borderRadius: radius.md,
    width: "100%",
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  stravaButtonPressed: {
    opacity: 0.85,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stravaButtonText: {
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
  serverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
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
});
