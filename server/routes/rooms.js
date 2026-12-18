const express = require('express');
const wrap = fn => async (req, res, next) => { try { res.json((await fn(req)) ?? { ok: true }); } catch (e) { next(e); } };

module.exports = function roomRoutes(ex, requireUser) {
  const r = express.Router();
  r.use(requireUser);
  const U = req => req.user.id;
  r.get('/', wrap(req => ex.list(U(req))));
  r.post('/', wrap(req => ex.create(U(req), req.body.name)));
  r.post('/join', wrap(req => ex.join(U(req), req.body.code)));
  r.get('/:id', wrap(req => ex.view(U(req), req.params.id)));
  r.delete('/:id', wrap(req => ex.remove(U(req), req.params.id)));
  r.post('/:id/people', wrap(req => ex.addNames(U(req), req.params.id, req.body.names)));
  r.patch('/:id/people/:pid', wrap(req => ex.rename(U(req), req.params.id, req.params.pid, req.body.name)));
  r.delete('/:id/people/:pid', wrap(req => ex.removePerson(U(req), req.params.id, req.params.pid)));
  r.delete('/:id/people/:pid/claim', wrap(req => ex.unclaim(U(req), req.params.id, req.params.pid)));
  r.post('/:id/claim', wrap(req => ex.claim(U(req), req.params.id, req.body.personId)));
  r.post('/:id/draw', wrap(req => ex.draw(U(req), req.params.id)));
  r.post('/:id/reset', wrap(req => ex.reset(U(req), req.params.id)));
  return r;
};
