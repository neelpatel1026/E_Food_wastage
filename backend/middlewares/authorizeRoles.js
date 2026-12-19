/**
 * Reusable Role-Based Access Control (RBAC) middleware.
 * Requires `isAuth` to run before it so `req.userRole` is populated.
 */
const authorizeRoles = (...allowedRoles) => {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.userId || !req.userRole) {
      return res.status(401).json({ message: "Authentication required." });
    }
    if (!allowed.has(req.userRole)) {
      return res.status(403).json({
        message: "Access denied. Insufficient permissions for this action.",
      });
    }
    next();
  };
};

export default authorizeRoles;
