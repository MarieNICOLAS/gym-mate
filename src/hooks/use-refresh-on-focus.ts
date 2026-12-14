import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

// Each retry restarts the focused subscription, including its cleanup.
export function useRefreshOnFocus(attempt: number, load: (attempt: number) => void | (() => void)) {
  useFocusEffect(useCallback(() => load(attempt), [attempt, load]));
}

export function useScreenTime() {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => {
    // User-entered slots have minute precision. Refresh on each minute boundary.
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const current = Date.now();
      setNow(current);
      timer = setTimeout(update, 60_000 - (current % 60_000));
    };
    update();
    return () => clearTimeout(timer);
  }, []));
  return now;
}
