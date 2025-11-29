const bcrypt = require('bcryptjs');
const db = require('./models');

async function resetPasswords() {
  try {
    // Hash passwords trước
    const passwords = {
      'admin': await bcrypt.hash('admin123', 10),
      'manager': await bcrypt.hash('manager123', 10),
      'qc001': await bcrypt.hash('qc123', 10),
      'kho001': await bcrypt.hash('kho123', 10),
      'kho002': await bcrypt.hash('kho123', 10),
      'staff001': await bcrypt.hash('staff123', 10),
      'staff002': await bcrypt.hash('staff123', 10),
    };

    // Update từng user - BỎ QUA HOOKS
    for (let [username, hashedPassword] of Object.entries(passwords)) {
      await db.User.update(
        { password: hashedPassword },
        { 
          where: { username },
          individualHooks: false // QUAN TRỌNG: Tắt hooks
        }
      );
      console.log(`✅ Updated password for ${username}`);
    }

    console.log('\n🎉 Tất cả mật khẩu đã được reset!');
    console.log('\nThông tin đăng nhập:');
    console.log('admin / admin123');
    console.log('manager / manager123');
    console.log('qc001 / qc123');
    console.log('kho001 / kho123');
    console.log('kho002 / kho123');
    console.log('staff001 / staff123');
    console.log('staff002 / staff123');
    
    process.exit(0);
  } catch (error) {
    console.error('Lỗi:', error);
    process.exit(1);
  }
}

resetPasswords();