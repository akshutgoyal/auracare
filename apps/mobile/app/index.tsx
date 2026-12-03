import { Redirect } from "expo-router";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

/** Entry gate: sends signed-in members to the app, everyone else to welcome. */
export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.lavenderDeep} />
      </View>
    );
  }

  return <Redirect href={user ? "/(tabs)" : "/(auth)/welcome"} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.lavenderFaint },
});
