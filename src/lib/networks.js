// Finds who runs an IP address, using data that ships with Pivot. Nothing is sent anywhere.
//
// networks.bin.gz holds two Float64 counts (IPv4 ranges, IPv6 ranges), then for each family the
// range starts (Float64, each stored as the difference from the one before) and the owners
// (Int32, a position in the owners list, or -1 for nobody).
import { ipv4ToNumber, ipv6ToNumber } from "./ip.js";

/** @param {ArrayBuffer} buffer @param {{date: string, categories: string[], owners: [number, string, number][]}} info */
export function createNetworks(buffer, info) {
  const counts = new Float64Array(buffer, 0, 2);
  let offset = 16;
  const read = (count) => {
    const starts = new Float64Array(buffer.slice(offset, offset + count * 8));
    for (let i = 1; i < count; i++) starts[i] += starts[i - 1];
    offset += count * 8;
    const owners = new Int32Array(buffer.slice(offset, offset + count * 4));
    offset += count * 4;
    return { starts, owners };
  };
  const v4 = read(counts[0]);
  const v6 = read(counts[1]);

  return {
    date: info.date,
    /** @returns {{asn: number, name: string, category: string | null} | null} */
    find(indicator) {
      const table = indicator.version === 4 ? v4 : v6;
      const target = indicator.version === 4 ? ipv4ToNumber(indicator.value) : ipv6ToNumber(indicator.value);
      let low = 0;
      let high = table.starts.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (table.starts[middle] <= target) low = middle + 1;
        else high = middle;
      }
      const owner = info.owners[table.owners[low - 1]];
      return owner ? { asn: owner[0], name: owner[1], category: info.categories[owner[2]] ?? null } : null;
    },
  };
}
