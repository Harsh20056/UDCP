// Counts requests that are taking long, so the site can say why (see ServerWakingNotice)
const SLOW_AFTER = 4000;

let slow = 0;
const listeners = new Set();

function change(by) {
  slow += by;
  listeners.forEach((listener) => listener());
}

/** Starts watching one request. Call the returned function when it ends. */
function watch() {
  let counted = false;
  const timer = setTimeout(() => {
    counted = true;
    change(1);
  }, SLOW_AFTER);
  return () => {
    clearTimeout(timer);
    if (counted) change(-1);
    counted = false;
  };
}

export function watchSlowRequests(axiosInstance) {
  axiosInstance.interceptors.request.use((config) => ({ ...config, stopWatching: watch() }));
  axiosInstance.interceptors.response.use(
    (response) => {
      response.config.stopWatching?.();
      return response;
    },
    (error) => {
      error.config?.stopWatching?.();
      return Promise.reject(error);
    },
  );
}

export const slowRequests = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  any: () => slow > 0,
};
