module.exports = {
  apps: [
    {
      name: "hr-frontend",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      cwd: "/home/ec2-user/apps/hr-system/newerp",
      env: {
        PORT: 3000,
        NODE_ENV: "production"
      }
    }
  ]
};
