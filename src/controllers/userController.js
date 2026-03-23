export function meHandler(req, res) {
  return res.json({ user: req.user });
}
