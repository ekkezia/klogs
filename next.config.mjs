/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['res.cloudinary.com'],
  },
  async redirects() {
    return [
      { source: '/logs/whatsapp', destination: '/logs/meetup-at-the-london-bridge', permanent: true },
      // The logs list now sits under the clock on the home page. Temporary (307) while we try it out;
      // query strings carry over, so /logs?category=ai → /?category=ai#logs.
      { source: '/logs', destination: '/#logs', permanent: false },
    ];
  },
    // exportPathMap: function () {
    //   return {
    //     '/': { page: '/' },
    //     // '/blog/nextjs': { page: '/blog/[post]/comment/[id]' },        // wrong
    //     '/logs/call-me': { page: '/logs/[slug]' }, // correct
    //   }
    // },
};

export default nextConfig;
