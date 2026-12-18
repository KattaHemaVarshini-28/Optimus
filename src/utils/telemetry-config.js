// Generated for official builds. A fresh checkout has Cloud and telemetry disabled.
let config = {};
try {
    config = require('../generated/telemetry.json');
} catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
}
module.exports = config;
