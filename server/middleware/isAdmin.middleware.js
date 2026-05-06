const { authorize } = require('./auth.middleware');

// Export a convenience middleware for admin-only routes
const isAdmin = authorize('admin');

module.exports = isAdmin;
