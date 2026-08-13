/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  serverExternalPackages: ["webtorrent", "node-datachannel"],
};

module.exports = nextConfig;
