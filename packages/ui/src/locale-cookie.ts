export function localeCookieDomain(hostname: string) {
  return ["pilot.localhost", "papersearch.localhost"].find(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );
}
