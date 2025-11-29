const bcrypt = require('bcryptjs');
const db = require('./models');

async function testLogin() {
  try {
    console.log('Đang test đăng nhập...\n');
    
    // Lấy user admin
    const user = await db.User.findOne({ 
      where: { username: 'admin' },
      attributes: ['id', 'username', 'password', 'role', 'status']
    });

    if (!user) {
      console.log('❌ Không tìm thấy user admin');
      return;
    }

    console.log('✅ Tìm thấy user:', {
      id: user.id,
      username: user.username,
      role: user.role,
      status: user.status,
      passwordHash: user.password.substring(0, 30) + '...'
    });

    // Test password
    const testPassword = 'admin123';
    console.log('\n🔐 Đang test password:', testPassword);

    // Test với bcrypt.compare trực tiếp
    const result1 = await bcrypt.compare(testPassword, user.password);
    console.log('bcrypt.compare:', result1 ? '✅ ĐÚNG' : '❌ SAI');

    // Test với method của model
    try {
      const result2 = await user.comparePassword(testPassword);
      console.log('user.comparePassword:', result2 ? '✅ ĐÚNG' : '❌ SAI');
    } catch (err) {
      console.log('❌ Lỗi khi gọi comparePassword:', err.message);
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Lỗi:', error);
    process.exit(1);
  }
}

testLogin();