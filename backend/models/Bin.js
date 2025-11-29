module.exports = (sequelize, DataTypes) => {
  const Bin = sequelize.define(
    'Bin',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      rackId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      code: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
        comment: 'Mã vị trí'
      },
      level: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      position: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      barcode: {
        type: DataTypes.STRING,
        unique: true,
      },
      capacity: {
        type: DataTypes.DECIMAL(10, 2),
      },
      currentQty: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0,
      },
      maxWeight: {
        type: DataTypes.DECIMAL(10, 2),
      },
      width: {
        type: DataTypes.DECIMAL(10, 2),
      },
      height: {
        type: DataTypes.DECIMAL(10, 2),
      },
      depth: {
        type: DataTypes.DECIMAL(10, 2),
      },
      productId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('empty', 'partial', 'full', 'blocked', 'damaged', 'reserved'),
        defaultValue: 'empty',
      },
      type: {
        type: DataTypes.ENUM('storage', 'picking', 'staging', 'return'),
        defaultValue: 'storage',
      },
      notes: {
        type: DataTypes.TEXT,
      },
    },
    {
      tableName: 'bins',
      timestamps: true,
    }
  );

  Bin.associate = (models) => {
    Bin.belongsTo(models.Rack, {
      foreignKey: 'rackId',
      as: 'rack'
    });
    Bin.belongsTo(models.Product, {
      foreignKey: 'productId',
      as: 'product'
    });
    Bin.hasMany(models.BinStock, {
      foreignKey: 'binId',
      as: 'stocks',
      onDelete: 'CASCADE'
    });
    Bin.hasMany(models.Batch, {
      foreignKey: 'binId',
      as: 'batches'
    });
  };

  return Bin;
};