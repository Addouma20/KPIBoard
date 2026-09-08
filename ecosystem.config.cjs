module.exports = {
  apps: [
    {
      name: 'kpiboard',
      script: 'src/server.ts',
      interpreter: 'node_modules/.bin/tsx',
      interpreter_args: '--env-file=.env',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
