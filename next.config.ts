import type { NextConfig } from 'next';
const nextConfig:NextConfig={
  outputFileTracingIncludes:{'/api/*':['./db/migrations/*.sql']}
};
export default nextConfig;
