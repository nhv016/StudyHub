export function loginDestination(router, redirect, role) {
  if (typeof redirect === "string" && /^\/(?![/\\])/.test(redirect)) {
    const destination = router.resolve(redirect);
    if (
      destination.name &&
      !["login", "not-found"].includes(destination.name) &&
      !destination.matched.some((record) => record.redirect)
    ) {
      return destination.fullPath;
    }
  }
  return { name: ["admin", "moderator"].includes(role) ? "admin" : "forum" };
}
