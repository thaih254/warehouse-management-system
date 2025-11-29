module.exports = (sequelize, DataTypes) => {
  const QualityCheck = sequelize.define('QualityCheck', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    productId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'products',
        key: 'id'
      }
    },
    batchId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'batches',
        key: 'id'
      }
    },
    checkType: {
      type: DataTypes.ENUM('incoming', 'storage', 'outgoing', 'random'),
      allowNull: false
    },
    samplesChecked: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    defectsFound: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    result: {
      type: DataTypes.ENUM('pass', 'fail', 'warning'),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('pending_approval', 'approved', 'rejected'),
      defaultValue: 'pending_approval',
      allowNull: false
    },
    checkDate: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    checkedBy: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    approvedBy: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    approvalNotes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'quality_checks',
    timestamps: true
  });

  QualityCheck.associate = (models) => {
    QualityCheck.belongsTo(models.Product, {
      foreignKey: 'productId',
      as: 'product'
    });
    
    QualityCheck.belongsTo(models.Batch, {
      foreignKey: 'batchId',
      as: 'batch'
    });

    QualityCheck.belongsTo(models.User, {
      foreignKey: 'checkedBy',
      as: 'checker'
    });

    QualityCheck.belongsTo(models.User, {
      foreignKey: 'approvedBy',
      as: 'approver'
    });
  };

  return QualityCheck;
};