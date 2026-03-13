const bcrypt = require('bcrypt');

const saltRounds = 12;

async function hash(password) {
    const hash = await bcrypt.hash(password, saltRounds);
    return hash;
}

module.exports = { hash };