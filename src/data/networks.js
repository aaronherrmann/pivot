// Corrections to the network data that ships with Pivot, by network number (ASN).
// Mobile carriers matter most, because that data only says "isp" and so many people share an address.
// Each number's owner was checked against Team Cymru's records in December 2026.
// "relay" means a company whose addresses can carry privacy services or front for websites.
const list = (kind, entries) => entries.map(([asn, name]) => [asn, { kind, name }]);

export const NETWORKS = Object.fromEntries([
  ...list("mobile", [
    [21928, "T-Mobile USA"],
    [6167, "Verizon Wireless"],
    [22394, "Verizon Wireless"],
    [20057, "AT&T Mobility"],
    [30986, "MTN Ghana (Scancom)"],
    [37140, "Airtel Ghana"],
    [29465, "MTN Nigeria"],
    [36873, "Airtel Nigeria"],
    [37148, "Globacom Nigeria"],
    [37076, "EMTS Nigeria (9mobile)"],
    [33771, "Safaricom Kenya"],
    [37061, "Safaricom Kenya"],
    [29975, "Vodacom South Africa"],
    [45609, "Airtel India"],
    [55836, "Reliance Jio India"],
    [23693, "Telkomsel Indonesia"],
    [132199, "Globe Telecom Philippines"],
  ]),
  ...list("hosting", [
    [16509, "Amazon Web Services"],
    [14618, "Amazon Web Services"],
    [396982, "Google Cloud"],
    [8075, "Microsoft"],
    [14061, "DigitalOcean"],
    [16276, "OVH"],
    [24940, "Hetzner"],
    [63949, "Akamai (Linode)"],
    [20473, "Vultr"],
    [9009, "M247"],
    [60068, "Datacamp"],
    [212238, "Datacamp"],
    [51167, "Contabo"],
    [45102, "Alibaba Cloud"],
    [132203, "Tencent"],
    [31898, "Oracle Cloud"],
    [60781, "LeaseWeb"],
  ]),
  ...list("relay", [
    [13335, "Cloudflare"],
    [36183, "Akamai"],
    [20940, "Akamai"],
    [54113, "Fastly"],
  ]),
]);
