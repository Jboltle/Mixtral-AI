/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow importing GLSL files as raw strings
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(glsl|vs|fs|vert|frag)$/,
      use: ["raw-loader"],
    });
    return config;
  },
};

export default nextConfig;
