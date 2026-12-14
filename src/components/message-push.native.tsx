import Constants, { ExecutionEnvironment } from "expo-constants";
import type { DevicePushToken } from "expo-notifications";
import { router, usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { registerMessageDevice, removeMessageDevice } from "../services/session";

const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
const channelId = "messages";

export function MessagePush({ uid, ready }: { uid: string; ready: boolean }) {
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => { currentPath.current = pathname; }, [pathname]);

  useEffect(() => {
    if (!ready || !projectId || Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        || process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === "true") return;

    let active = true;
    let stopListeners = () => {};
    void import("expo-notifications").then((notifications) => {
      if (!active) return;
      let registering = false;

      notifications.setNotificationHandler({
        handleNotification: async ({ request }) => {
          const data = request.content.data;
          const show = data?.uid === uid && currentPath.current !== `/dashbord/chat/${data.chatId}`;
          return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
        },
      });

      async function register(devicePushToken?: DevicePushToken) {
        if (registering && !devicePushToken) return;
        registering = true;
        try {
          await notifications.setNotificationChannelAsync(channelId, {
            name: "Messages GymMate",
            importance: notifications.AndroidImportance.HIGH,
          });
          let permissions = await notifications.getPermissionsAsync();
          if (!permissions.granted && permissions.canAskAgain) {
            permissions = await notifications.requestPermissionsAsync();
          }
          if (!active) return;
          if (!permissions.granted
              && permissions.ios?.status !== notifications.IosAuthorizationStatus.PROVISIONAL) {
            await removeMessageDevice(uid);
            return;
          }
          const token = await notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
          if (active) await registerMessageDevice(uid, token.data);
        } catch {
          // Retry when the app next comes to the foreground.
        } finally {
          registering = false;
        }
      }

      function open(response: NonNullable<ReturnType<typeof notifications.getLastNotificationResponse>>) {
        if (!active) return;
        notifications.clearLastNotificationResponse();
        const { uid: recipient, chatId } = response.notification.request.content.data ?? {};
        if (recipient === uid && typeof chatId === "string"
            && /^[A-Za-z0-9]+__[A-Za-z0-9]+$/.test(chatId)
            && currentPath.current !== `/dashbord/chat/${chatId}`) {
          router.push({ pathname: "/dashbord/chat/[chatId]", params: { chatId } });
        }
      }

      const responseListener = notifications.addNotificationResponseReceivedListener(open);
      const last = notifications.getLastNotificationResponse();
      if (last) open(last);
      void register();
      const foregroundListener = AppState.addEventListener("change", (state) => {
        if (state === "active") void register();
      });
      const tokenListener = notifications.addPushTokenListener((token) => void register(token));
      stopListeners = () => {
        responseListener.remove();
        foregroundListener.remove();
        tokenListener.remove();
        notifications.setNotificationHandler(null);
      };
    }).catch(() => {});
    return () => {
      active = false;
      stopListeners();
    };
  }, [ready, uid]);

  return null;
}
