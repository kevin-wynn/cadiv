import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FadeIn } from "../../src/components/ui/AnimatedView";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  apiFetch,
  clearServerUrl,
  clearToken,
  getServerUrl,
} from "../../src/lib/api";
import { colors, fonts, radius, spacing } from "../../src/lib/theme";

interface UserStats {
  totalRides?: number;
  totalDistance?: number;
  memberSince?: string;
}

// ---- Row component ----
function SettingsRow({
  icon,
  iconColor,
  label,
  value,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper
      style={({ pressed }: any) => [
        rowStyles.row,
        pressed && onPress ? { opacity: 0.6 } : null,
      ]}
      onPress={onPress as any}
    >
      <Ionicons
        name={icon}
        size={18}
        color={danger ? colors.danger : iconColor || colors.steelDark}
        style={rowStyles.icon}
      />
      <Text style={[rowStyles.label, danger ? { color: colors.danger } : null]}>
        {label}
      </Text>
      {value && <Text style={rowStyles.value}>{value}</Text>}
      {onPress && !danger && (
        <Ionicons name="chevron-forward" size={14} color={colors.muted} />
      )}
    </Wrapper>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  icon: {
    width: 24,
    textAlign: "center",
    marginRight: 12,
  },
  label: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.chalk,
  },
  value: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.steelDark,
    marginRight: 6,
  },
});

// ---- Toggle row ----
function ToggleRow({
  icon,
  label,
  value,
  onToggle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: boolean;
  onToggle: (v: boolean) => void;
}) {
  return (
    <View style={toggleStyles.row}>
      <Ionicons
        name={icon}
        size={18}
        color={colors.steelDark}
        style={toggleStyles.icon}
      />
      <Text style={toggleStyles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: colors.lineStrong, true: colors.ember + "60" }}
        thumbColor={value ? colors.ember : colors.steelDark}
        ios_backgroundColor={colors.lineStrong}
      />
    </View>
  );
}

const toggleStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  icon: {
    width: 24,
    textAlign: "center",
    marginRight: 12,
  },
  label: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.chalk,
  },
});

// ---- Main screen ----
export default function SettingsScreen() {
  const { user, providers, logout } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [showInsightsInFeed, setShowInsightsInFeed] = useState(true);
  const [useMetric, setUseMetric] = useState(false);

  useEffect(() => {
    apiFetch<any>("/api/activities/stats")
      .then((d) => {
        setStats({
          totalRides: d.allTime?.rides ?? 0,
          totalDistance: d.allTime?.distance ?? 0,
          memberSince: d.memberSince,
        });
      })
      .catch(() => {});
  }, []);

  const displayName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      user.username ||
      "Rider"
    : "Rider";

  const initials = displayName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function handleLogout() {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>You</Text>

        {/* Profile hero */}
        <FadeIn delay={0}>
          <View style={styles.profileCard}>
            <View style={styles.avatarRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{displayName}</Text>
                {user?.username && (
                  <Text style={styles.profileHandle}>@{user.username}</Text>
                )}
                {user?.email && (
                  <Text style={styles.profileEmail}>{user.email}</Text>
                )}
              </View>
            </View>
            {/* Quick stats */}
            {stats && (
              <View style={styles.quickStats}>
                <View style={styles.quickStat}>
                  <Text style={styles.quickStatValue}>
                    {stats.totalRides ?? "—"}
                  </Text>
                  <Text style={styles.quickStatLabel}>Rides</Text>
                </View>
                <View style={styles.quickStatDivider} />
                <View style={styles.quickStat}>
                  <Text style={styles.quickStatValue}>
                    {stats.totalDistance
                      ? `${Math.round(stats.totalDistance / 1609.344).toLocaleString()}`
                      : "—"}
                  </Text>
                  <Text style={styles.quickStatLabel}>Miles</Text>
                </View>
                <View style={styles.quickStatDivider} />
                <View style={styles.quickStat}>
                  <Text style={styles.quickStatValue}>
                    {stats.memberSince
                      ? new Date(stats.memberSince).getFullYear().toString()
                      : "—"}
                  </Text>
                  <Text style={styles.quickStatLabel}>Since</Text>
                </View>
              </View>
            )}
          </View>
        </FadeIn>

        {/* Connected Accounts */}
        <FadeIn delay={80}>
          <SectionHeader>Connected Accounts</SectionHeader>
          <View style={styles.sectionCard}>
            <View style={styles.connectedRow}>
              <View style={styles.connectedBadge}>
                <Ionicons name="logo-github" size={16} color="#FC4C02" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.connectedName}>Strava</Text>
                <Text style={styles.connectedStatus}>Connected</Text>
              </View>
              <View style={styles.connectedDot} />
            </View>
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: colors.line,
              }}
            />
            <View style={styles.connectedRow}>
              <View
                style={[
                  styles.connectedBadge,
                  { backgroundColor: "#44b86015", borderColor: "#44b86030" },
                ]}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontFamily: fonts.display,
                    color: "#44b860",
                  }}
                >
                  W
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.connectedName}>WHOOP</Text>
                {providers.includes("whoop") ? (
                  <Text style={styles.connectedStatus}>Connected</Text>
                ) : (
                  <Text
                    style={[
                      styles.connectedStatus,
                      { color: colors.steelDark },
                    ]}
                  >
                    Connect via cadiv.cc/app/settings
                  </Text>
                )}
              </View>
              {providers.includes("whoop") ? (
                <View style={styles.connectedDot} />
              ) : (
                <Ionicons
                  name="desktop-outline"
                  size={14}
                  color={colors.muted}
                />
              )}
            </View>
          </View>
        </FadeIn>

        {/* Preferences */}
        <FadeIn delay={160}>
          <SectionHeader>Preferences</SectionHeader>
          <View style={styles.sectionCard}>
            <ToggleRow
              icon="analytics-outline"
              label="Show insights in feed"
              value={showInsightsInFeed}
              onToggle={setShowInsightsInFeed}
            />
            <ToggleRow
              icon="globe-outline"
              label="Use metric units"
              value={useMetric}
              onToggle={setUseMetric}
            />
          </View>
        </FadeIn>

        {/* Data */}
        <FadeIn delay={240}>
          <SectionHeader>Data</SectionHeader>
          <View style={styles.sectionCard}>
            <SettingsRow
              icon="cloud-download-outline"
              label="Import history"
              onPress={() => {}}
              value="Strava"
            />
            <SettingsRow
              icon="refresh-outline"
              label="Sync activities"
              onPress={() => {}}
            />
          </View>
        </FadeIn>

        {/* About */}
        <FadeIn delay={320}>
          <SectionHeader>About</SectionHeader>
          <View style={styles.sectionCard}>
            <SettingsRow
              icon="code-slash-outline"
              label="Version"
              value="0.1.0"
            />
            <SettingsRow
              icon="document-text-outline"
              label="Terms of Service"
              onPress={() => {}}
            />
            <SettingsRow
              icon="shield-checkmark-outline"
              label="Privacy Policy"
              onPress={() => {}}
            />
            <SettingsRow
              icon="mail-outline"
              label="Support"
              onPress={() => {}}
              value="help@cadiv.cc"
            />
          </View>
        </FadeIn>

        {/* Server */}
        <FadeIn delay={400}>
          <SectionHeader>Server</SectionHeader>
          <View style={styles.sectionCard}>
            <SettingsRow
              icon="server-outline"
              label="Server URL"
              value={getServerUrl() ?? "—"}
            />
            <SettingsRow
              icon="swap-horizontal-outline"
              iconColor={colors.danger}
              label="Change server"
              onPress={() => {
                Alert.alert(
                  "Change server",
                  "This will disconnect you from the current server and log you out. Continue?",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Change",
                      style: "destructive",
                      onPress: async () => {
                        await logout();
                        clearServerUrl();
                        clearToken();
                        router.replace("/connect" as any);
                      },
                    },
                  ],
                );
              }}
              danger
            />
          </View>
        </FadeIn>

        {/* Web link */}
        <FadeIn delay={480}>
          <View style={styles.webCard}>
            <Ionicons name="server-outline" size={16} color={colors.cyan} />
            <Text style={styles.webText}>
              Full settings available on your server's web UI
            </Text>
          </View>
        </FadeIn>

        {/* Logout */}
        <FadeIn delay={480}>
          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && { opacity: 0.6 },
            ]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        </FadeIn>

        {/* Brand footer */}
        <View style={styles.footer}>
          <View style={styles.footerLine} />
          <Text style={styles.footerText}>CADIV</Text>
          <View style={styles.footerLine} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.md,
  },
  pageTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.chalk,
    letterSpacing: 0.3,
  },
  // Profile card
  profileCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 16,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
  },
  profileName: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.chalk,
  },
  profileHandle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.cyan,
    marginTop: 1,
  },
  profileEmail: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.steelDark,
    marginTop: 1,
  },
  quickStats: {
    flexDirection: "row",
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  quickStat: {
    flex: 1,
    alignItems: "center",
  },
  quickStatValue: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.chalk,
  },
  quickStatLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 9,
    color: colors.steelDark,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 2,
  },
  quickStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.line,
    alignSelf: "center",
  },
  // Section card
  sectionCard: {
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
  },
  // Connected accounts
  connectedRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    gap: 12,
  },
  connectedBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FC4C02" + "15",
    borderWidth: 1,
    borderColor: "#FC4C02" + "30",
    alignItems: "center",
    justifyContent: "center",
  },
  connectedName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.chalk,
  },
  connectedStatus: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.positive,
    marginTop: 1,
  },
  connectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.positive,
  },
  // Web card
  webCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  webText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.steelDark,
  },
  // Logout
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.panel3,
    borderWidth: 1,
    borderColor: colors.danger + "30",
    borderRadius: radius.lg,
    paddingVertical: 14,
  },
  logoutText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.danger,
  },
  // Footer
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  footerLine: {
    width: 24,
    height: 1,
    backgroundColor: colors.line,
  },
  footerText: {
    fontFamily: fonts.display,
    fontSize: 10,
    color: colors.muted,
    letterSpacing: 4,
  },
});
