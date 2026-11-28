// Set NEXT_PUBLIC_GITHUB_REPO in Vercel to "your-username/keepsy".
export const REPO = process.env.NEXT_PUBLIC_GITHUB_REPO || "oviematthew/keepsy";
const latest = `https://github.com/${REPO}/releases/latest/download`;

export const DOWNLOADS = {
  mac: `${latest}/Keepsy-mac.dmg`,
  win: `${latest}/Keepsy-Setup.exe`,
};
export const GITHUB = `https://github.com/${REPO}`;
