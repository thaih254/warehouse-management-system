// backend/models/User.js
const bcrypt = require("bcryptjs");

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
          len: [3, 50]
        }
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      role: {
        type: DataTypes.ENUM(
          'admin',
          'manager',
          'warehouse_staff',
          'qc_staff',
          'staff'
        ),
        defaultValue: 'staff', // Mặc định là nhân viên thường
        allowNull: false,
        comment: 'Role mặc định là staff - chỉ có quyền xem, cần admin cấp quyền khác'
      },
      fullName: {
        type: DataTypes.STRING,
        allowNull: true,
        field: 'full_name' // Map sang snake_case trong DB
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
        validate: {
          isEmail: true
        }
      },
      phone: {
        type: DataTypes.STRING,
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
      },
      lastLogin: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'last_login' // Map sang snake_case trong DB
      }
    },
    {
      tableName: "users",
      timestamps: true,
      underscored: false, // Giữ camelCase trong code
      hooks: {
        // Tự động mã hóa mật khẩu khi tạo user mới
        beforeCreate: async (user) => {
         // if (user.password) {
         //   user.password = await bcrypt.hash(user.password, 10);
         // }
          // Đảm bảo role mặc định là 'staff' nếu không được set
          if (!user.role) {
            user.role = 'staff';
          }
        },
        // Tự động mã hóa khi cập nhật mật khẩu
        beforeUpdate: async (user) => {
        //  if (user.changed("password")) {
        //    user.password = await bcrypt.hash(user.password, 10);
        //  }
        },
      },
    }
  );

  // ===== Associations =====
  User.associate = (models) => {
    // User có thể là checker của nhiều QC checks
    User.hasMany(models.QualityCheck, {
      foreignKey: 'checkedBy',
      as: 'qcChecks'
    });

    // User có thể là approver của nhiều QC checks
    User.hasMany(models.QualityCheck, {
      foreignKey: 'approvedBy',
      as: 'approvedQCs'
    });

    // User có thể tạo nhiều inbound headers
    User.hasMany(models.InboundHeader, {
      foreignKey: 'createdBy',
      as: 'inbounds'
    });

    // User có thể tạo nhiều outbound headers
    User.hasMany(models.OutboundHeader, {
      foreignKey: 'createdBy',
      as: 'outbounds'
    });
  };

  // ===== Hàm so sánh mật khẩu =====
  User.prototype.comparePassword = async function (candidatePassword) {
    try {
      // return await bcrypt.compare(candidatePassword, this.password);
      return candidatePassword === this.password;
    } catch (error) {
      console.error('Compare password error:', error);
      return false;
    }
  };

  // ===== Ẩn mật khẩu khi trả dữ liệu về =====
  User.prototype.toJSON = function () {
    const values = Object.assign({}, this.get());
    delete values.password;
    return values;
  };

  return User;
};