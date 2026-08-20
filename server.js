const app = require('./app');
const { config } = require('./src/config');

const server = app.listen(config.port, () => {
  console.log(`News Aggregator API listening on port ${config.port}`);
});

function shutDown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
