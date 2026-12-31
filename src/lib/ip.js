// IP addresses as numbers. IPv6 keeps only the first 48 bits, the part that identifies a network.

export const ipv4ToNumber = (ip) => ip.split(".").reduce((total, part) => total * 256 + Number(part), 0);

/** The eight groups of an IPv6 address, as four-digit strings. */
export function ipv6Groups(ip) {
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const middle = tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  return [...left, ...middle, ...right].map((group) => group.padStart(4, "0"));
}

export const ipv6ToNumber = (ip) => parseInt(ipv6Groups(ip).slice(0, 3).join(""), 16);
