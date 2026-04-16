 const axios = require('axios');

const dolibarrApi = axios.create({
  baseURL: process.env.DOLIBARR_API_URL,
  headers: {
    'DOLIAPIKEY': process.env.DOLIBARR_API_KEY,  
    'Accept': 'application/json'
  }
});

dolibarrApi.interceptors.request.use(config => {
  config.params = { ...config.params, api_key: process.env.DOLIBARR_API_KEY };
  return config;
});

module.exports = dolibarrApi;