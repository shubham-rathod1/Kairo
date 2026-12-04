import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/app-text";
import { errorMessage } from "@/components/form-screen";
import { googleEnabled } from "@/lib/google-auth";
import { hydrateFromServer } from "@/lib/sync";
import { useAuth } from "@/store/auth";
import { radius, space, useTheme } from "@/theme";

/** Google's four-colour "G" mark, as Google's sign-in branding asks for. */
function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <Path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <Path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <Path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </Svg>
    </View>
  );
}

/**
 * "Continue with Google" plus an "or use email" divider, for the top of the sign-in and sign-up forms.
 * Signs in or creates the account in one step. Hidden when the build has no Google client id.
 */
export function GoogleSignInBlock({
  onError,
}: {
  onError: (message: string | undefined) => void;
}) {
  const c = useTheme();
  const signInWithGoogle = useAuth((s) => s.signInWithGoogle);
  const [loading, setLoading] = useState(false);
  if (!googleEnabled) return null;

  return (
    <View style={{ gap: space.lg }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        accessibilityState={{ disabled: loading, busy: loading }}
        disabled={loading}
        onPress={async () => {
          setLoading(true);
          onError(undefined);
          try {
            if (await signInWithGoogle())
              await hydrateFromServer().catch(() => {});
          } catch (e) {
            onError(errorMessage(e));
          } finally {
            setLoading(false);
          }
        }}
        android_ripple={{ color: c.ripple }}
        style={({ pressed }) => ({
          minHeight: 56,
          borderRadius: radius.full,
          borderWidth: 1,
          borderColor: c.outline,
          backgroundColor: c.surface,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space.md,
          paddingHorizontal: space.xl,
          opacity: pressed && process.env.EXPO_OS === "ios" ? 0.7 : 1,
          overflow: "hidden",
        })}
      >
        {loading ? <ActivityIndicator color={c.onSurface} /> : <GoogleG />}
        <AppText variant="label" style={{ color: c.onSurface, fontSize: 16 }}>
          Continue with Google
        </AppText>
      </Pressable>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: space.md }}
      >
        <View style={{ flex: 1, height: 1, backgroundColor: c.hairline }} />
        <AppText variant="labelSmall" color="onSurfaceVariant">
          or use email
        </AppText>
        <View style={{ flex: 1, height: 1, backgroundColor: c.hairline }} />
      </View>
    </View>
  );
}
