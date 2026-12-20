export function localeCookieDomain(hostname: string) {
  return ["papersearch.localhost", "papersearch.app"].find(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );
}
