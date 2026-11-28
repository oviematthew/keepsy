// Asks GitHub whether a newer Keepsy release exists. The request carries no
// clips or personal data.
const LATEST = "https://api.github.com/repos/oviematthew/keepsy/releases/latest";

// Compares versions such as "v1.0.10" and "1.0.9" number by number.
function isNewer(latest, current) {
  const parts = (v) => String(v).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  const a = parts(latest);
  const b = parts(current);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

// Returns { version, url, size, sha256 } when there's an installer to download,
// otherwise null.
async function findUpdate({ current, platform, fetch }) {
  const res = await fetch(LATEST, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
  const release = await res.json();
  if (!isNewer(release.tag_name, current)) return null;
  // The Mac and Windows installers are uploaded separately, so wait for ours.
  const file = platform === "darwin" ? "Keepsy-mac.dmg" : "Keepsy-Setup.exe";
  const asset = (release.assets || []).find((a) => a.name === file);
  if (!asset) return null;
  return {
    version: release.tag_name.replace(/^v/, ""),
    url: asset.browser_download_url,
    size: asset.size,
    // GitHub lists each file's checksum as "sha256:<hex>".
    sha256: /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || "")?.[1].toLowerCase() || null,
  };
}

module.exports = { findUpdate, isNewer };
