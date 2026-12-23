/** The server's explanation of what went wrong, or the fallback if it gave none. */
export function serverMessage(err, fallback) {
  return err.response?.data?.error?.message || err.response?.data?.message || fallback;
}
