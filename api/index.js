// Vercel serverless entry: every /api/* request is rewritten here (see vercel.json).
const Server = require('../server');

let ready; // reused while the function instance stays warm
module.exports = async (req, res) => {
  try {
    ready = ready || Server.create().then(s => { s.users.purgeExpired().catch(() => {}); return s.app; });
    (await ready)(req, res);
  } catch (e) {
    ready = null;
    console.error(e);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: e.message.startsWith('DATABASE_URL') ? e.message : 'Server could not start. Check the Vercel logs.' }));
  }
};
