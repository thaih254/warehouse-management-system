const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { auth } = require('../middleware/auth');
const { auditLog } = require('../middleware/audit');
const db = require('../models');
const { Op } = require('sequelize');

// Middleware kiểm tra quyền admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Chỉ Admin mới có quyền truy cập chức năng này'
    });
  }
  next();
};

// ===== GET all users (Admin only) =====
router.get('/', auth, requireAdmin, async (req, res) => {
  try {
    const { search, role, status } = req.query;

    const where = {};
    
    if (search) {
      where[Op.or] = [
        { username: { [Op.iLike]: `%${search}%` } },
        { fullName: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } }
      ];
    }

    if (role) {
      where.role = role;
    }

    if (status) {
      where.status = status;
    }

    const users = await db.User.findAll({
      where,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: users
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== GET user by ID (Admin only) =====
router.get('/:id', auth, requireAdmin, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.params.id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy người dùng'
      });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== CREATE new user (Admin only) =====
router.post('/', auth, requireAdmin, auditLog, async (req, res) => {
  try {
    const { username, password, role, fullName, email, phone } = req.body;

    // Validation
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'Tên đăng nhập và mật khẩu là bắt buộc'
      });
    }

    if (username.length < 3) {
      return res.status(400).json({
        success: false,
        error: 'Tên đăng nhập phải có ít nhất 3 ký tự'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Mật khẩu phải có ít nhất 6 ký tự'
      });
    }

    // Kiểm tra username đã tồn tại
    const existingUser = await db.User.findOne({ where: { username } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'Tên đăng nhập đã tồn tại'
      });
    }

    // Kiểm tra email nếu có
    if (email) {
      const existingEmail = await db.User.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          error: 'Email đã được sử dụng'
        });
      }
    }

    // Tạo user mới (password sẽ tự động hash bởi hook beforeCreate)
    const user = await db.User.create({
      username,
      password, // Hook sẽ tự động hash
      role: role || 'staff',
      fullName,
      email,
      phone,
      status: 'active'
    });

    // Trả về user (password đã được ẩn bởi toJSON)
    res.status(201).json({
      success: true,
      message: 'Tạo người dùng thành công',
      data: user
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== UPDATE user (Admin only) =====
router.put('/:id', auth, requireAdmin, auditLog, async (req, res) => {
  try {
    const { password, role, fullName, email, phone, status } = req.body;

    const user = await db.User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy người dùng'
      });
    }

    // Không cho phép admin tự thay đổi role của chính mình
    if (user.id === req.user.id && role && role !== user.role) {
      return res.status(400).json({
        success: false,
        error: 'Không thể thay đổi role của chính mình'
      });
    }

    // Kiểm tra email nếu thay đổi
    if (email && email !== user.email) {
      const existingEmail = await db.User.findOne({ 
        where: { 
          email,
          id: { [Op.ne]: user.id }
        } 
      });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          error: 'Email đã được sử dụng'
        });
      }
    }

    // Cập nhật thông tin
    const updateData = {
      fullName: fullName !== undefined ? fullName : user.fullName,
      email: email !== undefined ? email : user.email,
      phone: phone !== undefined ? phone : user.phone,
      role: role !== undefined ? role : user.role,
      status: status !== undefined ? status : user.status
    };

    // Nếu có password mới, cập nhật (hook sẽ tự động hash)
    if (password && password.length >= 6) {
      updateData.password = password;
    }

    await user.update(updateData);

    // Trả về user (password đã được ẩn bởi toJSON)
    res.json({
      success: true,
      message: 'Cập nhật người dùng thành công',
      data: user
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== DELETE user (Admin only) =====
router.delete('/:id', auth, requireAdmin, auditLog, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy người dùng'
      });
    }

    // Không cho phép xóa chính mình
    if (user.id === req.user.id) {
      return res.status(400).json({
        success: false,
        error: 'Không thể xóa tài khoản của chính mình'
      });
    }

    // Kiểm tra xem user có dữ liệu liên quan không
    const qcCount = await db.QualityCheck.count({ where: { checkedBy: user.id } });
    const inboundCount = await db.InboundHeader.count({ 
      where: { createdBy: user.id } 
    });
    const outboundCount = await db.OutboundHeader.count({ 
      where: { createdBy: user.id } 
    });

    if (qcCount > 0 || inboundCount > 0 || outboundCount > 0) {
      return res.status(400).json({
        success: false,
        error: 'Không thể xóa người dùng đã có dữ liệu liên quan. Hãy đặt trạng thái thành inactive thay vì xóa.'
      });
    }

    await user.destroy();

    res.json({
      success: true,
      message: 'Xóa người dùng thành công'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== GET user statistics (Admin only) =====
router.get('/stats/overview', auth, requireAdmin, async (req, res) => {
  try {
    const stats = await db.User.findAll({
      attributes: [
        'role',
        [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'count']
      ],
      group: ['role']
    });

    const totalUsers = await db.User.count();
    const activeUsers = await db.User.count({ where: { status: 'active' } });

    res.json({
      success: true,
      data: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
        byRole: stats
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== Change own password =====
router.put('/me/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Vui lòng cung cấp mật khẩu hiện tại và mật khẩu mới'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Mật khẩu mới phải có ít nhất 6 ký tự'
      });
    }

    // Lấy user với password (không dùng exclude)
    const user = await db.User.findByPk(req.user.id);

    // Kiểm tra mật khẩu hiện tại bằng method comparePassword
    const isValidPassword = await user.comparePassword(currentPassword);
    if (!isValidPassword) {
      return res.status(400).json({
        success: false,
        error: 'Mật khẩu hiện tại không đúng'
      });
    }

    // Cập nhật mật khẩu mới (hook sẽ tự động hash)
    await user.update({ password: newPassword });

    res.json({
      success: true,
      message: 'Đổi mật khẩu thành công'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== Get current user profile =====
router.get('/me/profile', auth, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] }
    });

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== Update own profile =====
router.put('/me/profile', auth, async (req, res) => {
  try {
    const { fullName, email, phone } = req.body;

    const user = await db.User.findByPk(req.user.id);

    // Kiểm tra email nếu thay đổi
    if (email && email !== user.email) {
      const existingEmail = await db.User.findOne({ 
        where: { 
          email,
          id: { [Op.ne]: user.id }
        } 
      });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          error: 'Email đã được sử dụng'
        });
      }
    }

    await user.update({
      fullName: fullName !== undefined ? fullName : user.fullName,
      email: email !== undefined ? email : user.email,
      phone: phone !== undefined ? phone : user.phone
    });

    // Trả về user (password đã được ẩn bởi toJSON)
    res.json({
      success: true,
      message: 'Cập nhật thông tin thành công',
      data: user
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;