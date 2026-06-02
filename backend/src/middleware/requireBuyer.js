function requireBuyer(req, res, next) {
  if (req.user.role !== 'user') {
    return res.status(403).json({
      message: 'Only user accounts can purchase plans. Admins can view purchases and users instead.'
    });
  }
  next();
}

module.exports = { requireBuyer };
