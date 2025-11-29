const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../models');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

// ===== Middleware auth =====
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "Không có token" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Token không hợp lệ" });
  }
};

// ===== Register =====
router.post('/register', async (req, res) => {
  const { username, password, fullName, email, phone } = req.body;
  
  // Validation
  if (!username || !password) {
    return res.status(400).json({ message: "Thiếu username hoặc password" });
  }

  if (username.length < 3) {
    return res.status(400).json({ message: "Username phải có ít nhất 3 ký tự" });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: "Password phải có ít nhất 6 ký tự" });
  }

  try {
    const existing = await db.User.findOne({ where: { username } });
    if (existing) {
      return res.status(400).json({ message: "Tên đăng nhập đã tồn tại" });
    }

    // Check email nếu có
    if (email) {
      const existingEmail = await db.User.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(400).json({ message: "Email đã được sử dụng" });
      }
    }

    // Tạo user mới - LUÔN là role 'staff' (mặc định)
    // Chỉ admin mới có thể thay đổi role sau
    const newUser = await db.User.create({ 
      username, 
      password,
      fullName: fullName || username,
      email,
      phone,
      role: 'staff', // LUÔN MẶC ĐỊNH LÀ STAFF
      status: 'active'
    });
    
    res.status(201).json({
      message: "Đăng ký thành công! Tài khoản của bạn có quyền xem cơ bản, liên hệ admin để được cấp quyền cao hơn.",
      user: { 
        id: newUser.id, 
        username: newUser.username,
        fullName: newUser.fullName,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: "Đăng ký thất bại", error: err.message });
  }
});

// ===== Login =====
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  // Validation đầu vào
  if (!username || !password) {
    return res.status(400).json({ message: "Vui lòng nhập tên đăng nhập và mật khẩu" });
  }

  try {
    // Tìm user - CHÚ Ý: phải lấy cả password
    const user = await db.User.findOne({ 
      where: { username },
      attributes: ['id', 'username', 'password', 'fullName', 'role', 'status']
    });

    if (!user) {
      console.log(`Login failed: User "${username}" not found`);
      return res.status(400).json({ message: "Tên đăng nhập không tồn tại" });
    }

    // Kiểm tra status
    if (user.status !== 'active') {
      console.log(`Login failed: User "${username}" is inactive`);
      return res.status(403).json({ message: "Tài khoản đã bị khóa" });
    }

    // So sánh password - SỬ DỤNG METHOD comparePassword
    const isMatch = await user.comparePassword(password);
    
    if (!isMatch) {
      console.log(`Login failed: Wrong password for user "${username}"`);
      return res.status(400).json({ message: "Sai mật khẩu" });
    }


    // Tạo token với đầy đủ thông tin
    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username,
        role: user.role 
      }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    );

    console.log(`Login successful: User "${username}" logged in`);

    res.json({
      token,
      user: { 
        id: user.id, 
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ 
      message: "Đăng nhập thất bại", 
      error: err.message 
    });
  }
});

// ===== Me =====
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] }
    });
    
    if (!user) return res.status(404).json({ message: "Không tìm thấy user" });

    res.json({ 
      id: user.id, 
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      status: user.status
    });
  } catch (err) {
    console.error('Login error:', err);
    console.error('Error stack:', err.stack); // THÊM DÒNG NÀY
    res.status(500).json({ 
      message: "Đăng nhập thất bại", 
      error: err.message 
    });
  }
});

module.exports = router;