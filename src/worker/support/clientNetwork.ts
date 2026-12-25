const IPV6_GROUPS = 8;
const IPV4_MAPPED_PREFIX = "::ffff:";

function expandGroups(ip: string): string[] {
  const [head = "", tail] = ip.split("::");
  const headGroups = head === "" ? [] : head.split(":");
  if (tail === undefined) return headGroups;
  const tailGroups = tail === "" ? [] : tail.split(":");
  const missing = Math.max(0, IPV6_GROUPS - headGroups.length - tailGroups.length);
  return [...headGroups, ...new Array<string>(missing).fill("0"), ...tailGroups];
}

/**
 * The key a client is counted under. One IPv6 subscriber owns at least a /64, so counting whole addresses would let them
 * dodge every limit by changing the last groups; IPv4 addresses are used as they are.
 */
export function clientNetworkOf(ip: string, ipv6PrefixGroups: number): string {
  const address = ip.trim().toLowerCase();
  if (!address.includes(":")) return address;
  if (address.startsWith(IPV4_MAPPED_PREFIX) && address.includes(".")) return address.slice(IPV4_MAPPED_PREFIX.length);
  const prefix = expandGroups(address)
    .slice(0, ipv6PrefixGroups)
    .map((group) => group.replace(/^0+(?=.)/, ""));
  return `${prefix.join(":")}::/${ipv6PrefixGroups * 16}`;
}
