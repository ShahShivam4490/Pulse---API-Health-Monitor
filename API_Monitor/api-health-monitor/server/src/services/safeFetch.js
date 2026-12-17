const { Agent, fetch } = require('undici');
const { safeLookup } = require('./urlGuard');

// One shared HTTP agent whose DNS step goes through safeLookup().
const agent = new Agent({ connect: { lookup: safeLookup } });

const safeFetch = (url, options = {}) => fetch(url, { ...options, dispatcher: agent });

module.exports = { safeFetch };
