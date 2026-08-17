/* FlatList service worker — push only.
 *
 * Deliberately no offline caching. A grocery list that serves stale data is
 * worse than one that says it cannot reach the network: acting on a list that
 * is three hours old means buying the wrong things.
 */

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "FlatList", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "FlatList";
  const options = {
    body: payload.body || "",
    icon: "/icon",
    badge: "/icon",
    // Same tag replaces rather than stacks, so a flat of five does not get
    // five separate "heading to the shop" notifications.
    tag: payload.tag || "flatlist",
    renotify: Boolean(payload.renotify),
    data: { url: payload.url || "/list" },
    actions: payload.actions || [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const base = event.notification.data && event.notification.data.url;
  // An action button can send you somewhere more useful than the default.
  const target =
    event.action === "add" ? "/list?add=1" : base || "/list";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const client of windows) {
          if ("focus" in client) {
            if ("navigate" in client) client.navigate(target);
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      }),
  );
});
