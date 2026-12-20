const path = require("node:path");
const pkg = require("./package.json");

module.exports = {apps: [{
  name: "bargaz-website",
  cwd: path.join(__dirname, "website"),
  script: path.join(__dirname, "node_modules", "next", "dist", "bin", "next")
  args: "start -H 127.0.0.1 -p 3100",
  version: pkg.version,
  instances: 1,
  exec_mode: "fork",
  autorestart: true,
  kill_timeout: 6500,
  env: {NODE_ENV: "production"}
}]}