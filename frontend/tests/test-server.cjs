const fs = require("node:fs");
const path = require("node:path");

module.exports = async function waitForServer(server, directory, getLog) {
  const marker = path.join(directory, "service.json");
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) throw Error("Test service exited during startup.");
    const log = getLog();
    const started = /Started server process \[(\d+)\]/.exec(log);
    if (started && fs.existsSync(marker)) {
      let state;
      try {
        state = JSON.parse(fs.readFileSync(marker, "utf8"));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      if (state && state.pid === Number(started[1]) && state.port > 0) {
        const url = "http://127.0.0.1:" + state.port;
        if ((await fetch(url + "/api/info")).ok) return url;
      }
    }
    await new Promise((done) => setTimeout(done, 150));
  }
  throw Error("The private test service did not become ready.");
};

