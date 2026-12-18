/** @type {import('next').NextConfig} */
export default {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "web-push"],
};
