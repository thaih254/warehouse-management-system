// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const db = require('../models'); // Sequelize models
const User = db.User;

// Middleware xác thực token
const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'Không có token xác thực' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey');
    const user = await User.findByPk(decoded.id);

    if (!user) {
      return res.status(401).json({ message: 'Người dùng không hợp lệ' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Tài khoản đã bị vô hiệu hóa' });
    }

    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    console.error('Auth Error:', error);
    res.status(401).json({ message: 'Token không hợp lệ' });
  }
};

// Middleware phân quyền theo role (có thể nhận nhiều roles)
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Chưa xác thực' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: 'Bạn không có quyền truy cập chức năng này',
        requiredRoles: roles,
        yourRole: req.user.role
      });
    }

    next();
  };
};

// Middleware kiểm tra quyền Admin (chỉ admin)
const isAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ 
      message: 'Chỉ Admin mới có quyền truy cập',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền Quản lý (admin hoặc manager)
const isManager = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Chỉ Admin hoặc Quản lý mới có quyền truy cập',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền QC (admin, manager, hoặc qc_staff)
const isQCStaff = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager', 'qc_staff'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Chỉ nhân viên QC mới có quyền truy cập chức năng này',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền Kiểm kê (admin, manager, inventory_staff, warehouse_staff)
const canInventory = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager', 'inventory_staff', 'warehouse_staff'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Bạn không có quyền kiểm kê kho',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền Nhân viên kho (mọi nhân viên kho)
const isWarehouseStaff = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Chỉ nhân viên kho mới có quyền truy cập',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền Nhập/Xuất kho (admin, manager, warehouse_staff)
const canManageStock = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager', 'warehouse_staff'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Bạn không có quyền quản lý nhập/xuất kho',
      yourRole: req.user.role
    });
  }

  next();
};

// Middleware kiểm tra quyền xem báo cáo (tất cả roles trừ staff cơ bản)
const canViewReports = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Chưa xác thực' });
  }

  const allowedRoles = ['admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      message: 'Bạn không có quyền xem báo cáo',
      yourRole: req.user.role
    });
  }

  next();
};

// Helper function: Kiểm tra quyền tùy chỉnh
const hasPermission = (user, requiredRoles) => {
  return requiredRoles.includes(user.role);
};

// Định nghĩa quyền cho từng module
const PERMISSIONS = {
  // Quản lý kho
  WAREHOUSE_MANAGE: ['admin', 'manager'],
  WAREHOUSE_VIEW: ['admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'],
  
  // Nhập kho
  INBOUND_CREATE: ['admin', 'manager', 'warehouse_staff'],
  INBOUND_VIEW: ['admin', 'manager', 'warehouse_staff', 'qc_staff'],
  INBOUND_APPROVE: ['admin', 'manager'],
  
  // Xuất kho
  OUTBOUND_CREATE: ['admin', 'manager', 'warehouse_staff'],
  OUTBOUND_VIEW: ['admin', 'manager', 'warehouse_staff'],
  OUTBOUND_APPROVE: ['admin', 'manager'],
  
  // Kiểm tra QC
  QC_CREATE: ['admin', 'manager', 'qc_staff'],
  QC_VIEW: ['admin', 'manager', 'qc_staff'],
  QC_APPROVE: ['admin', 'manager', 'qc_staff'],
  
  // Kiểm kê
  INVENTORY_CREATE: ['admin', 'manager', 'inventory_staff', 'warehouse_staff'],
  INVENTORY_VIEW: ['admin', 'manager', 'inventory_staff', 'warehouse_staff'],
  INVENTORY_APPROVE: ['admin', 'manager'],
  
  // Hàng hóa
  PRODUCT_CREATE: ['admin', 'manager'],
  PRODUCT_EDIT: ['admin', 'manager'],
  PRODUCT_VIEW: ['admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'],
  
  // Nhà cung cấp
  SUPPLIER_MANAGE: ['admin', 'manager'],
  SUPPLIER_VIEW: ['admin', 'manager', 'warehouse_staff'],
  
  // Báo cáo
  REPORT_VIEW: ['admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'],
  REPORT_EXPORT: ['admin', 'manager'],
  
  // Người dùng
  USER_MANAGE: ['admin'],
  USER_VIEW: ['admin', 'manager']
};

module.exports = { 
  auth, 
  authorize,
  isAdmin,
  isManager,
  isQCStaff,
  canInventory,
  isWarehouseStaff,
  canManageStock,
  canViewReports,
  hasPermission,
  PERMISSIONS
};