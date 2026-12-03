import { onMounted, onUnmounted } from "vue";

export function usePolling(fn: () => void | Promise<void>, ms = 30_000) {
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    fn();
    timer = setInterval(() => {
      if (!document.hidden) fn();
    }, ms);
  });
  onUnmounted(() => clearInterval(timer));
}