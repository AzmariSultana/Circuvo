import { router, type Href } from "expo-router";
import { ArrowLeft } from "lucide-react-native";

import { IconButton } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";

/**
 * Header back control for detail screens. Detail routes are often opened from
 * another tab or a notification, where there is no screen beneath to pop to —
 * then it goes to `fallback` instead.
 */
export function BackButton({ fallback }: { fallback: Href }) {
  const t = useT();
  return (
    <IconButton
      icon={ArrowLeft}
      label={t.common.back}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
    />
  );
}
